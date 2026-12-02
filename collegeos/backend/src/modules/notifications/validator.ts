import { z } from "zod";

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url().startsWith("https://"),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) })
});

export const deletePushSubscriptionSchema = z.object({
  endpoint: z.string().url().startsWith("https://")
});
