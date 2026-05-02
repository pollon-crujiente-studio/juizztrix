import type { GameState, TetroShape, Player, FruitId, Board } from "./types";
import { SIZE, LINE_LEN, canPlace, getPlacementCells, FLIP_LIMIT } from "./engine";
import { rotateCW } from "./tetrominoes";

export type Difficulty = 0 | 1 | 2 | 3 | 4;

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  0: "Aprendiz",
  1: "Ayudante de Cocina",
  2: "Barman con Estilo",
  3: "Mixólogo Experto",
  4: "Gran Maestro Fruitrix",
};

export const DIFFICULTY_DESC: Record<Difficulty, string> = {
  0: "Aleatorio total",
  1: "Codicioso simple",
  2: "Defensivo",
  3: "Minimax profundidad 2",
  4: "Minimax + poda α-β profundidad 4",
};

export interface AIMove {
  handIndex: number;
  shape: TetroShape;
  rotations: number;
  x: number;
  y: number;
  score: number;
}

function uniqueRotations(shape: TetroShape): { shape: TetroShape; rotations: number }[] {
  const out: { shape: TetroShape; rotations: number }[] = [];
  const seen = new Set<string>();
  let s = shape;
  for (let r = 0; r < 4; r++) {
    const key = s
      .map((c) => `${c.x},${c.y}`)
      .sort()
      .join("|");
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ shape: s, rotations: r });
    }
    s = rotateCW(s);
  }
  return out;
}

function cloneBoard(b: Board): Board {
  return b.map((row) => row.slice());
}

function applyMoveOnBoard(
  state: GameState,
  shape: TetroShape,
  ox: number,
  oy: number,
  fruit: FruitId,
  owner: Player,
): Board {
  const b = cloneBoard(state.board);
  const opponent: Player = owner === 1 ? 2 : 1;
  const oppFruit = state.players[opponent].fruit;
  for (const c of getPlacementCells(shape, ox, oy)) {
    const existing = b[c.y][c.x];
    if (state.phase === "night" && existing && existing.owner === owner) {
      // Overlapping own slice in Night → becomes rival's
      b[c.y][c.x] = { owner: opponent, fruit: oppFruit };
    } else {
      b[c.y][c.x] = { owner, fruit };
    }
  }
  return b;
}

function bestRunForFruit(board: Board, fruit: FruitId): { len: number; openLine: boolean } {
  let bestLen = 0;
  let bestOpen = false;
  for (let y = 0; y < SIZE; y++) {
    let count = 0;
    let blocked = false;
    for (let x = 0; x < SIZE; x++) {
      const c = board[y][x];
      if (c && c.fruit === fruit) count++;
      else if (c && c.fruit !== fruit) blocked = true;
    }
    if (count > bestLen) {
      bestLen = count;
      bestOpen = !blocked;
    } else if (count === bestLen && !blocked) bestOpen = true;
  }
  for (let x = 0; x < SIZE; x++) {
    let count = 0;
    let blocked = false;
    for (let y = 0; y < SIZE; y++) {
      const c = board[y][x];
      if (c && c.fruit === fruit) count++;
      else if (c && c.fruit !== fruit) blocked = true;
    }
    if (count > bestLen) {
      bestLen = count;
      bestOpen = !blocked;
    } else if (count === bestLen && !blocked) bestOpen = true;
  }
  return { len: bestLen, openLine: bestOpen };
}

