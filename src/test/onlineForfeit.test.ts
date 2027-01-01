import { beforeEach, describe, expect, it, vi } from "vitest";
import { createInitialState } from "@/game/engine";

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: mocks.rpc } }));
import { forfeitOnlineGame } from "@/lib/onlineMatch.server";

const match = () => ({ id: "match", p1_id: "self", p2_id: "rival", status: "active", state_version: 0,
  winner: null, state: createInitialState("orange", "kiwi") });

describe("declining online continuation", () => {
  beforeEach(() => mocks.rpc.mockReset());
  it("awards victory to the rival using the atomic close/statistics RPC", async () => {
    const game = match();
    mocks.rpc.mockResolvedValueOnce({ data: { game, elapsed_ms: 0 }, error: null })
      .mockResolvedValueOnce({ data: { applied: true, game: { ...game, status: "finished", winner: 2 } }, error: null });
    await expect(forfeitOnlineGame("self", "match")).resolves.toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenLastCalledWith("finish_online_game", expect.objectContaining({
      p_winner: 2, p_is_draw: false, p_expected_version: 0,
      p_state: expect.objectContaining({ winner: 2, message: "Abandono" }),
    }));
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
  });
  it("does not let a non-participant abandon another match", async () => {
    mocks.rpc.mockResolvedValue({ data: { game: match(), elapsed_ms: 0 }, error: null });
    await expect(forfeitOnlineGame("outsider", "match")).rejects.toThrow("No formas parte");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("does not count an already finished match again", async () => {
    mocks.rpc.mockResolvedValue({ data: { game: { ...match(), status: "finished" }, elapsed_ms: 0 }, error: null });
    await expect(forfeitOnlineGame("self", "match")).resolves.toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("retries with the new version if a move races the forfeit", async () => {
    const game = match();
    const changed = { ...game, state_version: 1 };
    mocks.rpc.mockResolvedValueOnce({ data: { game, elapsed_ms: 0 }, error: null })
      .mockResolvedValueOnce({ data: { applied: false, stale: true, game: changed }, error: null })
      .mockResolvedValueOnce({ data: { game: changed, elapsed_ms: 0 }, error: null })
      .mockResolvedValueOnce({ data: { applied: true, game: { ...changed, status: "finished" } }, error: null });
    await expect(forfeitOnlineGame("self", "match")).resolves.toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenLastCalledWith("finish_online_game", expect.objectContaining({ p_expected_version: 1 }));
  });
});
