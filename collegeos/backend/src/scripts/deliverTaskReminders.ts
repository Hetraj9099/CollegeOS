import { closeDatabaseConnection } from "../database/connection.js";
import { deliverDueTaskReminders } from "../modules/notifications/service.js";

try {
  await deliverDueTaskReminders();
} finally {
  await closeDatabaseConnection();
}
