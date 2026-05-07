import type { GameState, TetroShape, Player, FruitId, Board } from "./types";
import { SIZE, canPlace, getPlacementCells } from "./engine";
import { rotateCW } from "./tetrominoes";
import type { AIMove } from "./enemyEngine";

/** Sunset Rush dificultad — mapea a "día de la semana". */
export type SunsetAILevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const SUNSET_AI_LABELS: Record<SunsetAILevel, string> = {
  1: "Monday — Resaca",
  2: "Tuesday — Despertando",
  3: "Wednesday — En forma",
  4: "Thursday — Concentrado",
  5: "Friday — Eufórico",
  6: "Saturday — Imparable",
  7: "Sunday — Maestro Sunset",
};

function uniqueRotations(shape: TetroShape): { shape: TetroShape; rotations: number }[] {
  const out: { shape: TetroShape; rotations: number }[] = [];
  const seen = new Set<string>();
  let s = shape;
  for (let r = 0; r < 4; r++) {
    const key = s.map((c) => `${c.x},${c.y}`).sort().join("|");
    if (!seen.has(key)) { seen.add(key); out.push({ shape: s, rotations: r }); }
    s = rotateCW(s);
  }
  return out;
}

function getAllValidMoves(state: GameState, ai: Player): AIMove[] {
  const hand = state.sharedHand;
  const moves: AIMove[] = [];
  if (hand.length === 0) return moves;
  const ctx = { ...state, current: ai };
  const rotations = uniqueRotations(hand[0]);
  for (const { shape, rotations: r } of rotations) {
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const check = canPlace(ctx, shape, x, y);
        if (check.ok) moves.push({ handIndex: 0, shape, rotations: r, x, y, score: 0 });
      }
    }
  }
  return moves;
}

/** Heurística específica de Sunset Rush:
 *  - Premia colocarse encima de fruta del dragón (+25s).
 *  - Premia completar líneas (+15s × n).
 *  - Penaliza ayudar al rival (líneas casi-completas con su fruta).
 *  - Bonifica densidad de fruta propia adyacente.
 */
function scoreMove(state: GameState, m: AIMove, ai: Player, level: SunsetAILevel): number {
  const human: Player = ai === 1 ? 2 : 1;
  const aiFruit = state.players[ai].fruit;
  const humanFruit = state.players[human].fruit;
  const cells = getPlacementCells(m.shape, m.x, m.y);
  const board: Board = state.board.map((r) => r.slice());

  let dragonPenalty = 0;
  let selfOverlapPenalty = 0;
  let flipBonus = 0;

  for (const c of cells) {
    const ex = board[c.y][c.x];
    if (ex && ex.fruit === "dragon") dragonPenalty += 400; // -10s, evítalo siempre
    if (ex && ex.fruit !== "dragon" && ex.fruit !== "rainbow") {
      if (ex.owner === ai) selfOverlapPenalty += 200;
      else if (ex.owner === human) flipBonus += 30;
    }
    board[c.y][c.x] = { owner: ai, fruit: aiFruit };
  }

  // Cuenta líneas que se formarían
  let myLines = 0;
  let oppLines = 0;
  for (let y = 0; y < SIZE; y++) {
    let mineRow = 0, oppRow = 0, blocked = false;
    for (let x = 0; x < SIZE; x++) {
      const c = board[y][x];
      if (!c || c.fruit === "dragon") { blocked = true; break; }
      if (c.fruit === "rainbow") continue;
      if (c.fruit === aiFruit) mineRow++;
      else if (c.fruit === humanFruit) oppRow++;
    }
    if (!blocked) {
      if (mineRow + oppRow === 0) {} // empty effective row
      // wildcard rainbow not present in sunset, ignore
    }
  }
  // Run heurístico horizontal/vertical para ai
  let bestRun = 0;
  for (let y = 0; y < SIZE; y++) {
    let count = 0, blocked = false;
    for (let x = 0; x < SIZE; x++) {
      const c = board[y][x];
      if (!c || c.fruit === "dragon") { blocked = true; break; }
      if (c.fruit === aiFruit || c.fruit === "rainbow") count++;
      else { blocked = true; break; }
    }
    if (!blocked && count > bestRun) bestRun = count;
  }
  for (let x = 0; x < SIZE; x++) {
    let count = 0, blocked = false;
    for (let y = 0; y < SIZE; y++) {
      const c = board[y][x];
      if (!c || c.fruit === "dragon") { blocked = true; break; }
      if (c.fruit === aiFruit || c.fruit === "rainbow") count++;
      else { blocked = true; break; }
    }
    if (!blocked && count > bestRun) bestRun = count;
  }
  if (bestRun === SIZE) myLines += 1;

  // Penalización si oponente queda con run alto
  let oppRun = 0;
  for (let y = 0; y < SIZE; y++) {
    let count = 0, blocked = false;
    for (let x = 0; x < SIZE; x++) {
      const c = board[y][x];
      if (!c || c.fruit === "dragon") { blocked = true; break; }
      if (c.fruit === humanFruit) count++;
      else { blocked = true; break; }
    }
    if (!blocked && count > oppRun) oppRun = count;
  }

  let score = 0;
  score -= dragonPenalty;
  score += myLines * 5000;
  score += bestRun * 60;
  score += flipBonus;
  score -= selfOverlapPenalty;
  score -= oppRun * 70;
  // Centro
  const cx = (SIZE - 1) / 2;
  for (const c of cells) score += Math.max(0, 6 - (Math.abs(c.x - cx) + Math.abs(c.y - cx))) * 2;
  // Ruido inverso a la dificultad: niveles bajos juegan peor.
  const noise = (8 - level) * 80;
  score += (Math.random() - 0.5) * noise;
  return score;
}

export function getBestSunsetMove(
  state: GameState,
  level: SunsetAILevel,
  ai: Player,
): AIMove | null {
  const moves = getAllValidMoves(state, ai);
  if (moves.length === 0) return null;
  if (level === 1) {
    // aleatorio total
    return moves[Math.floor(Math.random() * moves.length)];
  }
  let best = moves[0];
  let bestScore = -Infinity;
  for (const m of moves) {
    const s = scoreMove(state, m, ai, level);
    if (s > bestScore) { bestScore = s; best = m; }
  }
  return best;
}

export function sunsetThinkDelayMs(level: SunsetAILevel): number {
  // niveles altos piensan menos para ir más rápido (es un modo de prisa)
  return [600, 500, 420, 350, 280, 220, 180][level - 1];
}
