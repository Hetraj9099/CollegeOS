# Deployment Documentation

## Task push reminders

1. Generate a VAPID key pair with `npm run notifications:generate-vapid --workspace backend`.
2. Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` on the Render backend. Keep the private key secret. The frontend reads the public key from the backend API, so no Vercel build variable is needed.
3. Run `npm run db:migrate --workspace backend` once against the production `DATABASE_URL` to add the reminder fields and `push_subscriptions` table.
4. For reminders that continue to run while a free Render web service is asleep, create a Render Cron Job from this repository with root directory `collegeos`, schedule `* * * * *`, and command `npm run notifications:deliver-reminders --workspace backend`. Give the job the same `DATABASE_URL` and VAPID variables as the backend.
5. Deploy the frontend and backend. In the installed Android PWA, open Tasks and select **Enable reminders**. Android may ask you to allow notifications.

The backend also checks reminders while its web service process is awake. The Cron Job runs the same delivery routine once a minute; database row locks prevent two running copies from sending the same reminder concurrently.
