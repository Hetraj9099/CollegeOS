import { useState, useEffect, useRef, useCallback } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import { apiClient } from "@/services/api-client";
import { useDataCache } from "@/store/data-cache";
import {
  Plus,
  X,
  Calendar as CalendarIcon,
  Trash2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Clock,
  AlignLeft,
  Check,
} from "lucide-react";

// ─── Types ─────────────────────────────────────────────────────────────────────

interface CalendarEvent {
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

type EventType = "EXAM" | "ASSIGNMENT" | "STUDY" | "PERSONAL" | "CLASS" | "TASK";

// ─── Colour palette ────────────────────────────────────────────────────────────

const EVENT_COLORS: Record<EventType, { bg: string; dot: string; label: string }> = {
  EXAM:       { bg: "#f43f5e", dot: "bg-rose-500",    label: "Exam"            },
  ASSIGNMENT: { bg: "#a855f7", dot: "bg-purple-500",  label: "Assignment"      },
  STUDY:      { bg: "#0ea5e9", dot: "bg-sky-500",     label: "Study Session"   },
  CLASS:      { bg: "#6366f1", dot: "bg-indigo-500",  label: "Class"           },
  PERSONAL:   { bg: "#71717a", dot: "bg-zinc-500",    label: "Personal"        },
  TASK:       { bg: "#f59e0b", dot: "bg-amber-500",   label: "Task (due date)" },
};

function getEventBgColor(type: string, isTask?: boolean, completed?: boolean) {
  if (isTask) return completed ? "#10b981" : "#f59e0b";
  return EVENT_COLORS[type as EventType]?.bg ?? "#71717a";
}

// ─── Mini Month Calendar ────────────────────────────────────────────────────────

const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

interface MiniCalProps {
  viewDate: Date;
  today: Date;
  onDateClick: (d: Date) => void;
}

function MiniMonthCalendar({ viewDate, today, onDateClick }: MiniCalProps) {
  const [miniDate, setMiniDate] = useState(new Date(viewDate.getFullYear(), viewDate.getMonth(), 1));

  useEffect(() => {
    setMiniDate(new Date(viewDate.getFullYear(), viewDate.getMonth(), 1));
  }, [viewDate]);

  const prevMonth = () => setMiniDate(d => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  const nextMonth = () => setMiniDate(d => new Date(d.getFullYear(), d.getMonth() + 1, 1));

  const year = miniDate.getFullYear();
  const month = miniDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  // pad to full weeks
  while (cells.length % 7 !== 0) cells.push(null);

  const isToday = (day: number) =>
    day === today.getDate() && month === today.getMonth() && year === today.getFullYear();

  const isViewMonth = month === viewDate.getMonth() && year === viewDate.getFullYear();

  return (
    <div className="mini-cal">
      <div className="mini-cal-header">
        <span className="mini-cal-title">{MONTHS[month]} {year}</span>
        <div className="mini-cal-nav">
          <button onClick={prevMonth} className="mini-cal-nav-btn"><ChevronLeft size={14} /></button>
          <button onClick={nextMonth} className="mini-cal-nav-btn"><ChevronRight size={14} /></button>
        </div>
      </div>
      <div className="mini-cal-grid">
        {DAYS.map(d => (
          <span key={d} className="mini-cal-dow">{d}</span>
        ))}
        {cells.map((day, i) =>
          day === null ? (
            <span key={`empty-${i}`} />
          ) : (
            <button
              key={`day-${day}`}
              onClick={() => onDateClick(new Date(year, month, day))}
              className={`mini-cal-day${isToday(day) ? " mini-cal-today" : ""}${
                isViewMonth && day === viewDate.getDate() ? " mini-cal-selected" : ""
              }`}
            >
              {day}
            </button>
          )
        )}
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export function CalendarPage() {
  const { events, eventsLoading, fetchEvents, addEventOptimistic, removeEventOptimistic } = useDataCache();

  const calendarRef = useRef<FullCalendar>(null);
  const today = new Date();

  // Current view date (synced with FullCalendar title navigation)
  const [viewDate, setViewDate] = useState(today);
  const [currentView, setCurrentView] = useState<"dayGridMonth" | "dayGridWeek">("dayGridMonth");

  // Visible event-type toggles
  const [visibleTypes, setVisibleTypes] = useState<Record<EventType, boolean>>({
    EXAM: true, ASSIGNMENT: true, STUDY: true, CLASS: true, PERSONAL: true, TASK: true,
  });

  // Modals
  const [isAddingEvent, setIsAddingEvent] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  // Form state (create + edit)
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [eventType, setEventType] = useState<"EXAM"|"ASSIGNMENT"|"STUDY"|"PERSONAL"|"CLASS">("PERSONAL");

  useEffect(() => { fetchEvents(); }, [fetchEvents]);

  // ─── FullCalendar navigation helpers ──────────────────────────────────────

  const goToDate = useCallback((d: Date) => {
    calendarRef.current?.getApi().gotoDate(d);
    setViewDate(d);
  }, []);

  const goToday = () => { calendarRef.current?.getApi().today(); setViewDate(new Date()); };
  const goPrev  = () => {
    calendarRef.current?.getApi().prev();
    const d = calendarRef.current?.getApi().getDate();
    if (d) setViewDate(d);
  };
  const goNext  = () => {
    calendarRef.current?.getApi().next();
    const d = calendarRef.current?.getApi().getDate();
    if (d) setViewDate(d);
  };

  const switchView = (v: "dayGridMonth" | "dayGridWeek") => {
    calendarRef.current?.getApi().changeView(v);
    setCurrentView(v);
  };

  // ─── Event filtering ───────────────────────────────────────────────────────

  const fcEvents = events
    .filter(e => {
      const key: EventType = e.is_task ? "TASK" : e.event_type;
      return visibleTypes[key];
    })
    .map(e => ({
      id: e.id,
      title: e.title,
      start: e.start_time,
      end: e.end_time,
      backgroundColor: getEventBgColor(e.event_type, e.is_task, e.completed),
      borderColor: "transparent",
      extendedProps: e,
    }));

  // ─── Upcoming events (next 5, from today) ────────────────────────────────

  const upcomingEvents = events
    .filter(e => new Date(e.start_time) >= today)
    .slice(0, 5);

  // ─── Create event ─────────────────────────────────────────────────────────

  function openCreateModal(defaultStart?: string) {
    resetForm();
    if (defaultStart) {
      const d = new Date(defaultStart);
      const pad = (n: number) => String(n).padStart(2, "0");
      const fmt = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T09:00`;
      setStartTime(fmt);
      const end = new Date(d);
      end.setHours(10);
      setEndTime(`${end.getFullYear()}-${pad(end.getMonth()+1)}-${pad(end.getDate())}T10:00`);
    }
    setIsAddingEvent(true);
  }

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !startTime || !endTime) return;

    const payload = {
      title: title.trim(),
      description: description.trim() || undefined,
      start_time: new Date(startTime).toISOString(),
      end_time: new Date(endTime).toISOString(),
      event_type: eventType,
    };

    setIsAddingEvent(false);
    resetForm();

    try {
      const { data } = await apiClient.post<CalendarEvent>("/calendar", payload);
      addEventOptimistic(data);
    } catch (err) {
      console.error("Error creating calendar event:", err);
      void fetchEvents();
    }
  }

  // ─── Delete event ─────────────────────────────────────────────────────────

  async function handleDeleteEvent(id: string) {
    if (!confirm("Are you sure you want to delete this event?")) return;
    removeEventOptimistic(id);
    setSelectedEvent(null);
    try {
      await apiClient.delete(`/calendar/${id}`);
    } catch (err) {
      console.error("Error deleting calendar event:", err);
      void fetchEvents();
    }
  }

  // ─── Edit event ───────────────────────────────────────────────────────────

  function openEditMode(ev: CalendarEvent) {
    setTitle(ev.title);
    setDescription(ev.description ?? "");
    const fmt = (iso: string) => iso.slice(0, 16);
    setStartTime(fmt(ev.start_time));
    setEndTime(fmt(ev.end_time));
    setEventType(ev.event_type);
    setIsEditing(true);
  }

  async function handleUpdateEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEvent || !title.trim() || !startTime || !endTime) return;

    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      start_time: new Date(startTime).toISOString(),
      end_time: new Date(endTime).toISOString(),
      event_type: eventType,
    };

    const prevEvent = selectedEvent;
    // Optimistic update
    const updated: CalendarEvent = {
      ...selectedEvent,
      title: payload.title,
      description: payload.description,
      start_time: payload.start_time,
      end_time: payload.end_time,
      event_type: payload.event_type,
    };
    setSelectedEvent(null);
    setIsEditing(false);
    resetForm();

    // Update in cache optimistically
    removeEventOptimistic(prevEvent.id);
    addEventOptimistic(updated);

    try {
      await apiClient.patch(`/calendar/${prevEvent.id}`, payload);
    } catch (err) {
      console.error("Error updating calendar event:", err);
      void fetchEvents();
    }
  }

  function resetForm() {
    setTitle(""); setDescription(""); setStartTime(""); setEndTime(""); setEventType("PERSONAL");
  }

  function toggleType(t: EventType) {
    setVisibleTypes(prev => ({ ...prev, [t]: !prev[t] }));
  }

  // ─── Month title ──────────────────────────────────────────────────────────

  const monthTitle = viewDate.toLocaleString("default", { month: "long", year: "numeric" });

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="cal-root">
      {/* ── Left Sidebar ─────────────────────────────────────────── */}
      <aside className="cal-sidebar">
        {/* Create button */}
        <button
          onClick={() => openCreateModal()}
          className="cal-create-btn"
        >
          <Plus size={18} strokeWidth={2.5} />
          <span>Create</span>
        </button>

        {/* Mini month navigator */}
        <MiniMonthCalendar
          viewDate={viewDate}
          today={today}
          onDateClick={goToDate}
        />

        {/* My Calendars legend */}
        <div className="cal-sidebar-section">
          <p className="cal-sidebar-heading">My Calendars</p>
          {(Object.keys(EVENT_COLORS) as EventType[]).map(type => (
            <label key={type} className="cal-legend-item">
              <span className="relative flex items-center">
                <input
                  type="checkbox"
                  checked={visibleTypes[type]}
                  onChange={() => toggleType(type)}
                  className="cal-legend-checkbox"
                  style={{ accentColor: EVENT_COLORS[type].bg }}
                />
                {visibleTypes[type] && (
                  <Check size={11} className="cal-legend-check-icon" />
                )}
              </span>
              <span className="cal-legend-dot" style={{ background: EVENT_COLORS[type].bg }} />
              <span className="cal-legend-label">{EVENT_COLORS[type].label}</span>
            </label>
          ))}
        </div>

        {/* Upcoming events */}
        {upcomingEvents.length > 0 && (
          <div className="cal-sidebar-section">
            <p className="cal-sidebar-heading">Upcoming</p>
            <div className="cal-upcoming-list">
              {upcomingEvents.map(ev => (
                <button
                  key={ev.id}
                  className="cal-upcoming-item"
                  onClick={() => setSelectedEvent(ev)}
                >
                  <span
                    className="cal-upcoming-dot"
                    style={{ background: getEventBgColor(ev.event_type, ev.is_task, ev.completed) }}
                  />
                  <div className="cal-upcoming-info">
                    <p className="cal-upcoming-title">{ev.title}</p>
                    <p className="cal-upcoming-time">
                      {new Date(ev.start_time).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>

      {/* ── Main Area ────────────────────────────────────────────── */}
      <main className="cal-main">
        {/* Top toolbar */}
        <div className="cal-toolbar">
          <div className="cal-toolbar-left">
            <button onClick={goToday} className="cal-today-btn">Today</button>
            <div className="cal-nav-btns">
              <button onClick={goPrev} className="cal-nav-btn"><ChevronLeft size={18} /></button>
              <button onClick={goNext} className="cal-nav-btn"><ChevronRight size={18} /></button>
            </div>
            <h2 className="cal-month-title">{monthTitle}</h2>
          </div>
          <div className="cal-toolbar-right">
            {eventsLoading && (
              <span className="cal-loading-dot" title="Syncing…" />
            )}
            <div className="cal-view-toggle">
              <button
                onClick={() => switchView("dayGridMonth")}
                className={`cal-view-btn${currentView === "dayGridMonth" ? " cal-view-btn-active" : ""}`}
              >
                Month
              </button>
              <button
                onClick={() => switchView("dayGridWeek")}
                className={`cal-view-btn${currentView === "dayGridWeek" ? " cal-view-btn-active" : ""}`}
              >
                Week
              </button>
            </div>
          </div>
        </div>

        {/* FullCalendar grid */}
        <div className="cal-grid-wrapper fc-dark-theme-wrapper">
          <FullCalendar
            ref={calendarRef}
            plugins={[dayGridPlugin, interactionPlugin]}
            initialView="dayGridMonth"
            headerToolbar={false}
            events={fcEvents}
            eventClick={(info) => setSelectedEvent(info.event.extendedProps as CalendarEvent)}
            dateClick={(info) => openCreateModal(info.dateStr)}
            height="100%"
            eventTimeFormat={{ hour: "2-digit", minute: "2-digit", meridiem: false, hour12: false }}
            datesSet={(info) => setViewDate(info.view.currentStart)}
          />
        </div>
      </main>

      {/* ── MODAL: CREATE EVENT ──────────────────────────────────── */}
      {isAddingEvent && (
        <div className="cal-modal-backdrop" onClick={() => setIsAddingEvent(false)}>
          <div className="cal-modal" onClick={e => e.stopPropagation()}>
            <div className="cal-modal-header">
              <h3 className="cal-modal-title">
                <CalendarIcon size={18} className="text-sky-400" />
                New Event
              </h3>
              <button onClick={() => setIsAddingEvent(false)} className="cal-modal-close">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateEvent} className="cal-form">
              <div className="cal-form-field">
                <label className="cal-form-label">Event Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="e.g. CS101 Mid-Sem Exam"
                  className="cal-form-input"
                  required
                  autoFocus
                />
              </div>

              <div className="cal-form-field">
                <label className="cal-form-label">Description</label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Details, location, syllabus…"
                  className="cal-form-input cal-form-textarea"
                />
              </div>

              <div className="cal-form-row">
                <div className="cal-form-field">
                  <label className="cal-form-label">Start</label>
                  <input type="datetime-local" value={startTime} onChange={e => setStartTime(e.target.value)} className="cal-form-input" required />
                </div>
                <div className="cal-form-field">
                  <label className="cal-form-label">End</label>
                  <input type="datetime-local" value={endTime} onChange={e => setEndTime(e.target.value)} className="cal-form-input" required />
                </div>
              </div>

              <div className="cal-form-field">
                <label className="cal-form-label">Type</label>
                <div className="cal-type-grid">
                  {(["PERSONAL","CLASS","STUDY","ASSIGNMENT","EXAM"] as const).map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setEventType(t)}
                      className={`cal-type-btn${eventType === t ? " cal-type-btn-active" : ""}`}
                      style={eventType === t ? { borderColor: EVENT_COLORS[t].bg, color: EVENT_COLORS[t].bg } : {}}
                    >
                      <span className="cal-type-dot" style={{ background: EVENT_COLORS[t].bg }} />
                      {EVENT_COLORS[t].label}
                    </button>
                  ))}
                </div>
              </div>

              <button type="submit" className="cal-submit-btn">
                <Plus size={16} /> Schedule Event
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: VIEW / EDIT EVENT ─────────────────────────────── */}
      {selectedEvent && !isEditing && (
        <div className="cal-modal-backdrop" onClick={() => setSelectedEvent(null)}>
          <div className="cal-modal" onClick={e => e.stopPropagation()}>
            <div className="cal-modal-header">
              <span
                className="cal-event-type-badge"
                style={{ background: `${getEventBgColor(selectedEvent.event_type, selectedEvent.is_task, selectedEvent.completed)}22`, color: getEventBgColor(selectedEvent.event_type, selectedEvent.is_task, selectedEvent.completed) }}
              >
                {selectedEvent.is_task ? "TASK" : selectedEvent.event_type}
              </span>
              <div className="flex items-center gap-2">
                {!selectedEvent.is_task && (
                  <button onClick={() => openEditMode(selectedEvent)} className="cal-modal-action-btn" title="Edit">
                    <Edit3 size={16} />
                  </button>
                )}
                <button onClick={() => setSelectedEvent(null)} className="cal-modal-close">
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="cal-event-detail-body">
              <h3 className="cal-event-detail-title">{selectedEvent.title}</h3>

              <div className="cal-event-detail-row">
                <Clock size={14} className="shrink-0 text-zinc-500" />
                <span>
                  {new Date(selectedEvent.start_time).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                  {" – "}
                  {new Date(selectedEvent.end_time).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                </span>
              </div>

              {selectedEvent.description && (
                <div className="cal-event-detail-row">
                  <AlignLeft size={14} className="shrink-0 text-zinc-500" />
                  <p className="whitespace-pre-wrap">{selectedEvent.description}</p>
                </div>
              )}

              {selectedEvent.is_task ? (
                <div className="cal-task-note">
                  <CheckSquare size={14} className="text-amber-400 shrink-0" />
                  <span>This is a task due date. Edit it from the Tasks page.</span>
                </div>
              ) : (
                <div className="cal-event-detail-actions">
                  <button
                    onClick={() => openEditMode(selectedEvent)}
                    className="cal-edit-btn"
                  >
                    <Edit3 size={14} /> Edit Event
                  </button>
                  <button
                    onClick={() => handleDeleteEvent(selectedEvent.id)}
                    className="cal-delete-btn"
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: INLINE EDIT ───────────────────────────────────── */}
      {selectedEvent && isEditing && (
        <div className="cal-modal-backdrop" onClick={() => { setIsEditing(false); setSelectedEvent(null); }}>
          <div className="cal-modal" onClick={e => e.stopPropagation()}>
            <div className="cal-modal-header">
              <h3 className="cal-modal-title">
                <Edit3 size={18} className="text-sky-400" />
                Edit Event
              </h3>
              <button onClick={() => { setIsEditing(false); setSelectedEvent(null); }} className="cal-modal-close">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleUpdateEvent} className="cal-form">
              <div className="cal-form-field">
                <label className="cal-form-label">Event Title</label>
                <input type="text" value={title} onChange={e => setTitle(e.target.value)} className="cal-form-input" required autoFocus />
              </div>

              <div className="cal-form-field">
                <label className="cal-form-label">Description</label>
                <textarea value={description} onChange={e => setDescription(e.target.value)} className="cal-form-input cal-form-textarea" />
              </div>

              <div className="cal-form-row">
                <div className="cal-form-field">
                  <label className="cal-form-label">Start</label>
                  <input type="datetime-local" value={startTime} onChange={e => setStartTime(e.target.value)} className="cal-form-input" required />
                </div>
                <div className="cal-form-field">
                  <label className="cal-form-label">End</label>
                  <input type="datetime-local" value={endTime} onChange={e => setEndTime(e.target.value)} className="cal-form-input" required />
                </div>
              </div>

              <div className="cal-form-field">
                <label className="cal-form-label">Type</label>
                <div className="cal-type-grid">
                  {(["PERSONAL","CLASS","STUDY","ASSIGNMENT","EXAM"] as const).map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setEventType(t)}
                      className={`cal-type-btn${eventType === t ? " cal-type-btn-active" : ""}`}
                      style={eventType === t ? { borderColor: EVENT_COLORS[t].bg, color: EVENT_COLORS[t].bg } : {}}
                    >
                      <span className="cal-type-dot" style={{ background: EVENT_COLORS[t].bg }} />
                      {EVENT_COLORS[t].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-3">
                <button type="button" onClick={() => { setIsEditing(false); }} className="cal-cancel-btn">
                  Cancel
                </button>
                <button type="submit" className="cal-submit-btn flex-1">
                  <Check size={16} /> Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
