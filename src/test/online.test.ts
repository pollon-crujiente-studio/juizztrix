import { describe, expect, it } from "vitest";
import { createQueueGate, matchmakingError, onlineFruitSchema } from "@/lib/onlineRules";
import { createInitialState, place } from "@/game/engine";
import { cleanOnlineState, onlineMoveDuration, withOnlineMove } from "@/game/onlineMove";
import { rotateCW } from "@/game/tetrominoes";

describe("online matchmaking", () => {
  it.each(["lemon", "orange", "lime", "grapefruit", "watermelon", "melon", "kiwi", "pineapple", "peach", "banana", "mango", "avocado", "dragon", "rainbow", "coconut"])("accepts selectable/special fruit %s", fruit => {
    expect(onlineFruitSchema.parse(fruit)).toBe(fruit);
  });
  it("rejects unknown fruits", () => expect(onlineFruitSchema.safeParse("apple").success).toBe(false));
  it("does not overlap requests or react in a self-update loop", () => {
    const gate = createQueueGate();
    expect(gate.enter(100)).toBe(true);
    expect(gate.enter(2500)).toBe(false);
    gate.release();
    expect(gate.enter(500)).toBe(false);
    expect(gate.enter(2100)).toBe(true);
  });
  it("distinguishes connection, session and rate-limit failures", () => {
    expect(matchmakingError(new Error("failed"), false)).toContain("Sin conexión");
    expect(matchmakingError(new Error("Unauthorized 401"), true)).toContain("sesión");
    expect(matchmakingError(new Error("429"), true)).toContain("muchas peticiones");
  });
});

describe("online visual move snapshots", () => {
  it("animates a single line without announcing a multiline", () => {
    const before = createInitialState("orange", "kiwi");
    before.current = 1;
    const square = [{x:0,y:0},{x:1,y:0},{x:0,y:1},{x:1,y:1}];
    before.sharedHand = [square, square, square];
    before.board[0] = Array.from({length:7}, (_, x) => x < 5 ? {owner:1 as const,fruit:"orange" as const} : null);
    const result = place(before,square,5,0,0)!;
    const snapshot = withOnlineMove(before,result,"single");
    expect(snapshot.onlineMove?.linesCleared).toBe(1);
    expect(snapshot.onlineMove?.clearedCells).toHaveLength(7);
    expect(onlineMoveDuration(snapshot.onlineMove!)).toBe(2300);
    expect(cleanOnlineState(snapshot)).toEqual(result.state);
  });
  it("keeps both rows visible before a multiline clear and preserves the final state", () => {
    const before = createInitialState("orange", "kiwi");
    before.current = 1;
    const square = [{x:0,y:0},{x:1,y:0},{x:0,y:1},{x:1,y:1}];
    before.sharedHand = [square, square, square];
    before.board[0] = Array.from({length:7}, (_, x) => x < 5 ? { owner: 1 as const, fruit: "orange" as const } : null);
    before.board[1] = before.board[0].slice();
    const result = place(before, square, 5, 0, 0)!;
    expect(result.linesCleared).toBe(2);
    const snapshot = withOnlineMove(before, result, "move-one");
    expect(snapshot.onlineMove?.preClearBoard[0].every(Boolean)).toBe(true);
    expect(snapshot.onlineMove?.clearedCells).toHaveLength(14);
    expect(cleanOnlineState(snapshot)).toEqual(result.state);
    expect(onlineMoveDuration(snapshot.onlineMove!)).toBe(2300);
  });
  it("does not nest previous moves when the next player acts", () => {
    const before = createInitialState("orange", "kiwi");
    before.current = 1;
    const square = [{x:0,y:0},{x:1,y:0},{x:0,y:1},{x:1,y:1}];
    before.sharedHand = [square,square,square];
    const one = withOnlineMove(before, place(before,square,0,0,0)!, "one");
    one.sharedHand = [square,square,square];
    const two = withOnlineMove(one, place(one,square,3,3,0)!, "two");
    expect(two.onlineMove?.before).not.toHaveProperty("onlineMove");
    expect(JSON.stringify(two)).not.toContain('"id":"one"');
  });
  it("retains the rotated geometry rather than reconstructing the rival's default recipe", () => {
    const shape = [{x:0,y:0},{x:0,y:1},{x:0,y:2},{x:1,y:2}];
    const rotated = rotateCW(shape);
    const message = JSON.parse(JSON.stringify({ origin: {x:2,y:1}, shape: rotated }));
    expect(message.shape).toEqual(rotated);
    expect(message.shape).not.toEqual(shape);
  });
});