import type { Board, GameState, Player, TetroShape, FruitId } from "./types";
import { randomShape, rotateCW } from "./tetrominoes";

export const SIZE = 7;
export const LINE_LEN = 7; // full row/column from edge to edge
export const WIN_SCORE = 5;
export const FLIP_LIMIT = 3;

export function emptyBoard(): Board {
  return Array.from({ length: SIZE }, () => Array<null>(SIZE).fill(null));
}

export function createInitialState(
  p1Fruit: FruitId,
  p2Fruit: FruitId,
  starter?: Player,
): GameState {
  const first: Player = starter ?? (Math.random() < 0.5 ? 1 : 2);
  return {
    board: emptyBoard(),
    current: first,
    phase: "twilight",
    winner: null,
    flipsThisTurn: 0,
    message: `Empieza J${first} · Fase Crepúsculo: coloca tu receta sin solapar`,
    players: {
      1: { fruit: p1Fruit, score: 0 },
      2: { fruit: p2Fruit, score: 0 },
    },
    sharedHand: [randomShape(), randomShape(), randomShape()],
  };
}

export function inBounds(x: number, y: number) {
  return x >= 0 && y >= 0 && x < SIZE && y < SIZE;
}

export function getPlacementCells(shape: TetroShape, ox: number, oy: number) {
  return shape.map((c) => ({ x: c.x + ox, y: c.y + oy }));
}

export function canPlace(
  state: GameState,
  shape: TetroShape,
  ox: number,
  oy: number,
): { ok: boolean; reason?: string; flipsOpponent: number } {
  const cells = getPlacementCells(shape, ox, oy);
  for (const c of cells) {
    if (!inBounds(c.x, c.y)) return { ok: false, reason: "Fuera de la tabla", flipsOpponent: 0 };
  }
  if (state.phase === "twilight") {
    for (const c of cells) {
      if (state.board[c.y][c.x]) return { ok: false, reason: "No se puede solapar en Crepúsculo", flipsOpponent: 0 };
    }
    return { ok: true, flipsOpponent: 0 };
  }
  // Night: count opponent overlaps
  let flipsOpp = 0;
  for (const c of cells) {
    const cell = state.board[c.y][c.x];
    if (cell && cell.owner !== state.current) flipsOpp++;
  }
  if (flipsOpp > FLIP_LIMIT) {
    return { ok: false, reason: `Solo puedes exprimir hasta ${FLIP_LIMIT} rodajas rivales por turno`, flipsOpponent: flipsOpp };
  }
  return { ok: true, flipsOpponent: flipsOpp };
}

export function canPlayerPlaceAnywhere(state: GameState, player: Player): boolean {
  const hand = state.sharedHand;
  if (hand.length === 0) return false;
  // Only the first card in the queue is playable.
  // Try all 4 rotations since the player can rotate before placing.
  let shape = hand[0];
  const testState = { ...state, current: player };
  for (let r = 0; r < 4; r++) {
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (canPlace(testState, shape, x, y).ok) return true;
      }
    }
    shape = rotateCW(shape);
  }
  return false;
}

function scanLines(board: Board): { fruit: FruitId; cells: { x: number; y: number }[] }[] {
  const found: { fruit: FruitId; cells: { x: number; y: number }[] }[] = [];
  // Full rows (edge to edge, 7 of same fruit)
  for (let y = 0; y < SIZE; y++) {
    const first = board[y][0];
    if (!first) continue;
    let ok = true;
    for (let x = 1; x < SIZE; x++) {
      const c = board[y][x];
      if (!c || c.fruit !== first.fruit) { ok = false; break; }
    }
    if (ok) found.push({ fruit: first.fruit, cells: Array.from({ length: SIZE }, (_, x) => ({ x, y })) });
  }
  // Full columns (edge to edge, 7 of same fruit)
  for (let x = 0; x < SIZE; x++) {
    const first = board[0][x];
    if (!first) continue;
    let ok = true;
    for (let y = 1; y < SIZE; y++) {
      const c = board[y][x];
      if (!c || c.fruit !== first.fruit) { ok = false; break; }
    }
    if (ok) found.push({ fruit: first.fruit, cells: Array.from({ length: SIZE }, (_, y) => ({ x, y })) });
  }
  return found;
}

