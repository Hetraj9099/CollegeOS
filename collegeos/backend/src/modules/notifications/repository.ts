import { db } from "../../database/connection.js";

export type StoredPushSubscription = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

export class NotificationsRepository {
  async saveSubscription(subscription: StoredPushSubscription) {
    await db.query(
      `INSERT INTO push_subscriptions (endpoint, p256dh, auth)
       VALUES ($1, $2, $3)
       ON CONFLICT (endpoint) DO UPDATE
       SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, updated_at = NOW()`,
      [subscription.endpoint, subscription.keys.p256dh, subscription.keys.auth]
    );
  }

  async deleteSubscription(endpoint: string) {
    await db.query("DELETE FROM push_subscriptions WHERE endpoint = $1", [endpoint]);
  }
}
