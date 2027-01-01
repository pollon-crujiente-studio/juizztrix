import { beforeEach, describe, expect, it, vi } from "vitest";
import { createInitialState } from "@/game/engine";
import { cleanOnlineState } from "@/game/onlineMove";
import { TETROMINOES } from "@/game/tetrominoes";
import { isPlayableGame, submitMoveSchema } from "@/lib/onlineRules";
const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: mocks.rpc } }));
import { acknowledgeColorWarning, changeOnlineFruit, submitOnlineMove, claimOpponentDisconnect, expireOnlineTurn } from "@/lib/onlineMatch.server";

const match = () => {
  const state = createInitialState("orange", "kiwi", 1);
  state.sharedHand = [TETROMINOES.O, TETROMINOES.I, TETROMINOES.L];
  return { id: "match", p1_id: "self", p2_id: "rival", p1_fruit: "orange", p2_fruit: "kiwi", variant: "classic",
    state, status: "active", state_version: 4, last_move_id: null, match_warning: { kind: "ok" } };
};
const intent = { gameId: "match", userId: "self", moveId: "move", rotation: 0, x: 0, y: 0, expectedVersion: 4 };
const read = (game: unknown, elapsed_ms = 0) => mocks.rpc.mockResolvedValueOnce({ data: { game, elapsed_ms }, error: null });

