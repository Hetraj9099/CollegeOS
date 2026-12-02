import type { Request, Response } from "express";
import { NotificationsService } from "./service.js";
import { deletePushSubscriptionSchema, pushSubscriptionSchema } from "./validator.js";

const service = new NotificationsService();

export async function getVapidPublicKeyController(_req: Request, res: Response) {
  try {
    res.status(200).json({ publicKey: await service.getPublicKey() });
  } catch (error) {
    res.status(503).json({ message: (error as Error).message });
  }
}

export async function savePushSubscriptionController(req: Request, res: Response) {
  const parsed = pushSubscriptionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid push subscription", errors: parsed.error.format() });
    return;
  }
  try {
    await service.saveSubscription(parsed.data);
    res.status(201).json({ subscribed: true });
  } catch (error) {
    res.status(503).json({ message: (error as Error).message });
  }
}

export async function deletePushSubscriptionController(req: Request, res: Response) {
  const parsed = deletePushSubscriptionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid push subscription", errors: parsed.error.format() });
    return;
  }
  await service.deleteSubscription(parsed.data.endpoint);
  res.status(200).json({ subscribed: false });
}
