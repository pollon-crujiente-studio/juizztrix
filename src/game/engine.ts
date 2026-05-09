import type { Board, Cell, GameState, Player, TetroShape, FruitId, GameMode, SunsetDay } from "./types";
import { randomShape, rotateCW } from "./tetrominoes";

export const SIZE = 7;
export const LINE_LEN = 7; // full row/column from edge to edge
export const WIN_SCORE = 5;
export const FLIP_LIMIT = 3;

/** Sunset Rush: tiempo inicial por jugador (3 minutos en ms). */
export const SUNSET_INITIAL_MS = 3 * 60 * 1000;
/** Sunset Rush: bonus por línea (15 s). */
export const SUNSET_LINE_BONUS_MS = 15 * 1000;
/** Sunset Rush: penalización por colocar sobre fruta del dragón (-10 s). */
export const SUNSET_DRAGON_BONUS_MS = -10 * 1000;

/** Coconut Crush: cocos que caen al pasar a la Golden Hour. */
export const COCONUT_INITIAL_DROP = 3;

export function emptyBoard(): Board {
  return Array.from({ length: SIZE }, () => Array<null>(SIZE).fill(null));
}

/** ¿La celda actúa como vacía para el sistema de líneas? */
function isLineWildcard(cell: Cell | null, fruit: FruitId): boolean {
  if (!cell) return false;
  if (cell.fruit === "rainbow") return true;
  return cell.fruit === fruit;
}
/** Dragon counts as empty for line scanning. */
function isLineEmpty(cell: Cell | null): boolean {
  return !cell || cell.fruit === "dragon";
}

const ALL_FRUITS_PLAYER: FruitId[] = ["orange", "kiwi", "watermelon", "lemon", "melon", "grapefruit"];

function sunsetPrefillCount(day: SunsetDay): number {
  const x = 7 * day;
  return x % 2 === 0 ? x + 1 : x;
}

function buildSunsetPrefill(p1Fruit: FruitId, p2Fruit: FruitId, day: SunsetDay): Board {
  const board = emptyBoard();
  const total = Math.min(SIZE * SIZE, sunsetPrefillCount(day));
  // pick distinct random cells
  const all: { x: number; y: number }[] = [];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) all.push({ x, y });
  // shuffle
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  for (let i = 0; i < total; i++) {
    const c = all[i];
    const owner: Player = i % 2 === 0 ? 1 : 2;
    board[c.y][c.x] = { owner, fruit: owner === 1 ? p1Fruit : p2Fruit };
  }
  return board;
}

/**
 * Coconut Crush: place `count` coconuts on the board.
 * Rules:
 *  - Never on the four borders.
 *  - Try to avoid touching another coconut and to avoid the same row/column.
 *    Relax those constraints in stages if no candidates remain.
 *  - Coconuts overlap any existing fruit (the slice underneath is lost).
 *  - Never overlap another coconut.
 */
function dropCoconuts(board: Board, count: number): { x: number; y: number }[] {
  const dropped: { x: number; y: number }[] = [];
  for (let i = 0; i < count; i++) {
    // Build the pool of candidate cells: interior only, not already a coconut.
    const pool: { x: number; y: number }[] = [];
    for (let y = 1; y < SIZE - 1; y++) {
      for (let x = 1; x < SIZE - 1; x++) {
        const cur = board[y][x];
        if (cur && cur.fruit === "coconut") continue;
        pool.push({ x, y });
      }
    }
    if (pool.length === 0) break;

    const usedRows = new Set<number>();
    const usedCols = new Set<number>();
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const c = board[y][x];
        if (c && c.fruit === "coconut") {
          usedRows.add(y);
          usedCols.add(x);
        }
      }
    }
    const isAdj = (x: number, y: number) => {
      const ds = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dy] of ds) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
        const c = board[ny][nx];
        if (c && c.fruit === "coconut") return true;
      }
      return false;
    };

    // Tier 1: not adjacent, not in same row/col.
    let candidates = pool.filter((c) => !isAdj(c.x, c.y) && !usedRows.has(c.y) && !usedCols.has(c.x));
    // Tier 2: not adjacent (allow shared row/col).
    if (candidates.length === 0) candidates = pool.filter((c) => !isAdj(c.x, c.y));
    // Tier 3: anything goes (must be interior + not a coconut).
    if (candidates.length === 0) candidates = pool;

    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    board[pick.y][pick.x] = { owner: 1, fruit: "coconut" };
    dropped.push(pick);
  }
  return dropped;
}