describe("authoritative online intents", () => {
  beforeEach(() => mocks.rpc.mockReset());
  it("refuses a client board, elapsed time, player identity and preview recipe", () => {
    const data = { ...intent, gameId: "00000000-0000-4000-8000-000000000001", moveId: "00000000-0000-4000-8000-000000000002" };
    const { userId: _id, ...safe } = data;
    expect(submitMoveSchema.safeParse(safe).success).toBe(true);
    for (const extra of [{ state: {} }, { elapsedMs: 0 }, { userId: "someone" }, { pieceIndex: 1 }, { rotation: 4 }]) {
      expect(submitMoveSchema.safeParse({ ...safe, ...extra }).success).toBe(false);
    }
  });
  it("ignores the initializing row until its board is ready", () => {
    expect(isPlayableGame({ status: "initializing", state: null })).toBe(false);
    expect(isPlayableGame({ status: "active", state: null })).toBe(false);
    expect(isPlayableGame({ status: "initializing", state: {} })).toBe(false);
    expect(isPlayableGame({ status: "active", state: {} })).toBe(true);
  });
  it("recalculates the first recipe and persists a bounded visual snapshot", async () => {
    const game = match(); read(game);
    mocks.rpc.mockImplementationOnce(async (_name, args) => ({ data: { ...game, state: args.p_state, last_move_id: args.p_move_id }, error: null }));
    const result = await submitOnlineMove(intent);
    expect(result.kind).toBe("ok");
    expect(result.game.state!.board.flat().filter(Boolean)).toHaveLength(4);
    expect(result.game.state!.sharedHand[0]).toEqual(TETROMINOES.I);
    expect(mocks.rpc).toHaveBeenLastCalledWith("save_online_move", expect.objectContaining({ p_expected_version: 4, p_player_id: "self" }));
    expect(cleanOnlineState(result.game.state!)).not.toHaveProperty("onlineMove");
  });
  it("rejects a non-player before writing", async () => {
    read(match());
    await expect(submitOnlineMove({ ...intent, userId: "outsider" })).rejects.toThrow("No formas parte");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("rejects a move out of turn", async () => {
    read(match());
    await expect(submitOnlineMove({ ...intent, userId: "rival" })).rejects.toThrow("No es tu turno");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("rejects an illegal placement", async () => {
    read(match());
    await expect(submitOnlineMove({ ...intent, x: 6, y: 6 })).rejects.toThrow("Fuera de la tabla");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("returns the newer state for a stale intent without writing", async () => {
    const game = match(); read(game);
    await expect(submitOnlineMove({ ...intent, expectedVersion: 3 })).resolves.toEqual({ kind: "stale", game });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("repeating the saved move is idempotent even after the turn changes", async () => {
    const game = { ...match(), last_move_id: "move" }; read(game);
    await expect(submitOnlineMove({ ...intent, expectedVersion: 1 })).resolves.toEqual({ kind: "ok", game });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("uses elapsed time from SQL, not the application clock", async () => {
    const game = match(); game.state.mode = "sunset"; game.state.timers = { 1: 30000, 2: 30000 }; read(game, 12000);
    mocks.rpc.mockImplementationOnce(async (_name, args) => ({ data: { ...game, state: args.p_state, last_move_id: args.p_move_id }, error: null }));
    const result = await submitOnlineMove(intent);
    expect(result.game.state!.timers![1]).toBe(18000);
  });
  it("closes an expired clock atomically without placing a recipe", async () => {
    const game = match(); game.state.mode = "sunset"; game.state.timers = { 1: 30000, 2: 30000 }; read(game, 40000);
    mocks.rpc.mockImplementationOnce(async (_name, args) => ({ data: { applied: true, game: { ...game, state: args.p_state, status: "finished" } }, error: null }));
    const result = await submitOnlineMove(intent);
    expect(result.game.state!.winner).toBe(2);
    expect(result.game.state!.board.flat().filter(Boolean)).toHaveLength(0);
    expect(mocks.rpc).toHaveBeenLastCalledWith("finish_online_game", expect.objectContaining({ p_winner: 2 }));
  });
  it("does not accept a premature timeout requested by either player", async () => {
    const game = match(); game.state.mode = "sunset"; game.state.timers = { 1: 30000, 2: 30000 }; read(game, 5000);
    await expect(expireOnlineTurn("rival", "match")).resolves.toEqual({ game, remainingMs: 25000 });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("derives the disconnect claimant from the authenticated caller, with no grace input", async () => {
    const game = match(); mocks.rpc.mockResolvedValueOnce({ data: { applied: false, remaining_ms: 1000, game }, error: null });
    await claimOpponentDisconnect({ userId: "self", gameId: "match", expectedVersion: 4 });
    expect(mocks.rpc).toHaveBeenCalledWith("claim_opponent_disconnect", { p_game_id: "match", p_claimer_id: "self", p_expected_version: 4 });
  });
});

describe("fruit warning guards", () => {
  beforeEach(() => mocks.rpc.mockReset());
  const fruitInput = { userId: "self", gameId: "match", expectedVersion: 4, fruit: "lime" as const };
  it("does not allow fruit changes after play starts", async () => {
    read(match());
    await expect(changeOnlineFruit(fruitInput)).rejects.toThrow("ya no se puede cambiar");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("only lets the designated player resolve the same-fruit clash", async () => {
    read({ ...match(), status: "pending_fruit", match_warning: { kind: "same", forceChangeUserId: "rival" } });
    await expect(changeOnlineFruit(fruitInput)).rejects.toThrow("Le toca cambiar");
  });
  it("refuses a replacement equal to the rival fruit", async () => {
    read({ ...match(), status: "pending_fruit", match_warning: { kind: "same", forceChangeUserId: "self" } });
    await expect(changeOnlineFruit({ ...fruitInput, fruit: "kiwi" })).rejects.toThrow("distinta");
  });
  it("cannot accept a same-fruit warning as a colour warning", async () => {
    read({ ...match(), status: "pending_fruit", match_warning: { kind: "same", forceChangeUserId: "self" } });
    await expect(acknowledgeColorWarning(fruitInput)).rejects.toThrow("no espera confirmación");
  });
  it("keeps a similar colour pending until it is acknowledged", async () => {
    const game = { ...match(), status: "pending_fruit", match_warning: { kind: "color" } }; read(game);
    mocks.rpc.mockImplementationOnce(async (_name, args) => ({ data: { ...game, match_warning: args.p_warning }, error: null }));
    const result = await changeOnlineFruit(fruitInput); // lime and kiwi share the green group
    expect(result.game.match_warning?.kind).toBe("color");
    expect(mocks.rpc).toHaveBeenLastCalledWith("resolve_online_fruit", expect.objectContaining({ p_expected_kind: "color", p_expected_version: 4 }));
  });
  it("a simultaneous fruit change returns the latest state without resetting it", async () => {
    const game = { ...match(), status: "pending_fruit", match_warning: { kind: "color" } }; read(game);
    mocks.rpc.mockResolvedValueOnce({ data: null, error: null });
    const newer = { ...game, status: "active", state_version: 5 }; read(newer);
    await expect(changeOnlineFruit(fruitInput)).resolves.toEqual({ kind: "stale", game: newer });
  });
});
