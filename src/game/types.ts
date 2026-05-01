export type FruitId = "orange" | "kiwi" | "watermelon" | "lemon" | "melon" | "grapefruit";
export type Player = 1 | 2;
export type Phase = "twilight" | "night";

export interface Cell {
  owner: Player;
  fruit: FruitId;
}

export type Board = (Cell | null)[][]; // 7x7

export interface PlayerState {
  fruit: FruitId;
  score: number;
}

export type Coord = { x: number; y: number };
export type TetroShape = Coord[];

export interface GameState {
  board: Board;
  current: Player;
  players: Record<Player, PlayerState>;
  /** Shared recipe queue. Both players draw from the same pool: the player on
   *  turn always plays sharedHand[0]; sharedHand[1..2] are previews of the
   *  next two upcoming recipes (they will be played by whichever player is on
   *  turn at that moment). */
  sharedHand: TetroShape[];
  phase: Phase;
  winner: Player | null;
  flipsThisTurn: number;
  message: string;
}