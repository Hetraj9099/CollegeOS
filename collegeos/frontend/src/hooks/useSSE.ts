import { useEffect, useRef } from "react";
import { useDataCache } from "@/store/data-cache";
import { useAuthStore } from "@/store/auth-store";

const SSE_URL = `${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000/api"}/events`;

/**
 * Connects to the backend SSE stream and invalidates the shared data cache
 * whenever the server pushes a change event. Mount this ONCE at the app root.
 *
 * On receiving an event, the corresponding cache fetch is triggered so all
 * subscribed components re-render with fresh data — no page reload needed.
 */
export function useSSE() {
  const authenticated = useAuthStore((s) => s.authenticated);
  const { fetchSemesters, fetchTasks, fetchEvents } = useDataCache();
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    // Only connect when authenticated
    if (!authenticated) return;

    // Avoid duplicate connections (e.g. StrictMode double-mount)
    if (esRef.current) return;

    const es = new EventSource(SSE_URL, { withCredentials: true });
    esRef.current = es;

    es.onmessage = (event) => {
      try {
        const { type } = JSON.parse(event.data) as { type: string };

        switch (type) {
          case "semesters:changed":
            void fetchSemesters();
            break;
          case "tasks:changed":
            // Re-fetch with current filters — tasks page manages its own filter state
            // so we trigger a broad refresh here; TasksPage listens and re-applies filters
            void fetchTasks();
            break;
          case "calendar:changed":
            void fetchEvents();
            break;
          case "grades:changed":
            // GradesPage manages its own subjectSummary state with optimistic updates.
            // For semesters sidebar (SGPA/CGPA), semesters:changed fires alongside this.
            break;
          case "study:changed":
            // StudyTimerPage fetches its own streak on stop; nothing global to invalidate.
            break;
          default:
            break;
        }
      } catch {
        // Malformed event data — safe to ignore
      }
    };

    es.onerror = () => {
      // EventSource auto-reconnects on error — no manual handling needed.
      // Log for debugging during development.
      console.warn("SSE connection error — browser will retry automatically.");
    };

    return () => {
      es.close();
      esRef.current = null;
    };
  }, [authenticated, fetchSemesters, fetchTasks, fetchEvents]);
}
