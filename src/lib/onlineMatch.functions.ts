import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { enterOnlineQueue, leaveOnlineQueue } from "./onlineMatch.server";

const enterQueueSchema = z.object({
  mode: z.enum(["classic", "rainbow", "sunset", "coconut"]),
  fruit: z.enum(["orange", "kiwi", "watermelon", "lemon", "melon", "grapefruit", "dragon", "rainbow", "coconut"]),
  displayName: z.string().min(1).max(40),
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
    });
  });

export const leaveOnlineMatchmaking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    return leaveOnlineQueue(context.userId);
  });