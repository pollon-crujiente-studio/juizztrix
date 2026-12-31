import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { cleanOnlineState } from "@/game/onlineMove";
import { createInitialState } from "@/game/engine";
import type { FruitId, GameMode, GameState, SunsetDay } from "@/game/types";

export interface OnlineGameRow {
  id: string;
  variant: string;
  sunset_day: number | null;
  p1_id: string;
  p2_id: string;
  p1_fruit: string;
  p2_fruit: string;
  p1_name: string;
  p2_name: string;
  state: GameState | null;
  status: string;
  winner: number | null;
  created_at: string;
  updated_at: string;
  match_warning: MatchWarning | null;
}

export type MatchWarning =
  | { kind: "ok" }
  | { kind: "color"; similarity: number }
  | { kind: "same"; forceChangeUserId: string };

export type MatchmakingResult =
  | { status: "queued"; waitingPlayers: number }
  | { status: "matched"; game: OnlineGameRow; isP1: boolean };

interface QueueInput {
  userId: string;
  mode: GameMode;
  fruit: FruitId;
  displayName: string;
  allowAnyVariant?: boolean;
}

// Color buckets (hue groups). Frutas con la misma "familia" se consideran similares.
const FRUIT_COLOR_GROUP: Record<FruitId, string> = {
  orange: "warm",
  grapefruit: "warm",
  lemon: "yellow",
  melon: "green",
  watermelon: "red",
  dragon: "red",
  kiwi: "green",
  coconut: "white",
  rainbow: "rainbow",
  lime: "green",
  pineapple: "yellow",
  peach: "warm",
  banana: "yellow",
  mango: "warm",
  avocado: "green",
};

function fruitWarning(a: FruitId, b: FruitId, requesterId: string, opponentId: string): MatchWarning {
  if (a === b) {
    const forceChangeUserId = Math.random() < 0.5 ? requesterId : opponentId;
    return { kind: "same", forceChangeUserId };
  }
  if (FRUIT_COLOR_GROUP[a] === FRUIT_COLOR_GROUP[b]) {
    return { kind: "color", similarity: 1 };
  }
  return { kind: "ok" };
}

