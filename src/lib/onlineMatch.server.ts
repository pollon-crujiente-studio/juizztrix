import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { cleanOnlineState, withOnlineMove, type OnlineState } from "@/game/onlineMove";
import { canPlace, createInitialState, place } from "@/game/engine";
import { applyElapsed, expireClock } from "@/game/sunsetClock";
import { rotateCW } from "@/game/tetrominoes";
import type { FruitId, GameMode, GameState, Player, SunsetDay } from "@/game/types";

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
  state_version: number;
  turn_started_at: string;
  last_move_id: string | null;
}

export type MatchWarning =
  | { kind: "ok" }
  | { kind: "color"; similarity: number }
  | { kind: "same"; forceChangeUserId: string };

/** `stale`: somebody changed the match first; `game` is how it stands now. */
export type GameChange = { kind: "ok" | "stale"; game: OnlineGameRow };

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


/** Every online write goes through a database function only the server may call. */
async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const call = supabaseAdmin.rpc as unknown as (
    this: typeof supabaseAdmin, name: string, args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
  const { data, error } = await call.call(supabaseAdmin, name, args);
  if (error) {
    console.error(`Online: ${name} failed`, error.message);
    throw new Error("No se pudo completar la acción online. Inténtalo otra vez");
  }
  return data as T;
}

const isOpen = (game: OnlineGameRow) => game.status === "active" || game.status === "pending_fruit";

function playerOf(game: OnlineGameRow, userId: string): Player {
  if (game.p1_id === userId) return 1;
  if (game.p2_id === userId) return 2;
  throw new Error("No formas parte de esta partida");
}

async function readGame(gameId: string, userId: string) {
  const row = await rpc<{ game: OnlineGameRow; elapsed_ms: number } | null>("read_online_game", { p_game_id: gameId });
  if (!row) throw new Error("Partida no encontrada");
  return { game: row.game, elapsedMs: row.elapsed_ms, player: playerOf(row.game, userId) };
}

function similarFruits(fruit: FruitId): FruitId[] {
  return (Object.keys(FRUIT_COLOR_GROUP) as FruitId[]).filter(
    (f) => f !== fruit && FRUIT_COLOR_GROUP[f] === FRUIT_COLOR_GROUP[fruit],
  );
}

function fruitWarning(a: FruitId, b: FruitId, aUserId: string, bUserId: string): MatchWarning {
  if (a === b) return { kind: "same", forceChangeUserId: Math.random() < 0.5 ? aUserId : bUserId };
  if (FRUIT_COLOR_GROUP[a] === FRUIT_COLOR_GROUP[b]) return { kind: "color", similarity: 1 };
  return { kind: "ok" };
}

function initialStateFor(game: OnlineGameRow, p1: FruitId, p2: FruitId): GameState {
  return createInitialState(p1, p2, undefined, {
    mode: game.variant as GameMode,
    sunsetDay: (game.sunset_day ?? 3) as SunsetDay,
  });
}

export async function enterOnlineQueue(input: QueueInput): Promise<MatchmakingResult> {
  const found = await rpc<
    | { status: "queued"; waiting_players: number }
    | { status: "matched"; needs_init: boolean; init_token?: string; game: OnlineGameRow }
  >("matchmake_online_player", {
    p_user_id: input.userId,
    p_mode: input.mode,
    p_fruit: input.fruit,
    p_display_name: input.displayName,
    p_allow_any: input.allowAnyVariant ?? false,
    p_similar_fruits: similarFruits(input.fruit),
  });
  if (found.status === "queued") return { status: "queued", waitingPlayers: found.waiting_players };

  let game = found.game;
  if (found.needs_init) {
    try {
      const ready = await rpc<OnlineGameRow | null>("initialize_online_game", {
        p_game_id: game.id,
        p_init_token: found.init_token,
        p_state: initialStateFor(game, game.p1_fruit as FruitId, game.p2_fruit as FruitId),
      });
      if (!ready) throw new Error("No se pudo preparar la partida");
      game = ready;
    } catch (error) {
      // Only an unprepared match is removed; one that did get its board stays.
      await supabaseAdmin.from("online_games").delete()
        .eq("id", game.id).eq("status", "initializing").is("state", null);
      throw error;
    }
  }
  return { status: "matched", game, isP1: game.p1_id === input.userId };
}

