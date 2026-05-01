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
  hand: TetroShape[]; // current recipe cards
}

export type Coord = { x: number; y: number };
export type TetroShape = Coord[];

export interface GameState {
  board: Board;
  current: Player;
  players: Record<Player, PlayerState>;
  phase: Phase;
  winner: Player | null;
  flipsThisTurn: number;
  message: string;
}