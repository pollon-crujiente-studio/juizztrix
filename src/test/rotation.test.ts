import { describe, expect, it } from "vitest";
import { rotateCW, TETROMINOES } from "@/game/tetrominoes";
import { createButtonLatch } from "@/game/buttonLatch";

const cells = (shape: { x: number; y: number }[]) =>
  shape.map((c) => `${c.x},${c.y}`).sort();

describe("piece rotation", () => {
  it("turns clockwise on screen: a piece pointing right ends pointing down", () => {
    // T piece: bar on top, stem pointing down. After a clockwise turn the
    // bar stands upright and the stem points left.
    const t = TETROMINOES["T"]!; // XXX / .X.
    expect(cells(rotateCW(t))).toEqual(cells([
      { x: 1, y: 0 },
      { x: 0, y: 1 }, { x: 1, y: 1 },
      { x: 1, y: 2 },
    ]));
  });

  it("the L piece's foot moves from bottom-right to bottom-left", () => {
    const l = TETROMINOES["L"]!; // X. / X. / XX
    expect(cells(rotateCW(l))).toEqual(cells([
      { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 },
      { x: 0, y: 1 },
    ]));
  });

  it("four turns bring the piece back", () => {
    const l = TETROMINOES["L"]!;
    expect(cells(rotateCW(rotateCW(rotateCW(rotateCW(l)))))).toEqual(cells(l));
  });
});

describe("controller rotate button", () => {
  it("counts one press while held and again only after release", () => {
    const latch = createButtonLatch();
    expect(latch.press(1, true)).toBe(true);
    for (let frame = 0; frame < 120; frame++) expect(latch.press(1, true)).toBe(false);
    expect(latch.press(1, false)).toBe(false);
    expect(latch.press(1, true)).toBe(true);
  });

  it("tracks each button on its own", () => {
    const latch = createButtonLatch();
    expect(latch.press(1, true)).toBe(true);
    expect(latch.press(2, true)).toBe(true);
    expect(latch.press(1, true)).toBe(false);
  });
});