/** Returns the match when a rival was found just before cancelling. */
export async function leaveOnlineQueue(userId: string): Promise<{ ok: true; game: OnlineGameRow | null }> {
  const { game } = await rpc<{ game: OnlineGameRow | null }>("leave_online_queue", { p_user_id: userId });
  return { ok: true, game };
}

export async function changeOnlineFruit(input: {
  userId: string; gameId: string; fruit: FruitId; expectedVersion: number;
}): Promise<GameChange> {
  const { game, player } = await readGame(input.gameId, input.userId);
  if (game.state_version !== input.expectedVersion) return { kind: "stale", game };
  const warning = game.match_warning;
  if (game.status !== "pending_fruit" || !warning || warning.kind === "ok") {
    throw new Error("La fruta ya no se puede cambiar");
  }
  const rivalFruit = (player === 1 ? game.p2_fruit : game.p1_fruit) as FruitId;
  if (warning.kind === "same") {
    if (warning.forceChangeUserId !== input.userId) throw new Error("Le toca cambiar de fruta a tu rival");
    if (input.fruit === rivalFruit) throw new Error("Elige una fruta distinta a la de tu rival");
  }
  const p1 = player === 1 ? input.fruit : rivalFruit;
  const p2 = player === 1 ? rivalFruit : input.fruit;
  return resolveFruit(input, warning.kind, input.fruit, initialStateFor(game, p1, p2),
    fruitWarning(p1, p2, game.p1_id, game.p2_id));
}

export async function acknowledgeColorWarning(input: {
  userId: string; gameId: string; expectedVersion: number;
}): Promise<GameChange> {
  const { game } = await readGame(input.gameId, input.userId);
  if (game.state_version !== input.expectedVersion) return { kind: "stale", game };
  if (game.status !== "pending_fruit" || game.match_warning?.kind !== "color") {
    throw new Error("Esta partida no espera confirmación");
  }
  return resolveFruit(input, "color", null, null, { kind: "ok" });
}

async function resolveFruit(
  input: { userId: string; gameId: string; expectedVersion: number },
  expectedKind: "same" | "color", fruit: FruitId | null, state: GameState | null, warning: MatchWarning,
): Promise<GameChange> {
  const saved = await rpc<OnlineGameRow | null>("resolve_online_fruit", {
    p_game_id: input.gameId, p_user_id: input.userId, p_expected_version: input.expectedVersion,
    p_expected_kind: expectedKind, p_fruit: fruit, p_state: state, p_warning: warning,
  });
  if (saved) return { kind: "ok", game: saved };
  return { kind: "stale", game: (await readGame(input.gameId, input.userId)).game };
}

async function finishGame(game: OnlineGameRow, state: OnlineState, moveId: string | null): Promise<GameChange> {
  const result = await rpc<{ applied: boolean; stale?: boolean; game: OnlineGameRow }>("finish_online_game", {
    p_game_id: game.id, p_winner: state.winner, p_is_draw: false, p_state: state,
    p_p1_score: state.players[1].score, p_p2_score: state.players[2].score,
    p_last_move_id: moveId, p_expected_version: game.state_version,
  });
  return { kind: result.applied ? "ok" : "stale", game: result.game };
}

