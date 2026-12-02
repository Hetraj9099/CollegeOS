import { create } from "zustand";
import { apiClient } from "@/services/api-client";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Semester {
  id: string;
  semester_number: number;
  academic_year: string;
  total_credits: number;
  sgpa: number | null;
  cgpa: number | null;
}

export interface Subject {
  id: string;
  semester_id: string;
  name: string;
  course_code: string;
  credits: number;
  color: string;
  course_type: "THEORY" | "THEORY_PRACTICAL";
}

export interface Task {
  id: string;
  list_id: string;
  subject_id: string | null;
  title: string;
  description: string | null;
  priority: "LOW" | "MEDIUM" | "HIGH";
  status: "TODO" | "IN_PROGRESS" | "DONE";
  due_date: string | null;
  reminder_minutes_before: number | null;
  completed: boolean;
  completed_at: string | null;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string | null;
  start_time: string;
  end_time: string;
  event_type: "EXAM" | "ASSIGNMENT" | "STUDY" | "PERSONAL" | "CLASS";
  related_task_id: string | null;
  is_task?: boolean;
  completed?: boolean;
}

// ─── Task fetch params ────────────────────────────────────────────────────────

export interface TaskFetchParams {
  list_id?: string;
  status?: string;
  q?: string;
  sortBy?: string;
}

// ─── Store ────────────────────────────────────────────────────────────────────

interface DataCacheState {
  // Data
  semesters: Semester[];
  subjects: Subject[];
  tasks: Task[];
  events: CalendarEvent[];

  // Loading flags
  semestersLoading: boolean;
  subjectsLoading: boolean;
  tasksLoading: boolean;
  eventsLoading: boolean;

  // Fetch actions (deduplicated — only one in-flight per resource at a time)
  fetchSemesters: () => Promise<void>;
  fetchSubjects: (semesterId?: string) => Promise<void>;
  fetchTasks: (params?: TaskFetchParams) => Promise<void>;
  fetchEvents: () => Promise<void>;

  // Optimistic task helpers
  updateTaskOptimistic: (id: string, patch: Partial<Task>) => void;
  addTaskOptimistic: (task: Task) => void;
  replaceTaskOptimistic: (tempId: string, realTask: Task) => void;
  removeTaskOptimistic: (id: string) => void;

  // Optimistic event helpers
  addEventOptimistic: (event: CalendarEvent) => void;
  removeEventOptimistic: (id: string) => void;
}

// Track in-flight requests to prevent duplicates
let semestersFetching = false;
let subjectsFetching = false;
let tasksFetching = false;
let eventsFetching = false;

export const useDataCache = create<DataCacheState>((set, get) => ({
  semesters: [],
  subjects: [],
  tasks: [],
  events: [],

  semestersLoading: false,
  subjectsLoading: false,
  tasksLoading: false,
  eventsLoading: false,

  fetchSemesters: async () => {
    if (semestersFetching) return;
    semestersFetching = true;
    set({ semestersLoading: true });
    try {
      const { data } = await apiClient.get<Semester[]>("/semesters");
      set({ semesters: data });
    } catch (err) {
      console.error("DataCache: fetchSemesters failed", err);
    } finally {
      set({ semestersLoading: false });
      semestersFetching = false;
    }
  },

  fetchSubjects: async (semesterId?: string) => {
    if (subjectsFetching) return;
    subjectsFetching = true;
    set({ subjectsLoading: true });
    try {
      const url = semesterId ? `/subjects?semesterId=${semesterId}` : "/subjects";
      const { data } = await apiClient.get<Subject[]>(url);
      set({ subjects: data });
    } catch (err) {
      console.error("DataCache: fetchSubjects failed", err);
    } finally {
      set({ subjectsLoading: false });
      subjectsFetching = false;
    }
  },

  fetchTasks: async (params?: TaskFetchParams) => {
    if (tasksFetching) return;
    tasksFetching = true;
    set({ tasksLoading: true });
    try {
      const { data } = await apiClient.get<Task[]>("/tasks", { params });
      set({ tasks: data });
    } catch (err) {
      console.error("DataCache: fetchTasks failed", err);
    } finally {
      set({ tasksLoading: false });
      tasksFetching = false;
    }
  },

  fetchEvents: async () => {
    if (eventsFetching) return;
    eventsFetching = true;
    set({ eventsLoading: true });
    try {
      const { data } = await apiClient.get<CalendarEvent[]>("/calendar");
      set({ events: data });
    } catch (err) {
      console.error("DataCache: fetchEvents failed", err);
    } finally {
      set({ eventsLoading: false });
      eventsFetching = false;
    }
  },

  // ─── Optimistic task helpers ──────────────────────────────────────────────

  updateTaskOptimistic: (id, patch) => {
    set((state) => ({
      tasks: state.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t))
    }));
  },

  addTaskOptimistic: (task) => {
    set((state) => ({ tasks: [task, ...state.tasks] }));
  },

  replaceTaskOptimistic: (tempId, realTask) => {
    set((state) => ({
      tasks: state.tasks.map((t) => (t.id === tempId ? realTask : t))
    }));
  },

  removeTaskOptimistic: (id) => {
    set((state) => ({ tasks: state.tasks.filter((t) => t.id !== id) }));
  },

  // ─── Optimistic event helpers ─────────────────────────────────────────────

  addEventOptimistic: (event) => {
    set((state) => ({ events: [...state.events, event] }));
  },

  removeEventOptimistic: (id) => {
    set((state) => ({ events: state.events.filter((e) => e.id !== id) }));
  }
}));
