import { supabaseAdmin } from "@/integrations/supabase/client.server";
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
}

export type MatchmakingResult =
  | { status: "queued"; waitingPlayers: number }
  | { status: "matched"; game: OnlineGameRow; isP1: boolean };

interface QueueInput {
  userId: string;
  mode: GameMode;
  fruit: FruitId;
  displayName: string;
}

export async function enterOnlineQueue(input: QueueInput): Promise<MatchmakingResult> {
  const variant = input.mode;

  const existing = await findActiveGame(input.userId, variant);
  if (existing) return { status: "matched", game: existing, isP1: existing.p1_id === input.userId };

  await supabaseAdmin
    .from("matchmaking_queue")
    .delete()
    .lt("created_at", new Date(Date.now() - 5 * 60 * 1000).toISOString());

  const { data: opponents, error: opponentError } = await supabaseAdmin
    .from("matchmaking_queue")
    .select("*")
    .eq("variant", variant)
    .neq("user_id", input.userId)
    .gte("created_at", new Date(Date.now() - 90 * 1000).toISOString())
    .order("created_at", { ascending: true })
    .limit(1);

  if (opponentError) throw new Error(opponentError.message);
  const opponent = opponents?.[0];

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

  const requesterStartsAsP1 = Math.random() < 0.5;
  const p1 = requesterStartsAsP1
    ? { id: input.userId, fruit: input.fruit, name: input.displayName }
    : { id: opponent.user_id as string, fruit: opponent.fruit as FruitId, name: opponent.display_name as string };
  const p2 = requesterStartsAsP1
    ? { id: opponent.user_id as string, fruit: opponent.fruit as FruitId, name: opponent.display_name as string }
    : { id: input.userId, fruit: input.fruit, name: input.displayName };
  const day: SunsetDay = (1 + Math.floor(Math.random() * 7)) as SunsetDay;
  const initialState = createInitialState(p1.fruit, p2.fruit, undefined, {
    mode: input.mode,
    sunsetDay: day,
  });

  const { data: game, error: gameError } = await supabaseAdmin
    .from("online_games")
    .insert({
      variant,
      sunset_day: input.mode === "sunset" ? day : null,
      p1_id: p1.id,
      p2_id: p2.id,
      p1_fruit: p1.fruit,
      p2_fruit: p2.fruit,
      p1_name: p1.name,
      p2_name: p2.name,
      state: initialState as any,
      status: "active",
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

async function refreshOwnQueue(input: QueueInput) {
  await supabaseAdmin.from("matchmaking_queue").delete().eq("user_id", input.userId);
  const { error } = await supabaseAdmin.from("matchmaking_queue").insert({
    user_id: input.userId,
    mode: input.mode,
    variant: input.mode,
    fruit: input.fruit,
    display_name: input.displayName,
  });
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

async function findActiveGame(userId: string, variant: string): Promise<OnlineGameRow | null> {
  const { data, error } = await supabaseAdmin
    .from("online_games")
    .select("*")
    .eq("variant", variant)
    .eq("status", "active")
    .or(`p1_id.eq.${userId},p2_id.eq.${userId}`)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as OnlineGameRow | null) ?? null;
}