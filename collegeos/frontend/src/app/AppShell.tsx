import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import { AppLayout } from "@/layouts/AppLayout";
import { useSSE } from "@/hooks/useSSE";
import { useDataCache } from "@/store/data-cache";

export function AppShell() {
  // Connect to real-time SSE stream
  useSSE();

  // Pre-fetch shared data once on app boot so all pages have it instantly
  const fetchSemesters = useDataCache((s) => s.fetchSemesters);
  const fetchSubjects = useDataCache((s) => s.fetchSubjects);
  const fetchTasks = useDataCache((s) => s.fetchTasks);
  const fetchEvents = useDataCache((s) => s.fetchEvents);

  useEffect(() => {
    void fetchSemesters();
    void fetchSubjects();
    void fetchTasks();
    void fetchEvents();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}
