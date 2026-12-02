/// <reference lib="webworker" />

import { clientsClaim } from "workbox-core";
import { cleanupOutdatedCaches, precacheAndRoute } from "workbox-precaching";

type ReminderPayload = { title?: string; body?: string; taskId?: string; url?: string };
const worker = self as unknown as ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<string | { url: string; revision: string | null }>;
};

worker.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
// @ts-expect-error Workbox injects this manifest during the production build.
precacheAndRoute(self.__WB_MANIFEST);

worker.addEventListener("push", (event) => {
  const payload = (event as PushEvent).data?.json() as ReminderPayload | undefined;
  event.waitUntil(
    worker.registration.showNotification(payload?.title || "CollegeOS reminder", {
      body: payload?.body || "You have a task reminder.",
      icon: "/icons/icon-192x192.png",
      badge: "/icons/icon-192x192.png",
      tag: payload?.taskId ? `task-${payload.taskId}` : "collegeos-reminder",
      data: { url: payload?.url || "/tasks" }
    })
  );
});

worker.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destination = new URL(String(event.notification.data?.url || "/tasks"), worker.registration.scope).href;
  event.waitUntil(
    worker.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      const existing = windows.find((client) => "focus" in client);
      if (existing) {
        await existing.focus();
        if ("navigate" in existing && existing.url !== destination) await existing.navigate(destination);
      } else {
        await worker.clients.openWindow(destination);
      }
    })
  );
});