export interface PlaceResult {
  state: GameState;
  clearedCells: { x: number; y: number }[];
  scoringPlayer: Player | null;
  /** Number of full lines completed by this placement (rows + columns). */
  linesCleared: number;
  /** Board snapshot AFTER the piece is placed but BEFORE any line is cleared.
   *  Useful to show the placement animation before the splash. */
  preClearBoard: Board;
}

export function place(
  state: GameState,
  shape: TetroShape,
  ox: number,
  oy: number,
  handIndex: number,
): PlaceResult | null {
  const check = canPlace(state, shape, ox, oy);
  if (!check.ok) return null;

  const board: Board = state.board.map((row) => row.slice());
  const player = state.current;
  const myFruit = state.players[player].fruit;
  const opponent: Player = player === 1 ? 2 : 1;
  const oppFruit = state.players[opponent].fruit;
  const cells = getPlacementCells(shape, ox, oy);

  for (const c of cells) {
    const existing = board[c.y][c.x];
    if (state.phase === "night" && existing && existing.owner === player) {
      // Overlapping your OWN slice in Night: it gets turned into the rival's slice
      board[c.y][c.x] = { owner: opponent, fruit: oppFruit };
    } else {
      // Empty cell, or overlapping rival slice (squeezed): becomes yours
      board[c.y][c.x] = { owner: player, fruit: myFruit };
    }
  }

  // Snapshot the board with the piece placed but before any clears.
  const preClearBoard: Board = board.map((row) => row.slice());

  // Find scoring lines (any color). Owner of cleared line owns the score:
  // Per rules, the line is "your" line if it's of your fruit.
  // We score the player matching the fruit (in this 2-player setup current player's fruit).
  const lines = scanLines(board);
  const cleared: { x: number; y: number }[] = [];
  const clearedKeys = new Set<string>();
  let scoringPlayer: Player | null = null;
  // Count points per player so a single placement that completes multiple
  // lines awards a smoothie for EACH line.
  const gained: Record<Player, number> = { 1: 0, 2: 0 };

  if (lines.length > 0) {
    for (const ln of lines) {
      // Find which player owns this fruit
      const owner: Player | null =
        state.players[1].fruit === ln.fruit ? 1 : state.players[2].fruit === ln.fruit ? 2 : null;
      if (owner) {
        gained[owner] += 1;
        // Track a "scoring player" for the splash flight animation. If both
        // players score in the same placement, prefer the placing player.
        if (scoringPlayer === null || owner === player) scoringPlayer = owner;
      }
      for (const c of ln.cells) {
        board[c.y][c.x] = null;
        const k = `${c.x},${c.y}`;
        if (!clearedKeys.has(k)) {
          clearedKeys.add(k);
          cleared.push(c);
        }
      }
    }
  }

  // Queue the SHARED hand: remove the played card and push a fresh one at
  // the end. Both players draw from the same recipe queue.
  const newSharedHand = state.sharedHand.slice();
  newSharedHand.splice(handIndex, 1);
  newSharedHand.push(randomShape());

  const players: GameState["players"] = {
    1: { ...state.players[1], score: state.players[1].score + gained[1] },
    2: { ...state.players[2], score: state.players[2].score + gained[2] },
  };

  // Determine phase transition: if next player can't place in twilight, switch to night
  const next: Player = player === 1 ? 2 : 1;
  let phase = state.phase;
  let message = state.phase === "twilight" ? "Fase Crepúsculo: sin solapar" : "Fase Noche: solapa con cuidado";

  const draft: GameState = {
    ...state,
    board,
    players,
    sharedHand: newSharedHand,
    current: next,
    flipsThisTurn: 0,
    phase,
    message,
    winner: null,
  };

  if (phase === "twilight" && !canPlayerPlaceAnywhere(draft, next)) {
    phase = "night";
    message = "¡La barra se descontrola! Fase NOCHE: ahora puedes solapar (máx 3 rodajas rivales).";
  }

  // Win check
  let winner: Player | null = null;
  if (players[1].score >= WIN_SCORE) winner = 1;
  else if (players[2].score >= WIN_SCORE) winner = 2;

  return {
    state: { ...draft, phase, message, winner },
    clearedCells: cleared,
    scoringPlayer,
    linesCleared: lines.length,
    preClearBoard,
  };
}