export function createInitialState(
  p1Fruit: FruitId,
  p2Fruit: FruitId,
  starter?: Player,
  options?: { mode?: GameMode; sunsetDay?: SunsetDay },
): GameState {
  const first: Player = starter ?? (Math.random() < 0.5 ? 1 : 2);
  const mode: GameMode = options?.mode ?? "classic";
  if (mode === "sunset") {
    const day = options?.sunsetDay ?? 3;
    return {
      board: buildSunsetPrefill(p1Fruit, p2Fruit, day),
      current: first,
      phase: "night",
      winner: null,
      flipsThisTurn: 0,
      message: `🌇 Sunset Rush · Golden Hour · ${first === 1 ? "J1" : "J2"} empieza`,
      players: {
        1: { fruit: p1Fruit, score: 0 },
        2: { fruit: p2Fruit, score: 0 },
      },
      sharedHand: [randomShape(), randomShape(), randomShape()],
      mode,
      timers: { 1: SUNSET_INITIAL_MS, 2: SUNSET_INITIAL_MS },
    };
  }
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
    mode,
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
      const ex = state.board[c.y][c.x];
      if (!ex) continue;
      // Dragon fruit acts as an empty slot (placing on it is encouraged).
      if (ex.fruit === "dragon") continue;
      if (ex.fruit === "coconut") return { ok: false, reason: "Los cocos son irrompibles", flipsOpponent: 0 };
      return { ok: false, reason: "No se puede solapar en Sunshine!", flipsOpponent: 0 };
    }
    return { ok: true, flipsOpponent: 0 };
  }
  // Night: count opponent overlaps. Rainbow & dragon don't count.
  let flipsOpp = 0;
  for (const c of cells) {
    const cell = state.board[c.y][c.x];
    if (!cell) continue;
    if (cell.fruit === "coconut") return { ok: false, reason: "Los cocos son irrompibles", flipsOpponent: 0 };
    if (cell.fruit === "rainbow" || cell.fruit === "dragon") continue;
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

function scanLines(
  board: Board,
  fruits: FruitId[],
): { fruit: FruitId; cells: { x: number; y: number }[] }[] {
  const found: { fruit: FruitId; cells: { x: number; y: number }[] }[] = [];
  for (const fruit of fruits) {
    // Rows
    for (let y = 0; y < SIZE; y++) {
      let ok = true;
      for (let x = 0; x < SIZE; x++) {
        const c = board[y][x];
        if (!c) { ok = false; break; }
        if (c.fruit === "dragon") { ok = false; break; }
        if (c.fruit === "rainbow") continue;
        if (c.fruit !== fruit) { ok = false; break; }
      }
      if (ok) found.push({ fruit, cells: Array.from({ length: SIZE }, (_, x) => ({ x, y })) });
    }
    // Columns
    for (let x = 0; x < SIZE; x++) {
      let ok = true;
      for (let y = 0; y < SIZE; y++) {
        const c = board[y][x];
        if (!c) { ok = false; break; }
        if (c.fruit === "dragon") { ok = false; break; }
        if (c.fruit === "rainbow") continue;
        if (c.fruit !== fruit) { ok = false; break; }
      }
      if (ok) found.push({ fruit, cells: Array.from({ length: SIZE }, (_, y) => ({ x, y })) });
    }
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
  /** Sunset Rush: bonus de tiempo (ms) ganado por el jugador que coloca. */
  timeBonusMs?: number;
  /** Cells that became "rainbow" sherbet during this placement (phase 2 fill). */
  rainbowFilled?: { x: number; y: number }[];
  /** Cells where a new dragon fruit was added after lines cleared. */
  dragonAdded?: { x: number; y: number }[];
  /** Cells where a new coconut was dropped (phase transition or line clears). */
  coconutsAdded?: { x: number; y: number }[];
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
  let timeBonusMs = 0;

  for (const c of cells) {
    const existing = board[c.y][c.x];
    // Coconut is unbreakable — never overwrite it.
    if (existing && existing.fruit === "coconut") continue;
    // Rainbow sherbet always prevails; the slice "vanishes" on top.
    if (existing && existing.fruit === "rainbow") continue;
    // Dragon fruit (Sunset Rush): replaced by the player's slice and grants +25s.
    if (existing && existing.fruit === "dragon") {
      board[c.y][c.x] = { owner: player, fruit: myFruit };
      timeBonusMs += SUNSET_DRAGON_BONUS_MS;
      continue;
    }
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
  const fruitsToScan: FruitId[] = [state.players[1].fruit, state.players[2].fruit];
  const lines = scanLines(board, fruitsToScan);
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
        const cur = board[c.y][c.x];
        // Rainbow sherbet stays; only fruit cells clear.
        if (cur && cur.fruit === "rainbow") continue;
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
  let message = state.phase === "twilight" ? "Sunshine!: sin solapar" : "Golden Hour: solapa con cuidado";
  let rainbowFilled: { x: number; y: number }[] | undefined;
  let dragonAdded: { x: number; y: number }[] | undefined;
  let coconutsAdded: { x: number; y: number }[] | undefined;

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
    // Rainbow Sherbet mode: fill empty cells with rainbow on transition.
    if (state.mode === "rainbow") {
      rainbowFilled = [];
      const empties: { x: number; y: number }[] = [];
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          if (!board[y][x]) empties.push({ x, y });
        }
      }
      // shuffle
      for (let i = empties.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [empties[i], empties[j]] = [empties[j], empties[i]];
      }
      const MAX_RAINBOW = 5;
      const isAdjRainbow = (x: number, y: number) => {
        const ds = [[1,0],[-1,0],[0,1],[0,-1]];
        for (const [dx,dy] of ds) {
          const nx = x+dx, ny = y+dy;
          if (nx<0||ny<0||nx>=SIZE||ny>=SIZE) continue;
          const c = board[ny][nx];
          if (c && c.fruit === "rainbow") return true;
        }
        return false;
      };
      // Pass 1: only non-adjacent
      for (const e of empties) {
        if (rainbowFilled.length >= MAX_RAINBOW) break;
        if (isAdjRainbow(e.x, e.y)) continue;
        board[e.y][e.x] = { owner: 1, fruit: "rainbow" };
        rainbowFilled.push(e);
      }
      // Pass 2: if board has no other empties left and we still need more, allow adjacency
      if (rainbowFilled.length < MAX_RAINBOW) {
        const stillEmpty = empties.filter((e) => !board[e.y][e.x]);
        // Only relax when no truly-empty cells remain elsewhere (i.e., we already considered all)
        // Per rules: solo se permite tocar si no hubiera más hueco.
        // Si quedan huecos pero todos son adyacentes a un sorbete, los usamos.
        for (const e of stillEmpty) {
          if (rainbowFilled.length >= MAX_RAINBOW) break;
          board[e.y][e.x] = { owner: 1, fruit: "rainbow" };
          rainbowFilled.push(e);
        }
      }
    }
    // Coconut Crush: drop initial coconuts on entering Golden Hour.
    if (state.mode === "coconut") {
      coconutsAdded = dropCoconuts(board, COCONUT_INITIAL_DROP);
    }
  }

  // Sunset Rush: bonus de tiempo por líneas y bonus dragón. Añadir dragon en hueco.
  let timers = state.timers;
  if (state.mode === "sunset") {
    const linesCount = lines.length;
    timeBonusMs += linesCount * SUNSET_LINE_BONUS_MS;
    if (timers) {
      timers = { ...timers, [player]: timers[player] + timeBonusMs } as Record<Player, number>;
    }
    if (linesCount > 0) {
      // pick a random empty cell for a new dragon fruit
      const empties: { x: number; y: number }[] = [];
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (!board[y][x]) empties.push({ x, y });
      if (empties.length > 0) {
        const pick = empties[Math.floor(Math.random() * empties.length)];
        board[pick.y][pick.x] = { owner: player, fruit: "dragon" };
        dragonAdded = [pick];
      }
    }
  }

  // Coconut Crush: each line cleared during Golden Hour drops a new coconut.
  if (state.mode === "coconut" && state.phase === "night" && lines.length > 0) {
    const dropped = dropCoconuts(board, lines.length);
    coconutsAdded = coconutsAdded ? [...coconutsAdded, ...dropped] : dropped;
  }

  // Win check
  let winner: Player | null = null;
  if (state.mode !== "sunset") {
    if (players[1].score >= WIN_SCORE) winner = 1;
    else if (players[2].score >= WIN_SCORE) winner = 2;
  }

  return {
    state: { ...draft, board, phase, message, winner, timers },
    clearedCells: cleared,
    scoringPlayer,
    linesCleared: lines.length,
    preClearBoard,
    timeBonusMs: timeBonusMs > 0 ? timeBonusMs : undefined,
    rainbowFilled,
    dragonAdded,
    coconutsAdded,
  };
}