function completesLine(board: Board, fruit: FruitId): boolean {
  for (let y = 0; y < SIZE; y++) {
    let ok = true;
    for (let x = 0; x < SIZE; x++) {
      const c = board[y][x];
      if (!c || c.fruit !== fruit) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  for (let x = 0; x < SIZE; x++) {
    let ok = true;
    for (let y = 0; y < SIZE; y++) {
      const c = board[y][x];
      if (!c || c.fruit !== fruit) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

function centerBonus(cells: { x: number; y: number }[]): number {
  const c = (SIZE - 1) / 2;
  let total = 0;
  for (const cell of cells) {
    const d = Math.abs(cell.x - c) + Math.abs(cell.y - c);
    total += Math.max(0, 6 - d);
  }
  return total;
}

function heuristic(state: GameState, move: AIMove, ai: Player): number {
  const human: Player = ai === 1 ? 2 : 1;
  const aiFruit = state.players[ai].fruit;
  const humanFruit = state.players[human].fruit;
  const cells = getPlacementCells(move.shape, move.x, move.y);
  const newBoard = applyMoveOnBoard(state, move.shape, move.x, move.y, aiFruit, ai);

  let score = 0;
  const myRun = bestRunForFruit(newBoard, aiFruit);
  if (completesLine(newBoard, aiFruit)) score += 10000;
  else score += myRun.len * 100 * (myRun.openLine ? 1.5 : 1);

  const oppRunBefore = bestRunForFruit(state.board, humanFruit);
  const oppRunAfter = bestRunForFruit(newBoard, humanFruit);
  if (oppRunBefore.len >= 5 && oppRunAfter.len < oppRunBefore.len) score += 80 * oppRunBefore.len;
  if (oppRunAfter.len >= LINE_LEN - 1 && oppRunAfter.openLine) score -= 500;

  if (state.phase === "twilight") score += centerBonus(cells);

  if (state.phase === "night") {
    let flips = 0;
    let selfOverlaps = 0;
    for (const c of cells) {
      const ex = state.board[c.y][c.x];
      if (ex && ex.owner !== ai) flips++;
      else if (ex && ex.owner === ai) selfOverlaps++;
    }
    if (flips === FLIP_LIMIT) score += 50;
    else score += flips * 15;
    // Strongly avoid overlapping own slices: each one is donated to the rival.
    score -= selfOverlaps * 200;
  }
  return score;
}

function getAllValidMoves(state: GameState, ai: Player): AIMove[] {
  const hand = state.sharedHand;
  const moves: AIMove[] = [];
  const ctxState = { ...state, current: ai };
  // Only the first card in the queue is playable; the rest are previews.
  if (hand.length === 0) return moves;
  const rotations = uniqueRotations(hand[0]);
  for (const { shape, rotations: r } of rotations) {
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const check = canPlace(ctxState, shape, x, y);
        if (check.ok) {
          moves.push({ handIndex: 0, shape, rotations: r, x, y, score: 0 });
        }
      }
    }
  }
  return moves;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function level0(moves: AIMove[]): AIMove {
  return pickRandom(moves);
}

function level1(state: GameState, ai: Player, moves: AIMove[]): AIMove {
  const aiFruit = state.players[ai].fruit;
  let best = moves[0];
  let bestScore = -Infinity;
  for (const m of moves) {
    const nb = applyMoveOnBoard(state, m.shape, m.x, m.y, aiFruit, ai);
    const run = bestRunForFruit(nb, aiFruit);
    const s =
      run.len * 100 + (completesLine(nb, aiFruit) ? 10000 : 0) + centerBonus(getPlacementCells(m.shape, m.x, m.y));
    if (s > bestScore) {
      bestScore = s;
      best = m;
    }
  }
  return best;
}

function level2(state: GameState, ai: Player, moves: AIMove[]): AIMove {
  const human: Player = ai === 1 ? 2 : 1;
  const humanFruit = state.players[human].fruit;
  const oppRun = bestRunForFruit(state.board, humanFruit);
  const scored = moves.map((m) => ({ m, s: heuristic(state, m, ai) }));
  if (oppRun.len >= 5) {
    for (const e of scored) {
      const nb = applyMoveOnBoard(state, e.m.shape, e.m.x, e.m.y, state.players[ai].fruit, ai);
      const after = bestRunForFruit(nb, humanFruit);
      if (after.len < oppRun.len) e.s += 1000 * (oppRun.len - after.len);
    }
  }
  scored.sort((a, b) => b.s - a.s);
  return scored[0].m;
}

function evalState(state: GameState, ai: Player): number {
  const human: Player = ai === 1 ? 2 : 1;
  const aiFruit = state.players[ai].fruit;
  const humanFruit = state.players[human].fruit;
  const my = bestRunForFruit(state.board, aiFruit);
  const opp = bestRunForFruit(state.board, humanFruit);
  const scoreDiff = (state.players[ai].score - state.players[human].score) * 5000;
  return scoreDiff + my.len * 100 * (my.openLine ? 1.5 : 1) - opp.len * 110 * (opp.openLine ? 1.5 : 1);
}

function simulateMove(state: GameState, move: AIMove, mover: Player): GameState {
  const fruit = state.players[mover].fruit;
  const board = applyMoveOnBoard(state, move.shape, move.x, move.y, fruit, mover);
  const newPlayers = {
    1: { ...state.players[1] },
    2: { ...state.players[2] },
  } as GameState["players"];

  for (let y = 0; y < SIZE; y++) {
    const first = board[y][0];
    if (!first) continue;
    let ok = true;
    for (let x = 1; x < SIZE; x++) {
      const c = board[y][x];
      if (!c || c.fruit !== first.fruit) {
        ok = false;
        break;
      }
    }
    if (ok) {
      const owner: Player | null =
        newPlayers[1].fruit === first.fruit ? 1 : newPlayers[2].fruit === first.fruit ? 2 : null;
      if (owner) newPlayers[owner].score += 1;
      for (let x = 0; x < SIZE; x++) board[y][x] = null;
    }
  }
  for (let x = 0; x < SIZE; x++) {
    const first = board[0][x];
    if (!first) continue;
    let ok = true;
    for (let y = 1; y < SIZE; y++) {
      const c = board[y][x];
      if (!c || c.fruit !== first.fruit) {
        ok = false;
        break;
      }
    }
    if (ok) {
      const owner: Player | null =
        newPlayers[1].fruit === first.fruit ? 1 : newPlayers[2].fruit === first.fruit ? 2 : null;
      if (owner) newPlayers[owner].score += 1;
      for (let y = 0; y < SIZE; y++) board[y][x] = null;
    }
  }

  return {
    ...state,
    board,
    players: newPlayers,
    current: mover === 1 ? 2 : 1,
    // Advance the shared hand: drop the played card; reuse the next preview as
    // the new "current" card. We don't draw a fresh random card here because
    // randomness inside minimax would make evaluation non-deterministic.
    sharedHand: state.sharedHand.slice(1),
  };
}

function minimax(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  ai: Player,
): number {
  if (depth === 0) return evalState(state, ai);
  const mover = state.current;
  const moves = getAllValidMoves(state, mover);
  if (moves.length === 0) return evalState(state, ai);

  const TOP_N = 8;
  const ranked = moves
    .map((m) => ({ m, s: heuristic(state, m, mover) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, TOP_N)
    .map((e) => e.m);

  if (maximizing) {
    let value = -Infinity;
    for (const m of ranked) {
      const child = simulateMove(state, m, mover);
      value = Math.max(value, minimax(child, depth - 1, alpha, beta, false, ai));
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return value;
  } else {
    let value = Infinity;
    for (const m of ranked) {
      const child = simulateMove(state, m, mover);
      value = Math.min(value, minimax(child, depth - 1, alpha, beta, true, ai));
      beta = Math.min(beta, value);
      if (alpha >= beta) break;
    }
    return value;
  }
}

function levelMinimax(state: GameState, ai: Player, moves: AIMove[], depth: number): AIMove {
  const TOP_N = 12;
  const ranked = moves
    .map((m) => ({ m, s: heuristic(state, m, ai) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, TOP_N);

  let best = ranked[0].m;
  let bestVal = -Infinity;
  let alpha = -Infinity;
  const beta = Infinity;
  for (const { m } of ranked) {
    const child = simulateMove(state, m, ai);
    const v = minimax(child, depth - 1, alpha, beta, false, ai);
    if (v > bestVal) {
      bestVal = v;
      best = m;
    }
    alpha = Math.max(alpha, v);
  }
  return best;
}

/**
 * EnemyEngine entrypoint: returns the best AI move for the given difficulty.
 */
export function getBestMove(state: GameState, difficulty: Difficulty, ai: Player): AIMove | null {
  const moves = getAllValidMoves(state, ai);
  if (moves.length === 0) return null;
  switch (difficulty) {
    case 0:
      return level0(moves);
    case 1:
      return level1(state, ai, moves);
    case 2:
      return level2(state, ai, moves);
    case 3:
      return levelMinimax(state, ai, moves, 2);
    case 4:
      return levelMinimax(state, ai, moves, 4);
  }
}

export function thinkDelayMs(difficulty: Difficulty): number {
  return [350, 500, 700, 900, 1100][difficulty];
}