/** The server replays the move with its own board, recipe and clock. */
export async function submitOnlineMove(input: {
  userId: string; gameId: string; moveId: string; rotation: number; x: number; y: number; expectedVersion: number;
}): Promise<GameChange> {
  const { game, elapsedMs, player } = await readGame(input.gameId, input.userId);
  if (game.last_move_id === input.moveId) return { kind: "ok", game };
  if (game.status === "finished" || game.state_version !== input.expectedVersion) return { kind: "stale", game };
  if (game.status !== "active" || !game.state || game.state.winner) throw new Error("La partida no está en juego");
  if (game.state.current !== player) throw new Error("No es tu turno");

  let before = cleanOnlineState(game.state);
  if (before.mode === "sunset" && before.timers) {
    before = applyElapsed(before, elapsedMs);
    if (before.timers![player] <= 0) return finishGame(game, expireClock(before, player), null);
  }

  let shape = before.sharedHand[0];
  if (!shape) throw new Error("No hay receta para jugar");
  for (let r = 0; r < input.rotation; r++) shape = rotateCW(shape);
  const check = canPlace(before, shape, input.x, input.y);
  const result = check.ok ? place(before, shape, input.x, input.y, 0) : null;
  if (!result) throw new Error(check.reason ?? "Esa jugada no es válida");
  const snapshot = withOnlineMove(before, result, input.moveId);

  let change: GameChange;
  if (result.state.winner) {
    change = await finishGame(game, snapshot, input.moveId);
  } else {
    const saved = await rpc<OnlineGameRow | null>("save_online_move", {
      p_game_id: game.id, p_player_id: input.userId, p_expected_version: game.state_version,
      p_move_id: input.moveId, p_state: snapshot,
    });
    change = saved
      ? { kind: "ok", game: saved }
      : { kind: "stale", game: (await readGame(input.gameId, input.userId)).game };
  }
  // A retry that overlapped its first attempt lost the race against itself.
  return change.game.last_move_id === input.moveId ? { kind: "ok", game: change.game } : change;
}

/** Either player may ask; only the database clock decides whether time is up. */
export async function expireOnlineTurn(userId: string, gameId: string) {
  const { game, elapsedMs } = await readGame(gameId, userId);
  const state = game.state && cleanOnlineState(game.state);
  if (game.status !== "active" || !state?.timers || state.mode !== "sunset") return { remainingMs: null, game };
  const remainingMs = state.timers[state.current] - elapsedMs;
  if (remainingMs > 0) return { remainingMs, game };
  const change = await finishGame(game, expireClock(state, state.current), null);
  return { remainingMs: null, game: change.game };
}

export async function heartbeatOnlineGame(userId: string, gameId: string) {
  const beat = await rpc<{ version: number; elapsed_ms: number } | null>("heartbeat_online_game", {
    p_game_id: gameId, p_user_id: userId,
  });
  return beat ? { version: beat.version, elapsedMs: beat.elapsed_ms } : null;
}

export async function claimOpponentDisconnect(input: { userId: string; gameId: string; expectedVersion: number }) {
  const result = await rpc<{ applied: boolean; remaining_ms?: number; game: OnlineGameRow }>("claim_opponent_disconnect", {
    p_game_id: input.gameId, p_claimer_id: input.userId, p_expected_version: input.expectedVersion,
  });
  return { applied: result.applied, remainingMs: result.remaining_ms ?? null, game: result.game };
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
  return (data as unknown as OnlineGameRow | null) ?? null;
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

/** Leaving gives the win to the rival. A move saved meanwhile is respected and the exit retried. */
export async function forfeitOnlineGame(userId: string, gameId: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { game, player } = await readGame(gameId, userId);
    if (game.status === "finished") return { ok: true };
    if (!isOpen(game) || !game.state) throw new Error("La partida aún se está preparando");
    const winner: Player = player === 1 ? 2 : 1;
    const change = await finishGame(game, { ...cleanOnlineState(game.state), winner, message: "Abandono" }, null);
    if (change.kind === "ok" || change.game.status === "finished") return { ok: true };
  }
  throw new Error("No se pudo finalizar la partida. Inténtalo otra vez");
}