export async function enterOnlineQueue(input: QueueInput): Promise<MatchmakingResult> {
  const variant = input.mode;

  const existing = await findActiveGame(input.userId);
  if (existing) return { status: "matched", game: existing, isP1: existing.p1_id === input.userId };

  await supabaseAdmin
    .from("matchmaking_queue")
    .delete()
    .lt("created_at", new Date(Date.now() - 5 * 60 * 1000).toISOString());

  let query = supabaseAdmin
    .from("matchmaking_queue")
    .select("*")
    .neq("user_id", input.userId)
    .gte("created_at", new Date(Date.now() - 90 * 1000).toISOString())
    .order("created_at", { ascending: true });
  if (!input.allowAnyVariant) {
    query = query.eq("variant", variant);
  }
  const { data: opponents, error: opponentError } = await query.limit(20);

  if (opponentError) throw new Error(opponentError.message);
  const candidates = opponents ?? [];
  // Triaje: prioriza fruta totalmente distinta, luego color distinto, luego cualquiera.
  const distinctFruitDistinctColor = candidates.find(
    (c) =>
      c.fruit !== input.fruit &&
      FRUIT_COLOR_GROUP[c.fruit as FruitId] !== FRUIT_COLOR_GROUP[input.fruit],
  );
  const distinctFruitSameColor = candidates.find((c) => c.fruit !== input.fruit);
  const opponent = distinctFruitDistinctColor ?? distinctFruitSameColor ?? candidates[0];

  if (!opponent) {
    await refreshOwnQueue(input);
    return { status: "queued", waitingPlayers: await countWaitingPlayers(variant) };
  }

  const { data: removedOpponent, error: deleteOpponentError } = await supabaseAdmin
    .from("matchmaking_queue")
    .delete()
    .eq("user_id", opponent.user_id)
    .select("user_id");

  if (deleteOpponentError) throw new Error(deleteOpponentError.message);
  if (!removedOpponent?.length) {
    await refreshOwnQueue(input);
    return { status: "queued", waitingPlayers: await countWaitingPlayers(variant) };
  }

  await supabaseAdmin.from("matchmaking_queue").delete().eq("user_id", input.userId);

  // Si vamos por allowAnyVariant, la variante de la partida la fija el primer en cola (opponent).
  const finalMode = (input.allowAnyVariant ? (opponent.mode as GameMode) : input.mode);
  const requesterStartsAsP1 = Math.random() < 0.5;
  const p1 = requesterStartsAsP1
    ? { id: input.userId, fruit: input.fruit, name: input.displayName }
    : { id: opponent.user_id as string, fruit: opponent.fruit as FruitId, name: opponent.display_name as string };
  const p2 = requesterStartsAsP1
    ? { id: opponent.user_id as string, fruit: opponent.fruit as FruitId, name: opponent.display_name as string }
    : { id: input.userId, fruit: input.fruit, name: input.displayName };
  const day: SunsetDay = (1 + Math.floor(Math.random() * 7)) as SunsetDay;
  const warning = fruitWarning(input.fruit, opponent.fruit as FruitId, input.userId, opponent.user_id as string);
  const initialState = createInitialState(p1.fruit, p2.fruit, undefined, {
    mode: finalMode,
    sunsetDay: day,
  });

  const { data: game, error: gameError } = await supabaseAdmin
    .from("online_games")
    .insert({
      variant: finalMode,
      sunset_day: finalMode === "sunset" ? day : null,
      p1_id: p1.id,
      p2_id: p2.id,
      p1_fruit: p1.fruit,
      p2_fruit: p2.fruit,
      p1_name: p1.name,
      p2_name: p2.name,
      state: initialState as any,
      status: warning.kind === "ok" ? "active" : "pending_fruit",
      match_warning: warning,
    })
    .select("*")
    .single();

  if (gameError || !game) throw new Error(gameError?.message ?? "No se pudo crear la partida");
  return { status: "matched", game: game as OnlineGameRow, isP1: game.p1_id === input.userId };
}

export async function leaveOnlineQueue(userId: string) {
  const { error } = await supabaseAdmin.from("matchmaking_queue").delete().eq("user_id", userId);
  if (error) throw new Error(error.message);
  return { ok: true };
}

export async function changeOnlineFruit(input: {
  userId: string;
  gameId: string;
  fruit: FruitId;
}) {
  const { data: game, error } = await supabaseAdmin
    .from("online_games")
    .select("*")
    .eq("id", input.gameId)
    .single();
  if (error || !game) throw new Error(error?.message ?? "Partida no encontrada");
  if (game.p1_id !== input.userId && game.p2_id !== input.userId) {
    throw new Error("No formas parte de esta partida");
  }
  const isP1 = game.p1_id === input.userId;
  const newP1 = isP1 ? input.fruit : (game.p1_fruit as FruitId);
  const newP2 = isP1 ? (game.p2_fruit as FruitId) : input.fruit;
  const warning = fruitWarning(newP1, newP2, game.p1_id, game.p2_id);
  const sunsetDay = (game.sunset_day ?? 3) as SunsetDay;
  const newState = createInitialState(newP1, newP2, undefined, {
    mode: game.variant as GameMode,
    sunsetDay,
  });
  const { data: updated, error: upErr } = await supabaseAdmin
    .from("online_games")
    .update({
      p1_fruit: newP1,
      p2_fruit: newP2,
      state: newState as any,
      match_warning: warning,
      status: warning.kind === "ok" || warning.kind === "color" ? "active" : "pending_fruit",
    })
    .eq("id", input.gameId)
    .select("*")
    .single();
  if (upErr || !updated) throw new Error(upErr?.message ?? "No se pudo actualizar la fruta");
  return updated as OnlineGameRow;
}

