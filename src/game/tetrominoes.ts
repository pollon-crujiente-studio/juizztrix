import type { TetroShape } from "./types";

// Classic tetrominoes - sets of relative coords
export const TETROMINOES: Record<string, TetroShape> = {
  I: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }],
  O: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
  T: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 1 }],
  S: [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
  Z: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }],
  L: [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 }, { x: 1, y: 2 }],
  J: [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 2 }, { x: 0, y: 2 }],
};

export const TETRO_KEYS = Object.keys(TETROMINOES);

export function normalize(shape: TetroShape): TetroShape {
  const minX = Math.min(...shape.map((c) => c.x));
  const minY = Math.min(...shape.map((c) => c.y));
  return shape
    .map((c) => ({ x: c.x - minX, y: c.y - minY }))
    .sort((a, b) => a.y - b.y || a.x - b.x);
}

/**
 * Quarter turn clockwise as the player sees it. The board's Y axis points
 * down, so a clockwise turn is (x, y) -> (-y, x): what pointed right now
 * points down.
 */
export function rotateCW(shape: TetroShape): TetroShape {
  return normalize(shape.map((c) => ({ x: -c.y, y: c.x })));
}

/** Clockwise turns (0-3) that take `base` to `shape`. */
export function rotationBetween(base: TetroShape, shape: TetroShape): number {
  const target = JSON.stringify(normalize(shape));
  let turned = normalize(base);
  for (let r = 0; r < 4; r++) {
    if (JSON.stringify(turned) === target) return r;
    turned = rotateCW(turned);
  }
  return 0;
}

export function shapeBounds(shape: TetroShape) {
  const w = Math.max(...shape.map((c) => c.x)) + 1;
  const h = Math.max(...shape.map((c) => c.y)) + 1;
  return { w, h };
}

export function randomShape(): TetroShape {
  const k = TETRO_KEYS[Math.floor(Math.random() * TETRO_KEYS.length)];
  let s = TETROMINOES[k];
  const rot = Math.floor(Math.random() * 4);
  for (let i = 0; i < rot; i++) s = rotateCW(s);
  return s;
}
