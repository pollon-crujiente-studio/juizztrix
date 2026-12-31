import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { onlineFruitSchema, submitMoveSchema } from "./onlineRules";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  enterOnlineQueue,
  leaveOnlineQueue,
  changeOnlineFruit,
  acknowledgeColorWarning,
  findActiveGame,
  findActiveGameSummary,
  forfeitOnlineGame,
  submitOnlineMove,
  heartbeatOnlineGame,
  claimOpponentDisconnect,
  expireOnlineTurn,
} from "./onlineMatch.server";

export const enterQueueSchema = z.object({
  mode: z.enum(["classic", "rainbow", "sunset", "coconut"]),
  fruit: onlineFruitSchema,
  displayName: z.string().min(1).max(40),
  allowAnyVariant: z.boolean().optional(),
});

const gameSchema = z.object({ gameId: z.string().uuid() });
const versionedGameSchema = gameSchema.extend({ expectedVersion: z.number().int().min(0) });

export const enterOnlineMatchmaking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => enterQueueSchema.parse(input))
  .handler(async ({ data, context }) => enterOnlineQueue({ ...data, userId: context.userId }));

export const leaveOnlineMatchmaking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => leaveOnlineQueue(context.userId));

export const changeFruitSchema = versionedGameSchema.extend({ fruit: onlineFruitSchema });

export const changeOnlineMatchFruit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => changeFruitSchema.parse(input))
  .handler(async ({ data, context }) => changeOnlineFruit({ ...data, userId: context.userId }));

export const acknowledgeOnlineColorWarning = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => versionedGameSchema.parse(input))
  .handler(async ({ data, context }) => acknowledgeColorWarning({ ...data, userId: context.userId }));

export const submitOnlineMatchMove = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => submitMoveSchema.parse(input))
  .handler(async ({ data, context }) => submitOnlineMove({ ...data, userId: context.userId }));

export const heartbeatOnlineMatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => gameSchema.parse(input))
  .handler(async ({ data, context }) => heartbeatOnlineGame(context.userId, data.gameId));

export const claimOnlineDisconnect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => versionedGameSchema.parse(input))
  .handler(async ({ data, context }) => claimOpponentDisconnect({ ...data, userId: context.userId }));

export const expireOnlineMatchTurn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => gameSchema.parse(input))
  .handler(async ({ data, context }) => expireOnlineTurn(context.userId, data.gameId));

export const getActiveOnlineMatch = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => findActiveGame(context.userId));

export const getActiveOnlineMatchSummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => findActiveGameSummary(context.userId));

export const forfeitActiveOnlineMatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => gameSchema.parse(input))
  .handler(async ({ data, context }) => forfeitOnlineGame(context.userId, data.gameId));
