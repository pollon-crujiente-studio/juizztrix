import type { GameState, Player } from "./types";

/**
 * Sunset Rush clock. `state.timers` holds each player's remaining time at the
 * moment their clock last started; the time spent since then is only written
 * into the state when something actually happens (a move or a timeout), so the
 * match does not re-render several times per second just to tick a clock.
 */
export function applyElapsed(state: GameState, elapsedMs: number): GameState {
  if (!state.timers || elapsedMs <= 0) return state;
  const cur = state.current;
  const timers = {
    ...state.timers,
    [cur]: Math.max(0, state.timers[cur] - elapsedMs),
  } as Record<Player, number>;
  return { ...state, timers };
}

/** The player on turn ran out of time: the rival wins. */
export function expireClock(state: GameState, player: Player): GameState {
  if (state.winner || !state.timers || state.mode !== "sunset" || state.current !== player) {
    return state;
  }
  const timers = { ...state.timers, [player]: 0 } as Record<Player, number>;
  const winner: Player = player === 1 ? 2 : 1;
  return { ...state, timers, winner, message: `⏰ Tiempo de J${player} agotado` };
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
