import { beforeEach, describe, expect, it, vi } from "vitest";
import { createInitialState } from "@/game/engine";

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
import { forfeitOnlineGame } from "@/lib/onlineMatch.server";

describe("declining online continuation", () => {
  beforeEach(() => mocks.from.mockReset());
  it("awards the victory to the rival and records both players once", async () => {
    const game = { id:"match",p1_id:"self",p2_id:"rival",status:"active",winner:null,state:createInitialState("orange","kiwi") };
    const update = vi.fn();
    const chain: any = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({data:game,error:null}), update: (value: unknown) => { update(value); return chain; },
      then: (resolve: (value: unknown) => void) => resolve({data:[{id:"match"}],error:null}) };
    const statsUpdate = vi.fn();
    const stats: any = { select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),
      maybeSingle:vi.fn().mockResolvedValue({data:{wins:0,losses:0,games_played:0,total_score:0},error:null}),
      update:(value:unknown)=>{ statsUpdate(value);return stats; },
      then:(resolve:(value:unknown)=>void)=>resolve({error:null}) };
    mocks.from.mockImplementation(table => table === "online_games" ? chain : stats);
    await forfeitOnlineGame("self","match");
    expect(update).toHaveBeenCalledWith(expect.objectContaining({winner:2,status:"finished"}));
    expect(statsUpdate.mock.calls.map(call => call[0])).toEqual([
      {wins:0,losses:1,games_played:1,total_score:0}, {wins:1,losses:0,games_played:1,total_score:0},
    ]);
  });
  it("does not let a non-participant abandon another match", async () => {
    const chain = { select: vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),single:vi.fn().mockResolvedValue({data:{p1_id:"one",p2_id:"two"},error:null}) };
    mocks.from.mockReturnValue(chain);
    await expect(forfeitOnlineGame("outsider","match")).rejects.toThrow("No formas parte");
    expect(mocks.from).toHaveBeenCalledTimes(1);
  });
  it("does not count an already finished match again", async () => {
    const chain = { select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),single:vi.fn().mockResolvedValue({data:{p1_id:"one",p2_id:"two",status:"finished",winner:2},error:null}) };
    mocks.from.mockReturnValue(chain);
    await expect(forfeitOnlineGame("one","match")).resolves.toEqual({ok:true});
    expect(mocks.from).toHaveBeenCalledTimes(1);
  });
});