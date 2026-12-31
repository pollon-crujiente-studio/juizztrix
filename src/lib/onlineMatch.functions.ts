import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { onlineFruitSchema } from "./onlineRules";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  enterOnlineQueue,
  leaveOnlineQueue,
  changeOnlineFruit,
  acknowledgeColorWarning,
  findActiveGame,
  findActiveGameSummary,
  forfeitOnlineGame,
} from "./onlineMatch.server";

export const enterQueueSchema = z.object({
  mode: z.enum(["classic", "rainbow", "sunset", "coconut"]),
  fruit: onlineFruitSchema,
  displayName: z.string().min(1).max(40),
  allowAnyVariant: z.boolean().optional(),
});

export const enterOnlineMatchmaking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => enterQueueSchema.parse(input))
  .handler(async ({ data, context }) => {
    return enterOnlineQueue({
      userId: context.userId,
      mode: data.mode,
      fruit: data.fruit,
      displayName: data.displayName,
      allowAnyVariant: data.allowAnyVariant,
    });
  });

export const leaveOnlineMatchmaking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    return leaveOnlineQueue(context.userId);
  });

export const changeFruitSchema = z.object({
  gameId: z.string().uuid(),
  fruit: onlineFruitSchema,
});

export const changeOnlineMatchFruit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => changeFruitSchema.parse(input))
  .handler(async ({ data, context }) => {
    return changeOnlineFruit({ userId: context.userId, gameId: data.gameId, fruit: data.fruit });
  });

const ackSchema = z.object({ gameId: z.string().uuid() });

export const acknowledgeOnlineColorWarning = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => ackSchema.parse(input))
  .handler(async ({ data, context }) => {
    return acknowledgeColorWarning({ userId: context.userId, gameId: data.gameId });
  });
export const getActiveOnlineMatch = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => findActiveGame(context.userId));

export const getActiveOnlineMatchSummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => findActiveGameSummary(context.userId));

export const forfeitActiveOnlineMatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ gameId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => forfeitOnlineGame(context.userId, data.gameId));
