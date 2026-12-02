import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { startTaskReminderScheduler } from "./modules/notifications/service.js";

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`CollegeOS backend listening on port ${env.PORT}`);
  startTaskReminderScheduler();
});