export async function acknowledgeColorWarning(input: { userId: string; gameId: string }) {
  const { data: game, error } = await supabaseAdmin
    .from("online_games")
    .select("*")
    .eq("id", input.gameId)
    .single();
  if (error || !game) throw new Error(error?.message ?? "Partida no encontrada");
  if (game.p1_id !== input.userId && game.p2_id !== input.userId) {
    throw new Error("No formas parte de esta partida");
  }
  const { data: updated, error: upErr } = await supabaseAdmin
    .from("online_games")
    .update({ match_warning: { kind: "ok" }, status: "active" })
    .eq("id", input.gameId)
    .select("*")
    .single();
  if (upErr || !updated) throw new Error(upErr?.message ?? "No se pudo actualizar");
  return updated as OnlineGameRow;
}

async function refreshOwnQueue(input: QueueInput) {
  // Use upsert to avoid PK race when several tryMatch ticks fire concurrently.
  const { error } = await supabaseAdmin
    .from("matchmaking_queue")
    .upsert(
      {
        user_id: input.userId,
        mode: input.mode,
        variant: input.mode,
        fruit: input.fruit,
        display_name: input.displayName,
        created_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
  if (error) throw new Error(error.message);
}

async function countWaitingPlayers(variant: string) {
  const { count, error } = await supabaseAdmin
    .from("matchmaking_queue")
    .select("user_id", { count: "exact", head: true })
    .eq("variant", variant)
    .gte("created_at", new Date(Date.now() - 90 * 1000).toISOString());
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export interface ActiveGameSummary {
  id: string;
  p1_id: string;
  p1_name: string;
  p2_name: string;
}

export async function findActiveGame(userId: string): Promise<OnlineGameRow | null> {
  const { data, error } = await supabaseAdmin
    .from("online_games")
    .select("*")
    .in("status", ["active", "pending_fruit"])
    .or(`p1_id.eq.${userId},p2_id.eq.${userId}`)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as OnlineGameRow | null) ?? null;
}

export async function findActiveGameSummary(userId: string): Promise<ActiveGameSummary | null> {
  const { data, error } = await supabaseAdmin
    .from("online_games")
    .select("id, p1_id, p1_name, p2_name")
    .in("status", ["active", "pending_fruit"])
    .or(`p1_id.eq.${userId},p2_id.eq.${userId}`)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as ActiveGameSummary | null) ?? null;
}
/** Membership is verified before an idempotent forfeit; no client winner is accepted. */
export async function forfeitOnlineGame(userId: string, gameId: string) {
  const { data: game, error } = await supabaseAdmin.from("online_games")
    .select("*").eq("id", gameId).single();
  if (error || !game) throw new Error("Partida no encontrada");
  if (game.p1_id !== userId && game.p2_id !== userId) throw new Error("No formas parte de esta partida");
  if (game.status === "finished" || game.winner) return { ok: true };
  const winner = game.p1_id === userId ? 2 : 1;
  const state = cleanOnlineState(game.state as unknown as GameState);
  const { data: finished, error: writeError } = await supabaseAdmin.from("online_games").update({
    state: { ...state, winner, message: "Abandono" } as any,
    winner, status: "finished",
  }).eq("id", gameId).in("status", ["active", "pending_fruit"]).select("id");
  if (writeError) throw new Error("No se pudo finalizar la partida. Inténtalo otra vez");
  if (finished?.length) {
    for (const player of [1, 2] as const) {
      const id = player === 1 ? game.p1_id : game.p2_id;
      const { data: stats } = await supabaseAdmin.from("player_stats").select("*").eq("user_id", id).maybeSingle();
      if (stats) {
        const { error: statsError } = await supabaseAdmin.from("player_stats").update({
          wins: stats.wins + (winner === player ? 1 : 0),
          losses: stats.losses + (winner === player ? 0 : 1),
          games_played: stats.games_played + 1,
          total_score: stats.total_score + state.players[player].score,
        }).eq("user_id", id);
        if (statsError) console.error("Online forfeit statistics could not be updated", statsError.code);
      }
    }
  }
  return { ok: true };
}
