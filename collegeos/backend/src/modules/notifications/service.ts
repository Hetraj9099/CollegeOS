import { sendNotification, setVapidDetails } from "web-push";
import { env } from "../../config/env.js";
import { db } from "../../database/connection.js";
import { NotificationsRepository, type StoredPushSubscription } from "./repository.js";

const repository = new NotificationsRepository();
const configured = Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT);

if (configured) {
  setVapidDetails(env.VAPID_SUBJECT!, env.VAPID_PUBLIC_KEY!, env.VAPID_PRIVATE_KEY!);
}

export class NotificationsService {
  async getPublicKey() {
    if (!configured) throw new Error("Push notifications are not configured on the server");
    return env.VAPID_PUBLIC_KEY!;
  }

  async saveSubscription(subscription: StoredPushSubscription) {
    if (!configured) throw new Error("Push notifications are not configured on the server");
    await repository.saveSubscription(subscription);
  }

  async deleteSubscription(endpoint: string) {
    await repository.deleteSubscription(endpoint);
  }
}

type PendingReminder = { id: string; title: string };

export async function deliverDueTaskReminders() {
  if (!configured) return;

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const tasks = await client.query<PendingReminder>(`
      SELECT id, title
      FROM tasks
      WHERE completed = FALSE
        AND due_date IS NOT NULL
        AND reminder_minutes_before IS NOT NULL
        AND reminder_sent_at IS NULL
        AND due_date - reminder_minutes_before * INTERVAL '1 minute' <= NOW()
      ORDER BY due_date ASC
      LIMIT 20
      FOR UPDATE SKIP LOCKED
    `);

    if (tasks.rowCount === 0) {
      await client.query("COMMIT");
      return;
    }

    const subscriptions = await client.query<{ endpoint: string; p256dh: string; auth: string }>(
      "SELECT endpoint, p256dh, auth FROM push_subscriptions"
    );
    if (subscriptions.rowCount === 0) {
      await client.query("COMMIT");
      return;
    }

    for (const task of tasks.rows) {
      let delivered = false;
      for (const subscription of subscriptions.rows) {
        try {
          await sendNotification(
            { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
            JSON.stringify({ title: "CollegeOS task reminder", body: task.title, taskId: task.id, url: "/tasks" }),
            { TTL: 60 * 60 * 24 }
          );
          delivered = true;
        } catch (error) {
          const statusCode = (error as { statusCode?: number }).statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await client.query("DELETE FROM push_subscriptions WHERE endpoint = $1", [subscription.endpoint]);
          } else {
            console.error("Push delivery failed", { taskId: task.id, statusCode });
          }
        }
      }
      if (delivered) {
        await client.query("UPDATE tasks SET reminder_sent_at = NOW() WHERE id = $1", [task.id]);
      }
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Task reminder delivery failed", error);
  } finally {
    client.release();
  }
}

export function startTaskReminderScheduler() {
  if (!configured) {
    console.warn("Task reminders are disabled: configure VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT.");
    return;
  }
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await deliverDueTaskReminders();
    } finally {
      running = false;
    }
  };
  void tick();
  const timer = setInterval(() => void tick(), 30_000);
  timer.unref();
}
