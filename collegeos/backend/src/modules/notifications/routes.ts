import { Router } from "express";
import {
  deletePushSubscriptionController,
  getVapidPublicKeyController,
  savePushSubscriptionController
} from "./controller.js";

export const notificationsRoutes = Router();

notificationsRoutes.get("/vapid-public-key", (req, res, next) => {
  void getVapidPublicKeyController(req, res).catch(next);
});
notificationsRoutes.post("/subscriptions", (req, res, next) => {
  void savePushSubscriptionController(req, res).catch(next);
});
notificationsRoutes.delete("/subscriptions", (req, res, next) => {
  void deletePushSubscriptionController(req, res).catch(next);
});
