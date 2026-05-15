import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  enterOnlineQueue,
  leaveOnlineQueue,
  changeOnlineFruit,
  acknowledgeColorWarning,
} from "./onlineMatch.server";

const enterQueueSchema = z.object({
  mode: z.enum(["classic", "rainbow", "sunset", "coconut"]),
  fruit: z.enum(["orange", "kiwi", "watermelon", "lemon", "melon", "grapefruit", "dragon", "rainbow", "coconut"]),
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

const changeFruitSchema = z.object({
  gameId: z.string().uuid(),
  fruit: z.enum(["orange", "kiwi", "watermelon", "lemon", "melon", "grapefruit", "dragon", "rainbow", "coconut"]),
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