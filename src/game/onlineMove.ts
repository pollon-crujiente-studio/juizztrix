import type { Board, Coord, GameState } from "./types";
import type { PlaceResult } from "./engine";

export interface OnlineMove {
  id: string;
  before: GameState;
  preClearBoard: Board;
  clearedCells: Coord[];
  flippedCells: Coord[];
  linesCleared: number;
}
export type OnlineState = GameState & { onlineMove?: OnlineMove };

/** Strip previous visual metadata: snapshots never nest or grow per turn. */
export function cleanOnlineState(state: OnlineState): GameState {
  const { onlineMove: _move, ...clean } = state;
  return clean;
}

export function withOnlineMove(before: OnlineState, result: PlaceResult, id: string): OnlineState {
  const flippedCells: Coord[] = [];
  before.board.forEach((row, y) => row.forEach((cell, x) => {
    const after = result.preClearBoard[y]?.[x];
    if (cell && after && (cell.owner !== after.owner || cell.fruit !== after.fruit)) flippedCells.push({ x, y });
  }));
  return { ...cleanOnlineState(result.state), onlineMove: {
    id, before: cleanOnlineState(before), preClearBoard: result.preClearBoard,
    clearedCells: result.clearedCells, flippedCells, linesCleared: result.linesCleared,
  } };
}

export function onlineMoveDuration(move: OnlineMove) {
  return move.clearedCells.length ? 2300 : move.flippedCells.length ? 1150 : 750;
}