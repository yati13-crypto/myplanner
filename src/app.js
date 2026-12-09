import { createClient } from "@supabase/supabase-js";
import { getEisenhowerQuadrant, getUrgencyFromDeadline } from "./domain/eisenhower";
import { normalizeTask } from "./domain/task";
import { getNextOccurrenceDate } from "./domain/recurrence";
import { defaultPreferences, normalizePreferences } from "./domain/preferences";
import { normalizeCategory, normalizeDailyPlanItem, normalizeFocusSession, normalizeNotification, normalizeRecurrence, normalizeSubtask, normalizeTag, normalizeTaskTag } from "./domain/workspace";
import { renderAnalyticsView, renderDashboard, renderEisenhowerMatrix, renderFocusMode, renderMyDay } from "./features/productivityViews";

const config = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || "",
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || "",
};
const isConfigured = Boolean(config.supabaseUrl && config.supabaseAnonKey);
const supabase = isConfigured ? createClient(config.supabaseUrl, config.supabaseAnonKey) : null;
const DEMO_KEY = "plan-demo-tasks-v1";
const DEMO_CATEGORIES_KEY = "plan-demo-categories-v1";
const DEMO_TAGS_KEY = "plan-demo-tags-v1";
const DEMO_SUBTASKS_KEY = "plan-demo-subtasks-v1";
const DEMO_TASK_TAGS_KEY = "plan-demo-task-tags-v1";
const DEMO_DAILY_PLAN_KEY = "plan-demo-daily-plan-v1";
const DEMO_RECURRENCES_KEY = "plan-demo-recurrences-v1";
const DEMO_FOCUS_SESSIONS_KEY = "plan-demo-focus-sessions-v1";
const DEMO_NOTIFICATIONS_KEY = "plan-demo-notifications-v1";
const DEMO_PREFERENCES_KEY = "plan-demo-preferences-v1";

const state = {
  user: null,
  tasks: [],
  categories: [],
  tags: [],
  subtasks: [],
  taskTags: [],
  dailyPlan: [],
  recurrences: [],
  focusSessions: [],
  notifications: [],
  preferences: normalizePreferences(defaultPreferences),
  view: "dashboard",
  matrixShowCompleted: false,
  calendarMode: "month",
  analyticsPeriod: "week",
  planModalOpen: false,
  planModalDate: localDateString(new Date()),
  focusTaskId: null,
  activeFocusSessionId: null,
  focusRemainingSeconds: 0,
  focusTimerHandle: null,
  focusCheckpointPending: false,
  focusFinalizing: false,
  notificationTimerHandle: null,
  taskListFilter: "all",
  taskStatusFilter: "all",
  taskPriorityFilter: "all",
  taskCategoryFilter: "all",
  taskSort: "date",
  searchQuery: "",
  selectedTaskIds: [],
  inboxDraft: "",
  period: "today",
  anchor: new Date(),
  calendarMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  selectedDate: localDateString(new Date()),
  authMode: "login",
  modalTask: null,
  error: "",
  notice: "",
  busy: false,
  calendarChannel: null,
  lastCompletedTaskId: null,
  deleteConfirmTaskId: null,
};

const app = document.querySelector("#app");
const iconPaths = {
  today: '<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M7.5 2.5v4M16.5 2.5v4M3 9h18M8 13h3m-3 3h7"/>',
  inbox: '<path d="M4 4h16l2 10v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5L4 4Z"/><path d="M2 14h5l2 3h6l2-3h5"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M7.5 2.5v4M16.5 2.5v4M3 9h18M7.5 13h.01M12 13h.01M16.5 13h.01M7.5 16.5h.01M12 16.5h.01"/>',
  moon: '<path d="M20.5 14.2A8 8 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/>',
  logout: '<path d="M10 17l5-5-5-5m5 5H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
  left: '<path d="m14.5 18-6-6 6-6"/>',
  right: '<path d="m9.5 18 6-6-6-6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  edit: '<path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16z"/>',
  trash: '<path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3"/>',
  close: '<path d="m18 6-12 12M6 6l12 12"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sparkle: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Zm7 12 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  flame: '<path d="M12 22a7 7 0 0 0 7-7c0-3-1.5-5-3.7-7-.2 2-1.2 3.1-2.3 4-0.1-4-1.6-6.7-4.5-9-.1 4.2-1.2 6.6-3.1 9A7 7 0 0 0 12 22Z"/><path d="M12 22a3.5 3.5 0 0 0 3.5-3.5c0-1.2-.6-2.2-1.7-3.3-.2 1-.7 1.6-1.3 2-.2-1.1-.6-1.8-1.4-2.5-.1 1.4-1.5 2.1-1.5 3.8A3.5 3.5 0 0 0 12 22Z"/>',
  archive: '<path d="M3 4h18v4H3zM5 8v12h14V8m-7 0v7m-3-3 3 3 3-3"/>',
  restore: '<path d="M3 12a9 9 0 1 0 2.64-6.36L3 8"/><path d="M3 3v5h5m4-1v5l3 2"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  dashboard: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/>',
  matrix: '<path d="M12 3v18M3 12h18"/><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  chart: '<path d="M4 20V10m5 10V4m5 16v-7m5 7V7"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 0 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 0 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V2a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 0 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
};

const taskStatusLabels = {
  inbox: "Входящие",
  todo: "К выполнению",
  in_progress: "В процессе",
  postponed: "Отложено",
  completed: "Выполнено",
  cancelled: "Отменено",
};

function icon(name, className = "") {
  return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || ""}</svg>`;
}

function renderPlanModal() {
  const today = localDateString(new Date());
  const candidates = state.tasks.filter((task) =>
    !task.archived_at && !["completed", "cancelled", "inbox"].includes(task.status));
  const planned = new Set(state.dailyPlan
    .filter((item) => item.plan_date === state.planModalDate)
    .map((item) => item.task_id));
  return `<div class="modal-backdrop" data-action="backdrop-close">
    <form class="modal" id="plan-day-form" aria-labelledby="plan-day-title">
      <div class="modal-head"><h2 class="modal-title" id="plan-day-title">Спланировать день</h2><button class="icon-button modal-close" type="button" data-action="close-plan-modal" aria-label="Закрыть">${icon("close")}</button></div>
      <label class="form-field"><span>Дата</span><input type="date" name="plan_date" value="${escapeHtml(state.planModalDate || today)}" required /></label>
      <div class="plan-task-options">${candidates.length ? candidates.map((task) =>
        `<label><input type="checkbox" name="task_ids" value="${escapeHtml(task.id)}" ${planned.has(task.id) ? "checked" : ""} /><span>${escapeHtml(task.title)}</span></label>`).join("") : '<p class="empty-copy">Нет активных задач для планирования.</p>'}</div>
      <div class="modal-actions"><span></span><div class="modal-actions-end"><button class="quiet-button" type="button" data-action="close-plan-modal">Отмена</button><button class="primary-button" type="submit">Сохранить план</button></div></div>
    </form>
  </div>`;
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fromDateString(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function shiftDate(date, days) {
  const shifted = new Date(date);
  shifted.setDate(shifted.getDate() + days);
  return shifted;
}

function shiftCalendarMonth(date, direction) {
  const firstOfTarget = new Date(date.getFullYear(), date.getMonth() + direction, 1);
  const lastDay = new Date(firstOfTarget.getFullYear(), firstOfTarget.getMonth() + 1, 0).getDate();
  firstOfTarget.setDate(Math.min(date.getDate(), lastDay));
  return firstOfTarget;
}

function startOfWeek(date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (start.getDay() - state.preferences.weekStartsOn + 7) % 7;
  start.setDate(start.getDate() - offset);
  return start;
}

function formatDate(date, options = { day: "numeric", month: "long" }) {
  return new Intl.DateTimeFormat("ru-RU", options).format(date);
}

function formatTime(value) {
  return value ? value.slice(0, 5) : "";
}

function sameDay(a, b) {
  return localDateString(a) === localDateString(b);
}

function compareTasks(a, b) {
  const dateOrder = (a.task_date || "9999-12-31").localeCompare(b.task_date || "9999-12-31");
  if (dateOrder !== 0) return dateOrder;
  if (!a.task_time && b.task_time) return 1;
  if (a.task_time && !b.task_time) return -1;
  const timeOrder = (a.task_time || "").localeCompare(b.task_time || "");
  if (timeOrder !== 0) return timeOrder;
  return Number(a.completed) - Number(b.completed);
}

function completionStreak() {
  const completedDays = new Set(
    state.tasks
      .filter((task) => task.completed && task.task_date && task.task_date <= localDateString(new Date()))
      .map((task) => task.task_date),
  );
  let date = new Date();
  if (!completedDays.has(localDateString(date))) date = shiftDate(date, -1);

  let streak = 0;
  while (completedDays.has(localDateString(date)) && streak < 366) {
    streak += 1;
    date = shiftDate(date, -1);
  }
  return streak;
}

function demoTasks() {
  const today = new Date();
  const tomorrow = shiftDate(today, 1);
  return [
    {
      id: "demo-1",
      title: "Спланировать неделю",
      task_date: localDateString(today),
      task_time: "09:30",
      priority: "normal",
      notes: "",
      completed: false,
    },
    {
      id: "demo-2",
      title: "Сделать перерыв и прогуляться",
      task_date: localDateString(today),
      task_time: "13:00",
      priority: "low",
      notes: "",
      completed: false,
    },
    {
      id: "demo-3",
      title: "Подготовить список дел",
      task_date: localDateString(tomorrow),
      task_time: "",
      priority: "high",
      notes: "",
      completed: false,
    },
  ].map(normalizeTask);
}

function loadDemoTasks() {
  try {
    const saved = localStorage.getItem(DEMO_KEY);
    if (saved) {
      const tasks = JSON.parse(saved);
      if (Array.isArray(tasks)) return tasks.map(normalizeTask);
    }
    const initial = demoTasks();
    localStorage.setItem(DEMO_KEY, JSON.stringify(initial));
    return initial;
  } catch (error) {
    console.error("Could not read local demo tasks:", error);
    state.error = "Не удалось загрузить локальные задачи из этого браузера.";
    return demoTasks();
  }
}

function loadDemoCollection(key, defaults, normalize) {
  const saved = localStorage.getItem(key);
  if (!saved) {
    localStorage.setItem(key, JSON.stringify(defaults));
    return defaults.map(normalize);
  }
  const parsed = JSON.parse(saved);
  if (!Array.isArray(parsed)) throw new Error(`Saved workspace data "${key}" is not a list.`);
  return parsed.map(normalize);
}

function saveDemoCollection(key, values, normalize) {
  const normalized = values.map(normalize);
  localStorage.setItem(key, JSON.stringify(normalized));
  return normalized;
}

function loadDemoWorkspace() {
  state.categories = loadDemoCollection(DEMO_CATEGORIES_KEY, [
    { id: "local-work", name: "Работа", color: "#8b93ff", position: 0 },
    { id: "local-study", name: "Учёба", color: "#6db8f5", position: 1 },
    { id: "local-personal", name: "Личные дела", color: "#83d6b2", position: 2 },
    { id: "local-projects", name: "Проекты", color: "#e9b56a", position: 3 },
    { id: "local-finance", name: "Финансы", color: "#ef8c9a", position: 4 },
    { id: "local-other", name: "Другое", color: "#9097a4", position: 5 },
  ], normalizeCategory);
  state.tags = loadDemoCollection(DEMO_TAGS_KEY, [], normalizeTag);
  state.subtasks = loadDemoCollection(DEMO_SUBTASKS_KEY, [], normalizeSubtask);
  state.taskTags = loadDemoCollection(DEMO_TASK_TAGS_KEY, [], normalizeTaskTag);
  state.dailyPlan = loadDemoCollection(DEMO_DAILY_PLAN_KEY, [], normalizeDailyPlanItem);
  state.recurrences = loadDemoCollection(DEMO_RECURRENCES_KEY, [], normalizeRecurrence);
  state.focusSessions = loadDemoCollection(DEMO_FOCUS_SESSIONS_KEY, [], normalizeFocusSession);
  state.notifications = loadDemoCollection(DEMO_NOTIFICATIONS_KEY, [], normalizeNotification);

  const storedPreferences = localStorage.getItem(DEMO_PREFERENCES_KEY);
  if (storedPreferences) {
    state.preferences = normalizePreferences(JSON.parse(storedPreferences));
  } else {
    const legacyTheme = localStorage.getItem("plan-theme");
    state.preferences = normalizePreferences({ theme: legacyTheme === "light" ? "light" : legacyTheme === "dark" ? "dark" : "system" });
    localStorage.setItem(DEMO_PREFERENCES_KEY, JSON.stringify(state.preferences));
  }
}

function saveDemoTasks(tasks) {
  try {
    const normalized = tasks.map(normalizeTask);
    localStorage.setItem(DEMO_KEY, JSON.stringify(normalized));
    state.tasks = normalized.sort(compareTasks);
  } catch (error) {
    console.error("Could not save local demo tasks:", error);
    throw new Error("Браузер не смог сохранить изменения локально.");
  }
}

function getTaskRange() {
  if (state.period === "today") {
    const day = localDateString(state.anchor);
    return { start: day, end: day };
  }
  if (state.period === "week") {
    const start = startOfWeek(state.anchor);
    return { start: localDateString(start), end: localDateString(shiftDate(start, 6)) };
  }
  const start = new Date(state.anchor.getFullYear(), state.anchor.getMonth(), 1);
  const end = new Date(state.anchor.getFullYear(), state.anchor.getMonth() + 1, 0);
  return { start: localDateString(start), end: localDateString(end) };
}

function visibleTasks() {
  const { start, end } = getTaskRange();
  const tasks = state.tasks.filter((task) =>
    !task.archived_at && task.task_date && task.status !== "inbox" &&
    task.task_date >= start && task.task_date <= end);
  if (state.period !== "today" || sameDay(state.anchor, new Date())) return tasks;

  const overdue = state.tasks.filter((task) =>
    !task.archived_at && task.task_date && task.status !== "inbox" &&
    task.task_date < start && !task.completed);
  return [...overdue, ...tasks].sort(compareTasks);
}

function rangeTitle() {
  if (state.period === "today") {
    return sameDay(state.anchor, new Date()) ? "Сегодня" : formatDate(state.anchor, { weekday: "long", day: "numeric", month: "long" });
  }
  if (state.period === "week") {
    const start = startOfWeek(state.anchor);
    const end = shiftDate(start, 6);
    if (start.getMonth() === end.getMonth()) {
      return `${start.getDate()} — ${formatDate(end, { day: "numeric", month: "long" })}`;
    }
    return `${formatDate(start)} — ${formatDate(end)}`;
  }
  return formatDate(state.anchor, { month: "long", year: "numeric" });
}

function rangeDescription(tasks) {
  const active = tasks.filter((task) => task.status !== "cancelled");
  const remaining = active.filter((task) => !task.completed).length;
  if (!active.length && tasks.length) return "Нет активных задач в этом периоде";
  if (!remaining) return active.length ? "Все задачи этого периода выполнены" : "Добавьте первую задачу";
  return `${remaining} ${plural(remaining, "задача", "задачи", "задач")} осталось`;
}

function plural(number, one, few, many) {
  const mod10 = number % 10;
  const mod100 = number % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function navButton(view, label, iconName) {
  const active = state.view === view ? " active" : "";
  return `<button class="side-link${active}" type="button" data-action="navigate" data-view="${view}">${icon(iconName, "nav-icon")}<span>${label}</span></button>`;
}

function themeButton() {
  const theme = document.body.dataset.theme || "dark";
  const nextTheme = theme === "dark" ? "light" : "dark";
  const label = theme === "dark" ? "Светлая тема" : "Тёмная тема";
  return `<button class="theme-button" type="button" data-action="toggle-theme" aria-label="${label}">${icon(theme === "dark" ? "sun" : "moon", "nav-icon")}<span class="theme-label">${label}</span></button>`;
}

function renderShell(content) {
  const unreadCount = state.notifications.filter((item) => !item.read_at).length;
  const accountAction = supabase && state.user
    ? `<button class="icon-button" type="button" data-action="logout" aria-label="Выйти" title="Выйти">${icon("logout")}</button>`
    : `<button class="icon-button" type="button" data-action="toggle-theme" aria-label="Сменить тему" title="Сменить тему">${icon(document.body.dataset.theme === "dark" ? "sun" : "moon")}</button>`;

  const demoBanner = !isConfigured
    ? '<div class="demo-banner">Предпросмотр: задачи сохраняются только в этом браузере. Для синхронизации добавьте настройки Supabase.</div>'
    : "";
  const errorBanner = state.error ? `<div class="error-banner" role="alert">${escapeHtml(state.error)}</div>` : "";
  const userLabel = state.user ? escapeHtml(state.user.email || "Аккаунт") : "Локальный предпросмотр";

  return `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand"><span class="brand-mark">п.</span><span>план.</span></div>
        <p class="nav-label">Рабочее пространство</p>
        <nav class="side-nav" aria-label="Основная навигация">
          ${navButton("dashboard", "Обзор", "dashboard")}
          ${navButton("my-day", "Мой день", "today")}
          ${navButton("matrix", "Матрица", "matrix")}
          ${navButton("focus", "Фокус", "clock")}
          ${navButton("analytics", "Аналитика", "chart")}
          ${navButton("notifications", `Уведомления${unreadCount ? ` · ${unreadCount}` : ""}`, "bell")}
          ${navButton("all", "Все задачи", "search")}
          ${navButton("inbox", "Входящие", "inbox")}
          ${navButton("calendar", "Календарь", "calendar")}
          ${navButton("archive", "Архив", "archive")}
          ${navButton("settings", "Настройки", "settings")}
        </nav>
        <div class="nav-divider"></div>
        <div class="sidebar-bottom">
          <div class="sidebar-hint"><strong>${userLabel}</strong>${state.user ? "Ваши задачи синхронизируются между устройствами." : "Личный план на каждый день."}</div>
          ${themeButton()}
        </div>
      </aside>
      <main class="main">
        <header class="topbar">
          <div>
            <p class="eyebrow">${escapeHtml(formatDate(new Date(), { weekday: "long", day: "numeric", month: "long" }))}</p>
            <h1>${({
              dashboard: "Обзор",
              "my-day": "Мой день",
              matrix: "Матрица Эйзенхауэра",
              focus: "Режим фокуса",
              analytics: "Аналитика",
              notifications: "Уведомления",
              tasks: "Мой план",
              all: "Все задачи",
              inbox: "Входящие",
              calendar: "Календарь",
              archive: "Архив",
              settings: "Настройки",
            })[state.view] || "Мой план"}</h1>
          </div>
          <div class="top-actions">
            ${accountAction}
            <button class="primary-button" type="button" data-action="new-task">${icon("plus")}Новая задача</button>
          </div>
        </header>
        ${demoBanner}
        ${errorBanner}
        ${content}
      </main>
      <nav class="mobile-nav" aria-label="Основная навигация">
        ${navButton("dashboard", "Обзор", "dashboard")}
        ${navButton("all", "Все", "search")}
        ${navButton("calendar", "Даты", "calendar")}
        ${navButton("focus", "Фокус", "clock")}
        ${navButton("settings", "Настройки", "settings")}
      </nav>
      <button class="mobile-add" type="button" data-action="new-task" aria-label="Добавить задачу">${icon("plus")}</button>
      ${state.deleteConfirmTaskId ? renderDeleteModal() : state.modalTask !== null ? renderTaskModal() : ""}
      ${state.planModalOpen ? renderPlanModal() : ""}
      ${state.notice ? `<div class="notice" role="status">${escapeHtml(state.notice)}</div>` : ""}
    </div>`;
}

function renderTasksView() {
  const tasks = visibleTasks();
  const activeTasks = tasks.filter((task) => task.status !== "cancelled");
  const completed = activeTasks.filter((task) => task.completed).length;
  const remaining = activeTasks.length - completed;
  const percent = activeTasks.length ? Math.round((completed / activeTasks.length) * 100) : 0;
  const streak = completionStreak();
  const groups = new Map();
  for (const task of tasks) {
    if (!groups.has(task.task_date)) groups.set(task.task_date, []);
    groups.get(task.task_date).push(task);
  }

  const groupMarkup = [...groups.entries()].map(([date, groupTasks]) => {
    const dateObj = fromDateString(date);
    let heading = formatDate(dateObj, { weekday: "long" });
    if (date < localDateString(state.anchor)) heading = "Просрочено";
    else if (sameDay(dateObj, new Date())) heading = "Сегодня";
    const dateLabel = formatDate(dateObj, { day: "numeric", month: "short" });
    return `<section class="day-group">
      <h2 class="day-group-heading"><span>${escapeHtml(heading)}</span><span class="day-date">${escapeHtml(dateLabel)} · ${groupTasks.length}</span></h2>
      <div class="task-list">${groupTasks.map(renderTaskCard).join("")}</div>
    </section>`;
  }).join("");

  const body = tasks.length
    ? groupMarkup
    : `<div class="empty-state">
        <div class="empty-icon">${icon("sparkle")}</div>
        <p class="empty-title">Здесь пока спокойно</p>
        <p class="empty-copy">Добавьте задачу — и она появится в этом периоде.</p>
        <button class="quiet-button" type="button" data-action="new-task">${icon("plus")}Добавить задачу</button>
      </div>`;

  const summaryLabel = state.period === "today" ? "Ваш план на день" : state.period === "week" ? "Ваш план на неделю" : "Ваш план на месяц";
  return `
    <div class="view-tabs" role="tablist" aria-label="Период задач">
      ${periodTab("today", "Сегодня")}
      ${periodTab("week", "Неделя")}
      ${periodTab("month", "Месяц")}
    </div>
    <div class="period-heading">
      <div>
        <h2 class="period-title">${escapeHtml(rangeTitle())}</h2>
        <span class="period-meta">${remaining} ${plural(remaining, "задача", "задачи", "задач")} осталось</span>
      </div>
      <div class="period-controls">
        ${state.period === "today" ? "" : `<button class="range-button" type="button" data-action="move-period" data-dir="-1" aria-label="Предыдущий период">${icon("left")}</button>`}
        <span class="range-label">${state.period === "today" ? "Выбранный день" : state.period === "week" ? "Неделя" : "Выбранный месяц"}</span>
        ${state.period === "today" ? "" : `<button class="range-button" type="button" data-action="move-period" data-dir="1" aria-label="Следующий период">${icon("right")}</button>`}
      </div>
    </div>
    <section class="summary-card" aria-label="${summaryLabel}">
      <div class="summary-copy">
        <p class="summary-label">${summaryLabel}</p>
        <div class="summary-count">${completed} из ${activeTasks.length} выполнено</div>
        <div class="summary-sub">${escapeHtml(rangeDescription(tasks))}</div>
      </div>
      <div class="progress-wrap">
        <div class="progress-ring" style="--progress:${percent}%"><span class="progress-value">${percent}%</span></div>
        <span class="progress-text">
          <span class="streak-label">${icon(streak ? "flame" : "sparkle")}${streak ? `${streak} ${plural(streak, "день", "дня", "дней")} подряд` : "Начни свой ритм"}</span>
          <span class="progress-hint">${streak ? "ты на хорошем ходу" : "каждый шаг считается"}</span>
        </span>
      </div>
    </section>
    <div class="tasks-content">${body}</div>`;
}

function renderAllTasksView() {
  const tasks = state.tasks
    .filter((task) => !task.archived_at)
    .filter((task) => state.taskListFilter !== "favorites" || task.is_favorite)
    .filter((task) => state.taskStatusFilter === "all" || task.status === state.taskStatusFilter)
    .filter((task) => state.taskPriorityFilter === "all" || task.priority === state.taskPriorityFilter)
    .filter((task) => state.taskCategoryFilter === "all" || task.category_id === state.taskCategoryFilter)
    .filter((task) => {
      const query = state.searchQuery.trim().toLocaleLowerCase("ru");
      if (!query) return true;
      const linkedTagIds = state.taskTags.filter((link) => link.task_id === task.id).map((link) => link.tag_id);
      const tagText = state.tags.filter((tag) => linkedTagIds.includes(tag.id)).map((tag) => tag.name).join(" ");
      return `${task.title} ${task.description} ${task.notes} ${tagText}`.toLocaleLowerCase("ru").includes(query);
    })
    .sort((a, b) => {
      if (state.taskSort === "priority") {
        const order = { critical: 0, high: 1, normal: 2, low: 3 };
        return order[a.priority] - order[b.priority] || compareTasks(a, b);
      }
      if (state.taskSort === "created") return (b.created_at || "").localeCompare(a.created_at || "") || compareTasks(a, b);
      return compareTasks(a, b);
    });
  const archivedCount = state.tasks.filter((task) => task.archived_at).length;
  const filterTabs = [
    ["all", "Все"],
    ["favorites", "Избранное"],
  ].map(([filter, label]) => `<button class="view-tab${state.taskListFilter === filter ? " active" : ""}" type="button" role="tab" aria-selected="${state.taskListFilter === filter}" data-action="task-list-filter" data-filter="${filter}">${label}</button>`).join("");
  const statusOptions = [
    `<option value="all" ${state.taskStatusFilter === "all" ? "selected" : ""}>Любой статус</option>`,
    ...Object.entries(taskStatusLabels).map(([status, label]) =>
      `<option value="${status}" ${state.taskStatusFilter === status ? "selected" : ""}>${label}</option>`),
  ].join("");
  const priorityOptions = [
    ["all", "Любой приоритет"], ["critical", "Критический"], ["high", "Высокий"], ["normal", "Обычный"], ["low", "Низкий"],
  ].map(([value, label]) => `<option value="${value}" ${state.taskPriorityFilter === value ? "selected" : ""}>${label}</option>`).join("");
  const categoryOptions = [
    `<option value="all" ${state.taskCategoryFilter === "all" ? "selected" : ""}>Любая категория</option>`,
    ...state.categories.map((category) => `<option value="${escapeHtml(category.id)}" ${state.taskCategoryFilter === category.id ? "selected" : ""}>${escapeHtml(category.name)}</option>`),
  ].join("");
  const body = tasks.length
    ? `<div class="task-list bulk-task-list">${tasks.map((task) => `<div class="bulk-task-row"><label class="bulk-task-select" aria-label="Выбрать ${escapeHtml(task.title)}"><input type="checkbox" data-select-task="${escapeHtml(task.id)}" ${state.selectedTaskIds.includes(task.id) ? "checked" : ""} /></label>${renderTaskCard(task)}</div>`).join("")}</div>`
    : `<div class="empty-state">
        <div class="empty-icon">${icon(state.taskListFilter === "favorites" ? "star" : "search")}</div>
        <p class="empty-title">${state.taskListFilter === "favorites" ? "Пока нет избранных задач" : "Задачи не найдены"}</p>
        <p class="empty-copy">${state.taskListFilter === "favorites" ? "Отметьте важные задачи звёздочкой в карточке задачи." : "Измените фильтр или добавьте новую задачу."}</p>
      </div>`;

  return `<div class="task-list-toolbar">
      <div class="view-tabs task-list-tabs" role="tablist" aria-label="Фильтр задач">${filterTabs}</div>
      <label class="task-status-filter" for="task-status-filter">
        <span>Статус</span>
        <select id="task-status-filter">${statusOptions}</select>
      </label>
      <label class="task-status-filter"><span>Приоритет</span><select id="task-priority-filter">${priorityOptions}</select></label>
      <label class="task-status-filter"><span>Категория</span><select id="task-category-filter">${categoryOptions}</select></label>
      <label class="task-status-filter"><span>Сортировка</span><select id="task-sort">${[
        ["date", "По дате"], ["priority", "По приоритету"], ["created", "Сначала новые"],
      ].map(([value, label]) => `<option value="${value}" ${state.taskSort === value ? "selected" : ""}>${label}</option>`).join("")}</select></label>
      <button class="quiet-button archive-link" type="button" data-action="navigate" data-view="archive">${icon("archive")}Архив <span>${archivedCount}</span></button>
    </div>
    <label class="task-search"><span class="sr-only">Поиск задач</span><input id="task-search" type="search" value="${escapeHtml(state.searchQuery)}" placeholder="Поиск по названию, описанию и тегам…" />${icon("search")}</label>
    <p class="period-meta task-list-count">${tasks.length} ${plural(tasks.length, "задача", "задачи", "задач")}</p>
    ${state.selectedTaskIds.length ? `<div class="bulk-toolbar"><span>Выбрано: ${state.selectedTaskIds.length}</span><select id="bulk-status"><option value="">Не менять статус</option>${Object.entries(taskStatusLabels).map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}</select><select id="bulk-priority"><option value="">Не менять приоритет</option>${[
      ["critical", "Критический"], ["high", "Высокий"], ["normal", "Обычный"], ["low", "Низкий"],
    ].map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}</select><button class="quiet-button" type="button" data-action="bulk-apply">Применить</button><button class="quiet-button" type="button" data-action="bulk-archive">В архив</button><button class="text-button" type="button" data-action="bulk-clear">Снять выбор</button></div>` : ""}
    <div class="tasks-content">${body}</div>`;
}

function renderArchiveView() {
  const tasks = state.tasks
    .filter((task) => Boolean(task.archived_at))
    .sort((a, b) => (b.archived_at || "").localeCompare(a.archived_at || "") || compareTasks(a, b));
  const body = tasks.length
    ? `<div class="task-list">${tasks.map(renderTaskCard).join("")}</div>`
    : `<div class="empty-state">
        <div class="empty-icon">${icon("archive")}</div>
        <p class="empty-title">Архив пуст</p>
        <p class="empty-copy">Архивируйте завершённые или отложенные задачи, чтобы они не мешали плану.</p>
      </div>`;

  return `<p class="period-meta archive-count">${tasks.length} ${plural(tasks.length, "задача", "задачи", "задач")} в архиве</p>
    <div class="tasks-content">${body}</div>`;
}

function renderInboxView() {
  const tasks = state.tasks
    .filter((task) => !task.archived_at && (task.status === "inbox" || !task.task_date))
    .sort(compareTasks);
  const inboxCount = tasks.filter((task) => task.status === "inbox").length;
  const body = tasks.length
    ? `<div class="task-list">${tasks.map(renderTaskCard).join("")}</div>`
    : `<div class="empty-state">
        <div class="empty-icon">${icon("inbox")}</div>
        <p class="empty-title">Входящие пусты</p>
        <p class="empty-copy">Сохраняйте сюда идеи и задачи, которые разберёте позже.</p>
      </div>`;

  return `<section class="inbox-intro">
      <p class="period-meta">${inboxCount} ${plural(inboxCount, "задача", "задачи", "задач")} ждёт разбора</p>
      <form class="inbox-quick-add" id="inbox-form">
        <input name="title" type="text" maxlength="240" required value="${escapeHtml(state.inboxDraft)}" placeholder="Быстро записать задачу…" aria-label="Новая задача во входящих" ${state.busy ? "disabled" : ""} />
        <button class="primary-button" type="submit" ${state.busy ? "disabled" : ""}>${icon("plus")}Добавить</button>
      </form>
      <p class="inbox-hint">Уточните статус и дату, когда будете готовы спланировать задачу.</p>
    </section>
    <div class="tasks-content">${body}</div>`;
}

function periodTab(period, label) {
  const active = state.period === period ? " active" : "";
  return `<button class="view-tab${active}" type="button" role="tab" aria-selected="${state.period === period}" data-action="period" data-period="${period}">${label}</button>`;
}

function renderTaskCard(task) {
  const completedClass = task.completed ? " completed" : "";
  const archivedClass = task.archived_at ? " archived" : "";
  const animationClass = state.lastCompletedTaskId === task.id ? " just-completed" : "";
  const checkClass = task.completed ? " done" : "";
  const priorityLabels = { critical: "Критический приоритет", high: "Высокий приоритет", normal: "Обычный приоритет", low: "Низкий приоритет" };
  const taskTagIds = new Set(state.taskTags.filter((link) => link.task_id === task.id).map((link) => link.tag_id));
  const taskTagNames = state.tags.filter((tag) => taskTagIds.has(tag.id)).map((tag) => `#${tag.name}`);
  const subtaskCount = state.subtasks.filter((subtask) => subtask.task_id === task.id);
  const nearDeadline = task.deadline_date && task.deadline_date >= localDateString(new Date()) &&
    getUrgencyFromDeadline(task.deadline_date, localDateString(new Date()), state.preferences.urgencyThresholdDays);
  const subtaskPreview = subtaskCount.length ? `<div class="task-subtasks">${subtaskCount.slice(0, 3).map((subtask) =>
    `<button class="subtask-toggle${subtask.completed ? " completed" : ""}" type="button" data-action="toggle-subtask" data-id="${escapeHtml(subtask.id)}" aria-pressed="${subtask.completed}"><span class="subtask-check">${subtask.completed ? icon("check") : ""}</span><span>${escapeHtml(subtask.title)}</span></button>`).join("")}${subtaskCount.length > 3 ? `<span class="subtask-more">+${subtaskCount.length - 3}</span>` : ""}</div>` : "";
  const details = [
    task.task_time ? `<span class="task-time">${icon("clock")}${escapeHtml(formatTime(task.task_time))}</span>` : "",
    `<span class="priority-dot ${escapeHtml(task.priority)}" title="${priorityLabels[task.priority]}"></span>`,
    `<span class="task-status">${taskStatusLabels[task.status]}</span>`,
    task.deadline_date ? `<span class="task-deadline">Дедлайн ${escapeHtml(formatDate(fromDateString(task.deadline_date), { day: "numeric", month: "short" }))}</span>` : "",
    task.archived_at ? `<span class="task-status">В архиве ${escapeHtml(formatDate(new Date(task.archived_at), { day: "numeric", month: "short" }))}</span>` : "",
    task.is_important ? '<span class="task-flag">Важная</span>' : "",
    task.is_urgent ? '<span class="task-flag urgent">Срочная</span>' : "",
    nearDeadline && !task.is_urgent ? '<span class="task-flag urgent">Скоро срок</span>' : "",
    task.is_favorite ? `<span class="task-favorite">${icon("star")}Избранное</span>` : "",
    task.category_id ? `<span>${escapeHtml(state.categories.find((category) => category.id === task.category_id)?.name || "Категория")}</span>` : "",
    task.estimated_minutes ? `<span>${task.estimated_minutes} мин</span>` : "",
    task.recurrence_id ? `<span>Повторяется</span>` : "",
    ...taskTagNames.map((name) => `<span>${escapeHtml(name)}</span>`),
    subtaskCount.length ? `<span>${subtaskCount.filter((item) => item.completed).length}/${subtaskCount.length} подзадач</span>` : "",
    task.notes ? `<span title="${escapeHtml(task.notes)}">Есть заметка</span>` : "",
  ].filter(Boolean).join("");
  return `<article class="task-card${completedClass}${archivedClass}${animationClass}">
    <button class="task-check${checkClass}" type="button" data-action="toggle-task" data-id="${escapeHtml(task.id)}" aria-label="${task.completed ? "Вернуть задачу в план" : "Отметить выполненной"}" aria-pressed="${Boolean(task.completed)}">${task.completed ? icon("check") : ""}</button>
    <div class="task-content">
      <p class="task-title" title="${escapeHtml(task.title)}">${escapeHtml(task.title)}</p>
      <div class="task-details">${details}</div>
      ${subtaskPreview}
    </div>
    <div class="task-actions">
      <button class="task-action" type="button" data-action="edit-task" data-id="${escapeHtml(task.id)}" aria-label="Изменить задачу">${icon("edit")}</button>
      <button class="task-action" type="button" data-action="duplicate-task" data-id="${escapeHtml(task.id)}" aria-label="Дублировать задачу">${icon("copy")}</button>
      <button class="task-action favorite${task.is_favorite ? " active" : ""}" type="button" data-action="toggle-favorite" data-id="${escapeHtml(task.id)}" aria-label="${task.is_favorite ? "Убрать из избранного" : "Добавить в избранное"}" aria-pressed="${task.is_favorite}" title="${task.is_favorite ? "Убрать из избранного" : "Добавить в избранное"}" ${state.busy ? "disabled" : ""}>${icon("star")}</button>
      <button class="task-action archive" type="button" data-action="toggle-archive" data-id="${escapeHtml(task.id)}" aria-label="${task.archived_at ? "Восстановить задачу" : "Переместить в архив"}" title="${task.archived_at ? "Восстановить задачу" : "Переместить в архив"}" ${state.busy ? "disabled" : ""}>${icon(task.archived_at ? "restore" : "archive")}</button>
      <button class="task-action delete" type="button" data-action="delete-task" data-id="${escapeHtml(task.id)}" aria-label="Удалить задачу">${icon("trash")}</button>
    </div>
  </article>`;
}

function renderCalendar() {
  const year = state.calendarMonth.getFullYear();
  const month = state.calendarMonth.getMonth();
  const first = new Date(year, month, 1);
  const offset = (first.getDay() - state.preferences.weekStartsOn + 7) % 7;
  const gridStart = shiftDate(first, -offset);
  const selected = fromDateString(state.selectedDate);
  const monthName = formatDate(first, { month: "long", year: "numeric" });
  const weekdayNames = ["ВС", "ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ"];
  const orderedWeekdays = Array.from({ length: 7 }, (_, index) => weekdayNames[(state.preferences.weekStartsOn + index) % 7]);
  const weekdays = orderedWeekdays
    .map((day) => `<div class="weekday">${day}</div>`)
    .join("");

  const days = Array.from({ length: 42 }, (_, index) => {
    const date = shiftDate(gridStart, index);
    const dateKey = localDateString(date);
    const dateTasks = state.tasks.filter((task) => !task.archived_at && task.task_date === dateKey && task.status !== "inbox");
    const outside = date.getMonth() !== month ? " outside" : "";
    const isToday = sameDay(date, new Date()) ? " today" : "";
    const isSelected = dateKey === state.selectedDate ? " selected" : "";
    const dots = dateTasks.slice(0, 3).map((task) => {
      const dotClass = task.completed ? "done" : ["high", "critical"].includes(task.priority) ? "high" : "";
      return `<span class="calendar-dot ${dotClass}"></span>`;
    }).join("");
    const more = dateTasks.length > 3 ? `<span class="calendar-more">+${dateTasks.length - 3}</span>` : "";
    return `<button class="calendar-day${outside}${isToday}${isSelected}" type="button" data-action="select-calendar-date" data-date="${dateKey}" data-drop-date="${dateKey}" aria-label="${escapeHtml(formatDate(date, { day: "numeric", month: "long", year: "numeric" }))}, задач: ${dateTasks.length}">
      <span class="calendar-number">${date.getDate()}</span>
      <span class="calendar-dots">${dots}${more}</span>
    </button>`;
  }).join("");

  const agendaTasks = state.tasks
    .filter((task) => !task.archived_at && task.task_date === state.selectedDate && task.status !== "inbox")
    .sort(compareTasks);
  const agendaTitle = formatDate(selected, { weekday: "long", day: "numeric", month: "long" });
  const agendaBody = agendaTasks.length
    ? `<div class="agenda-list">${agendaTasks.map(renderAgendaTask).join("")}</div>`
    : `<div class="empty-state" style="padding:25px 8px;border:0"><p class="empty-title">Нет задач на этот день</p><p class="empty-copy">Можно оставить его свободным.</p></div>`;

  const calendarTitle = state.calendarMode === "day"
    ? formatDate(selected, { weekday: "long", day: "numeric", month: "long" })
    : state.calendarMode === "week"
      ? `${formatDate(startOfWeek(selected), { day: "numeric", month: "short" })} — ${formatDate(shiftDate(startOfWeek(selected), 6), { day: "numeric", month: "short", year: "numeric" })}`
      : monthName;
  const calendarBody = state.calendarMode === "day"
    ? renderCalendarDay(selected)
    : state.calendarMode === "week"
      ? renderCalendarWeek(selected)
      : `<div class="calendar-layout">
        <section class="calendar-card" aria-label="Календарь ${escapeHtml(monthName)}">
          <div class="weekdays">${weekdays}</div>
          <div class="calendar-grid">${days}</div>
        </section>
        <aside class="agenda-card">
          <div class="agenda-head">
            <div><h3 class="agenda-date">${escapeHtml(agendaTitle)}</h3><span class="agenda-count">${agendaTasks.length} ${plural(agendaTasks.length, "задача", "задачи", "задач")}</span></div>
            <button class="icon-button" type="button" data-action="new-task" aria-label="Добавить задачу на выбранный день">${icon("plus")}</button>
          </div>
          ${agendaBody}
        </aside>
      </div>`;

  return `<div class="calendar-toolbar">
      <div>
        <p class="eyebrow">Обзор по датам</p>
        <h2 class="calendar-title">${escapeHtml(calendarTitle)}</h2>
      </div>
      <div class="calendar-toolbar-actions">
        <div class="view-tabs calendar-modes" role="tablist" aria-label="Режим календаря">
          ${["day", "week", "month"].map((mode) => `<button class="view-tab${state.calendarMode === mode ? " active" : ""}" type="button" role="tab" aria-selected="${state.calendarMode === mode}" data-action="calendar-mode" data-mode="${mode}">${({ day: "День", week: "Неделя", month: "Месяц" })[mode]}</button>`).join("")}
        </div>
        <div class="period-controls">
        <button class="quiet-button" type="button" data-action="calendar-today">Сегодня</button>
        <button class="range-button" type="button" data-action="move-calendar" data-dir="-1" aria-label="Предыдущий период">${icon("left")}</button>
        <button class="range-button" type="button" data-action="move-calendar" data-dir="1" aria-label="Следующий период">${icon("right")}</button>
        </div>
      </div>
    </div>
    ${calendarBody}`;
}

function tasksForDate(date) {
  return state.tasks.filter((task) =>
    !task.archived_at && task.task_date === localDateString(date) && task.status !== "inbox").sort(compareTasks);
}

function renderCalendarDay(date) {
  const tasks = tasksForDate(date);
  return `<section class="calendar-day-view"><div class="calendar-day-heading"><h3>${escapeHtml(formatDate(date, { weekday: "long", day: "numeric", month: "long" }))}</h3><button class="quiet-button" type="button" data-action="new-task">${icon("plus")}Добавить задачу</button></div>
    ${tasks.length ? `<div class="task-list">${tasks.map((task) => `<div draggable="true" data-drag-task="${escapeHtml(task.id)}">${renderTaskCard(task)}</div>`).join("")}</div>` : '<div class="empty-state"><p class="empty-title">Нет задач на этот день</p><p class="empty-copy">Можно оставить его свободным.</p></div>'}
  </section>`;
}

function renderCalendarWeek(date) {
  const start = startOfWeek(date);
  const days = Array.from({ length: 7 }, (_, index) => {
    const current = shiftDate(start, index);
    const tasks = tasksForDate(current);
    const dateKey = localDateString(current);
    return `<section class="calendar-week-day${sameDay(current, new Date()) ? " today" : ""}" data-drop-date="${dateKey}">
      <button class="calendar-week-heading" type="button" data-action="select-calendar-date" data-date="${dateKey}"><span>${escapeHtml(formatDate(current, { weekday: "short" }))}</span><strong>${current.getDate()}</strong></button>
      <div class="calendar-week-tasks">${tasks.length ? tasks.map((task) => `<button class="calendar-week-task${task.completed ? " completed" : ""}" type="button" draggable="true" data-drag-task="${escapeHtml(task.id)}" data-action="edit-task" data-id="${escapeHtml(task.id)}"><span class="priority-dot ${escapeHtml(task.priority)}"></span>${escapeHtml(task.title)}</button>`).join("") : '<span class="calendar-week-empty">—</span>'}</div>
      <button class="calendar-week-add" type="button" data-action="new-task-for-date" data-date="${dateKey}" aria-label="Добавить задачу">${icon("plus")}</button>
    </section>`;
  }).join("");
  return `<section class="calendar-week-view">${days}</section>`;
}

function renderAgendaTask(task) {
  const checkClass = task.completed ? " done" : "";
  const completedClass = task.completed ? " completed" : "";
  return `<div class="agenda-item${completedClass}" draggable="true" data-drag-task="${escapeHtml(task.id)}">
    <button class="task-check${checkClass}" type="button" data-action="toggle-task" data-id="${escapeHtml(task.id)}" aria-label="${task.completed ? "Вернуть задачу в план" : "Отметить выполненной"}">${task.completed ? icon("check") : ""}</button>
    <div class="agenda-item-main">
      <p class="agenda-item-title">${escapeHtml(task.title)}</p>
      ${task.task_time ? `<span class="agenda-item-time">${escapeHtml(formatTime(task.task_time))}</span>` : ""}
    </div>
    <button class="task-action agenda-edit" type="button" data-action="edit-task" data-id="${escapeHtml(task.id)}" aria-label="Изменить задачу">${icon("edit")}</button>
  </div>`;
}

function renderTaskModal() {
  const task = state.modalTask || {};
  const editing = Boolean(task.id);
  const defaultDate = task.task_date || (
    state.view === "calendar" ? state.selectedDate : state.view === "inbox" ? "" : ["dashboard", "my-day"].includes(state.view) ? localDateString(new Date()) : localDateString(state.anchor)
  );
  const status = task.status || (state.view === "inbox" ? "inbox" : "todo");
  const isPending = state.busy;
  const selectedTagIds = new Set(task._tagIds || state.taskTags.filter((link) => link.task_id === task.id).map((link) => link.tag_id));
  const recurrence = state.recurrences.find((item) => item.id === task.recurrence_id);
  const subtaskLines = task._subtaskTitles
    ? task._subtaskTitles.join("\n")
    : state.subtasks.filter((item) => item.task_id === task.id).sort((a, b) => a.position - b.position).map((item) => item.title).join("\n");
  return `<div class="modal-backdrop" data-action="backdrop-close">
    <form class="modal" id="task-form" aria-labelledby="task-modal-title">
      <div class="modal-head">
        <h2 class="modal-title" id="task-modal-title">${editing ? "Изменить задачу" : "Новая задача"}</h2>
        <button class="icon-button modal-close" type="button" data-action="close-modal" aria-label="Закрыть">${icon("close")}</button>
      </div>
      <div class="form-field">
        <label for="task-title">Что нужно сделать?</label>
        <input id="task-title" name="title" type="text" maxlength="240" required autofocus placeholder="Например, подготовить презентацию" value="${escapeHtml(task.title || "")}" />
      </div>
      <div class="form-row">
        <div class="form-field">
          <label for="task-date">Плановая дата <span>(необязательно)</span></label>
          <input id="task-date" name="task_date" type="date" value="${escapeHtml(defaultDate)}" />
        </div>
        <div class="form-row">
          <div class="form-field">
            <label for="task-category">Категория</label>
            <select id="task-category" name="category_id">
              <option value="">Без категории</option>
              ${state.categories.map((category) => `<option value="${escapeHtml(category.id)}" ${task.category_id === category.id ? "selected" : ""}>${escapeHtml(category.name)}</option>`).join("")}
            </select>
          </div>
          <div class="form-field">
            <label for="task-estimate">Оценка, минут</label>
            <input id="task-estimate" name="estimated_minutes" type="number" min="1" max="100000" value="${escapeHtml(task.estimated_minutes || "")}" placeholder="Например, 30" />
          </div>
        </div>
        <div class="form-field">
          <label for="task-description">Описание</label>
          <textarea id="task-description" name="description" maxlength="5000" placeholder="Что важно учесть?">${escapeHtml(task.description || "")}</textarea>
        </div>
        <div class="form-field">
          <label for="task-recurrence">Повторение</label>
          <select id="task-recurrence" name="recurrence_frequency">
            <option value="">Не повторяется</option>
            <option value="daily" ${recurrence?.frequency === "daily" ? "selected" : ""}>Каждый день</option>
            <option value="weekly" ${recurrence?.frequency === "weekly" ? "selected" : ""}>Каждую неделю</option>
            <option value="monthly" ${recurrence?.frequency === "monthly" ? "selected" : ""}>Каждый месяц</option>
            <option value="yearly" ${recurrence?.frequency === "yearly" ? "selected" : ""}>Каждый год</option>
          </select>
        </div>
        ${state.tags.length ? `<fieldset class="task-tag-options"><legend>Теги</legend>${state.tags.map((tag) => `<label><input type="checkbox" name="tag_ids" value="${escapeHtml(tag.id)}" ${selectedTagIds.has(tag.id) ? "checked" : ""} /><span>#${escapeHtml(tag.name)}</span></label>`).join("")}</fieldset>` : ""}
        <div class="form-field">
          <label for="task-subtasks">Подзадачи <span>(по одной на строку)</span></label>
          <textarea id="task-subtasks" name="subtasks" maxlength="3000" placeholder="Собрать материалы&#10;Подготовить черновик">${escapeHtml(subtaskLines)}</textarea>
        </div>
        <div class="form-field">
          <label for="task-time">Время <span>(необязательно)</span></label>
          <input id="task-time" name="task_time" type="time" value="${escapeHtml(formatTime(task.task_time || ""))}" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-field">
          <label for="task-start-date">Дата начала <span>(необязательно)</span></label>
          <input id="task-start-date" name="start_date" type="date" value="${escapeHtml(task.start_date || "")}" />
        </div>
        <div class="form-field">
          <label for="task-deadline-date">Дедлайн <span>(необязательно)</span></label>
          <input id="task-deadline-date" name="deadline_date" type="date" value="${escapeHtml(task.deadline_date || "")}" />
        </div>
      </div>
      <div class="form-field">
        <label for="task-status">Статус</label>
        <select id="task-status" name="status">
          <option value="inbox" ${status === "inbox" ? "selected" : ""}>Входящие</option>
          <option value="todo" ${status === "todo" ? "selected" : ""}>К выполнению</option>
          <option value="in_progress" ${status === "in_progress" ? "selected" : ""}>В процессе</option>
          <option value="postponed" ${status === "postponed" ? "selected" : ""}>Отложено</option>
          <option value="completed" ${status === "completed" ? "selected" : ""}>Выполнено</option>
          <option value="cancelled" ${status === "cancelled" ? "selected" : ""}>Отменено</option>
        </select>
      </div>
      <div class="form-field">
        <label for="task-priority">Приоритет</label>
        <select id="task-priority" name="priority">
          <option value="low" ${task.priority === "low" ? "selected" : ""}>Низкий</option>
          <option value="normal" ${!task.priority || task.priority === "normal" ? "selected" : ""}>Обычный</option>
          <option value="high" ${task.priority === "high" ? "selected" : ""}>Высокий</option>
          <option value="critical" ${task.priority === "critical" ? "selected" : ""}>Критический</option>
        </select>
      </div>
      <div class="task-flags">
        <label><input type="checkbox" name="is_important" ${task.is_important ? "checked" : ""} /><span>Важная</span></label>
        <label><input type="checkbox" name="is_urgent" ${task.is_urgent ? "checked" : ""} /><span>Срочная</span></label>
        <label><input type="checkbox" name="is_favorite" ${task.is_favorite ? "checked" : ""} /><span>Избранное</span></label>
      </div>
      <div class="form-field">
        <label for="task-notes">Заметка <span>(необязательно)</span></label>
        <textarea id="task-notes" name="notes" maxlength="1000" placeholder="Детали, ссылки или контекст">${escapeHtml(task.notes || "")}</textarea>
      </div>
      <p class="auth-error" id="task-error" role="alert">${escapeHtml(state.error)}</p>
      <div class="modal-actions">
        ${editing ? `<button class="text-button danger-button" type="button" data-action="delete-task" data-id="${escapeHtml(task.id)}">Удалить</button>` : ""}
        <div class="modal-actions-end">
          <button class="quiet-button" type="button" data-action="close-modal">Отмена</button>
          <button class="primary-button" type="submit" ${isPending ? "disabled" : ""}>${isPending ? "Сохраняем…" : editing ? "Сохранить" : "Добавить задачу"}</button>
        </div>
      </div>
    </form>
  </div>`;
}

function renderDeleteModal() {
  const task = state.tasks.find((item) => item.id === state.deleteConfirmTaskId);
  if (!task) return "";
  return `<div class="modal-backdrop" data-action="backdrop-close">
    <section class="modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-title">
      <div class="confirm-icon">${icon("trash")}</div>
      <h2 class="modal-title" id="delete-title">Удалить задачу?</h2>
      <p class="confirm-copy">«${escapeHtml(task.title)}» будет удалена из планировщика на всех устройствах.</p>
      ${state.error ? `<p class="auth-error" role="alert">${escapeHtml(state.error)}</p>` : ""}
      <div class="confirm-actions">
        <button class="quiet-button" type="button" data-action="cancel-delete">Оставить</button>
        <button class="primary-button destructive-button" type="button" data-action="confirm-delete" ${state.busy ? "disabled" : ""}>${state.busy ? "Удаляем…" : "Удалить задачу"}</button>
      </div>
    </section>
  </div>`;
}

function analyticsDateRange() {
  const today = new Date();
  let start;
  let end;
  if (state.analyticsPeriod === "month") {
    start = new Date(today.getFullYear(), today.getMonth(), 1);
    end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  } else if (state.analyticsPeriod === "year") {
    start = new Date(today.getFullYear(), 0, 1);
    end = new Date(today.getFullYear(), 11, 31);
  } else {
    start = startOfWeek(today);
    end = shiftDate(start, 6);
  }
  return [localDateString(start), localDateString(end)];
}

function renderAnalyticsScreen(today, helpers) {
  const [startDate, endDate] = analyticsDateRange();
  return renderAnalyticsView(state.tasks, state.focusSessions, startDate, endDate, today, state.categories, helpers);
}

function renderFocusScreen(helpers) {
  const session = state.focusSessions.find((item) => item.id === state.activeFocusSessionId) ||
    state.focusSessions.find((item) => item.status === "running" || item.status === "paused") || null;
  const task = state.tasks.find((item) => item.id === (state.focusTaskId || session?.task_id));
  const today = localDateString(new Date());
  const todaySessions = state.focusSessions.filter((item) => item.started_at.slice(0, 10) === today && item.session_type === "focus");
  const completedFocusCount = todaySessions.filter((item) => item.status === "completed").length;
  const todayFocusSeconds = todaySessions.reduce((total, item) => {
    if (item.id === session?.id && item.status === "running" && item.last_resumed_at) {
      return total + item.active_seconds + Math.max(0, Math.floor((Date.now() - Date.parse(item.last_resumed_at)) / 1000));
    }
    return total + item.active_seconds;
  }, 0);
  const initialSeconds = session
    ? state.focusRemainingSeconds
    : state.preferences.pomodoroMinutes * 60;
  const taskOptions = state.tasks
    .filter((item) => !item.archived_at && !["completed", "cancelled", "inbox"].includes(item.status))
    .map((item) => `<option value="${escapeHtml(item.id)}" ${item.id === task?.id ? "selected" : ""}>${escapeHtml(item.title)}</option>`)
    .join("");
  return `<section class="focus-workspace"><label class="focus-task-select">Задача для фокуса
      <select id="focus-task-select" ${session ? "disabled" : ""}>
        <option value="">Без конкретной задачи</option>${taskOptions}
      </select>
    </label>${renderFocusMode(
      task,
      session,
      initialSeconds,
      todayFocusSeconds,
      todaySessions.length,
      completedFocusCount > 0 && completedFocusCount % state.preferences.longBreakEvery === 0,
      helpers,
    )}</section>`;
}

function renderSettingsView() {
  const themeOptions = [["system", "Как в системе"], ["dark", "Тёмная"], ["light", "Светлая"]]
    .map(([value, label]) => `<option value="${value}" ${state.preferences.theme === value ? "selected" : ""}>${label}</option>`).join("");
  const weekOptions = [["1", "Понедельник"], ["0", "Воскресенье"]]
    .map(([value, label]) => `<option value="${value}" ${String(state.preferences.weekStartsOn) === value ? "selected" : ""}>${label}</option>`).join("");
  const categories = [...state.categories].sort((a, b) => a.position - b.position).map((category) =>
    `<div class="settings-chip"><span class="category-color" style="--category-color:${escapeHtml(category.color)}"></span><span>${escapeHtml(category.name)}</span><button type="button" class="icon-button" data-action="remove-category" data-id="${escapeHtml(category.id)}" aria-label="Удалить категорию ${escapeHtml(category.name)}">${icon("close")}</button></div>`).join("");
  const tags = state.tags.map((tag) =>
    `<div class="settings-chip"><span>#${escapeHtml(tag.name)}</span><button type="button" class="icon-button" data-action="remove-tag" data-id="${escapeHtml(tag.id)}" aria-label="Удалить тег ${escapeHtml(tag.name)}">${icon("close")}</button></div>`).join("");
  return `<section class="settings-layout">
    <div class="dashboard-panel settings-panel">
      <div class="dashboard-panel-heading"><div><p class="eyebrow">Под себя</p><h2>Внешний вид и планирование</h2></div></div>
      <label class="form-field"><span>Тема</span><select data-preference="theme">${themeOptions}</select></label>
      <label class="form-field"><span>Начало недели</span><select data-preference="weekStartsOn">${weekOptions}</select></label>
      <label class="form-field"><span>Порог срочности, дней</span><input type="number" min="0" max="30" value="${state.preferences.urgencyThresholdDays}" data-preference="urgencyThresholdDays" /></label>
      <label class="form-field"><span>Длительность фокуса, минут</span><input type="number" min="1" max="120" value="${state.preferences.pomodoroMinutes}" data-preference="pomodoroMinutes" /></label>
      <label class="form-field"><span>Короткий перерыв, минут</span><input type="number" min="1" max="60" value="${state.preferences.shortBreakMinutes}" data-preference="shortBreakMinutes" /></label>
      <label class="form-field"><span>Длинный перерыв, минут</span><input type="number" min="1" max="120" value="${state.preferences.longBreakMinutes}" data-preference="longBreakMinutes" /></label>
      <label class="form-field"><span>Длинный перерыв после сессий</span><input type="number" min="2" max="8" value="${state.preferences.longBreakEvery}" data-preference="longBreakEvery" /></label>
      <label class="checkbox-field"><input type="checkbox" data-preference="showCompletedInMatrix" ${state.preferences.showCompletedInMatrix ? "checked" : ""} />Показывать выполненные в матрице</label>
      <button class="primary-button" type="button" data-action="enable-notifications">Включить уведомления</button>
      <div class="settings-notifications">${[
        ["deadline_soon", "Скоро дедлайн"], ["overdue", "Просроченные задачи"], ["task_time", "Наступило время задачи"],
        ["task_completed", "Завершение задачи"], ["daily_plan", "Напоминание о плане дня"],
      ].map(([key, label]) => `<label class="checkbox-field"><input type="checkbox" data-preference-notification="${key}" ${state.preferences.notifications[key] ? "checked" : ""} />${label}</label>`).join("")}</div>
      <p class="empty-copy">Уведомления работают, пока приложение открыто. Фоновая доставка требует отдельного push-сервера.</p>
    </div>
    <div class="dashboard-panel settings-panel">
      <div class="dashboard-panel-heading"><div><p class="eyebrow">Организация</p><h2>Категории</h2></div></div>
      <div class="settings-chip-list">${categories || '<p class="empty-copy">Категорий пока нет.</p>'}</div>
      <form class="settings-inline-form" id="category-form"><input name="name" maxlength="60" placeholder="Название категории" required /><input name="color" type="color" value="#8b93ff" aria-label="Цвет категории" /><button class="quiet-button" type="submit">Добавить</button></form>
    </div>
    <div class="dashboard-panel settings-panel">
      <div class="dashboard-panel-heading"><div><p class="eyebrow">Быстрые метки</p><h2>Теги</h2></div></div>
      <div class="settings-chip-list">${tags || '<p class="empty-copy">Добавьте теги для гибкой сортировки.</p>'}</div>
      <form class="settings-inline-form" id="tag-form"><input name="name" maxlength="40" placeholder="Название тега" required /><button class="quiet-button" type="submit">Добавить</button></form>
    </div>
  </section>`;
}

function renderNotificationsView() {
  const notifications = [...state.notifications].sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at));
  const body = notifications.length
    ? notifications.map((item) => `<article class="notification-card${item.read_at ? " read" : ""}">
        <div><p class="notification-title">${escapeHtml(item.title)}</p><p class="notification-time">${escapeHtml(formatDate(new Date(item.scheduled_at), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }))}</p></div>
        ${item.read_at ? '<span class="notification-read">Прочитано</span>' : `<button class="quiet-button" type="button" data-action="read-notification" data-id="${escapeHtml(item.id)}">Отметить прочитанным</button>`}
      </article>`).join("")
    : '<div class="empty-state"><div class="empty-icon">◌</div><p class="empty-title">Новых уведомлений нет</p><p class="empty-copy">Напоминания появятся здесь, пока приложение открыто.</p></div>';
  return `<section class="notification-center"><div class="dashboard-panel-heading"><div><p class="eyebrow">Напоминания</p><h2>Ваши уведомления</h2></div><button class="quiet-button" type="button" data-action="read-all-notifications">Прочитать все</button></div><div class="notification-list">${body}</div></section>`;
}

function render() {
  if (!supabase || state.user) {
    const today = localDateString(new Date());
    const helpers = { escapeHtml, icon: (name) => icon(name), renderTaskCard };
    const content = state.view === "dashboard"
      ? renderDashboard(state.tasks, state.dailyPlan, today, helpers)
      : state.view === "my-day" ? renderMyDay(state.tasks, state.dailyPlan, today, helpers)
        : state.view === "matrix" ? renderEisenhowerMatrix(state.tasks, state.preferences.showCompletedInMatrix, helpers)
          : state.view === "analytics" ? renderAnalyticsScreen(today, helpers)
            : state.view === "focus" ? renderFocusScreen(helpers)
              : state.view === "notifications" ? renderNotificationsView()
              : state.view === "settings" ? renderSettingsView()
                : state.view === "calendar" ? renderCalendar()
                  : state.view === "inbox" ? renderInboxView()
                    : state.view === "all" ? renderAllTasksView()
                      : state.view === "archive" ? renderArchiveView() : renderTasksView();
    app.innerHTML = renderShell(content);
    return;
  }
  app.innerHTML = renderAuth();
}

function renderAuth() {
  const isSignUp = state.authMode === "signup";
  const message = state.error ? `<p class="auth-error" role="alert">${escapeHtml(state.error)}</p>` : '<p class="auth-error" aria-hidden="true"></p>';
  return `<main class="auth-wrap">
    <form class="auth-card" id="auth-form">
      <div class="brand"><span class="brand-mark">п.</span><span>план.</span></div>
      <h1 class="auth-title">${isSignUp ? "Создайте аккаунт" : "С возвращением"}</h1>
      <p class="auth-description">${isSignUp ? "Задачи будут доступны с iPhone и компьютера." : "Войдите, чтобы продолжить планировать."}</p>
      <div class="form-field">
        <label for="auth-email">Email</label>
        <input id="auth-email" name="email" type="email" autocomplete="email" required placeholder="you@example.com" />
      </div>
      <div class="form-field">
        <label for="auth-password">Пароль</label>
        <input id="auth-password" name="password" type="password" autocomplete="${isSignUp ? "new-password" : "current-password"}" minlength="8" required placeholder="Не менее 8 символов" />
      </div>
      ${message}
      <button class="primary-button" type="submit" ${state.busy ? "disabled" : ""}>${state.busy ? "Подождите…" : isSignUp ? "Зарегистрироваться" : "Войти"}</button>
      <p class="auth-switch">${isSignUp ? "Уже есть аккаунт?" : "Впервые здесь?"}
        <button class="text-button" type="button" data-action="auth-switch">${isSignUp ? "Войти" : "Создать аккаунт"}</button>
      </p>
    </form>
  </main>`;
}

function showNotice(message) {
  state.notice = message;
  render();
  window.clearTimeout(showNotice.timeout);
  showNotice.timeout = window.setTimeout(() => {
    state.notice = "";
    render();
  }, 2600);
}

function celebrateToday() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const layer = document.createElement("div");
  const colors = ["#9299ff", "#83d6b2", "#f0c47a", "#ff8c9a"];
  layer.className = "confetti-layer";
  layer.setAttribute("aria-hidden", "true");

  for (let index = 0; index < 24; index += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.setProperty("--confetti-color", colors[index % colors.length]);
    piece.style.setProperty("--confetti-drift", `${Math.round((Math.random() - 0.5) * 280)}px`);
    piece.style.setProperty("--confetti-delay", `${Math.round(Math.random() * 200)}ms`);
    piece.style.left = `${35 + Math.random() * 30}%`;
    layer.append(piece);
  }

  document.body.append(layer);
  window.setTimeout(() => layer.remove(), 1500);
}

function setTheme(theme) {
  const selectedTheme = ["dark", "light", "system"].includes(theme) ? theme : "system";
  state.preferences = normalizePreferences({ ...state.preferences, theme: selectedTheme });
  const resolvedTheme = selectedTheme === "system"
    ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    : selectedTheme;
  document.body.dataset.theme = resolvedTheme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolvedTheme === "dark" ? "#0b0d12" : "#f4f5f9");
  try {
    localStorage.setItem("plan-theme", resolvedTheme);
    localStorage.setItem(DEMO_PREFERENCES_KEY, JSON.stringify(state.preferences));
  } catch (error) {
    console.warn("Could not save theme preference:", error);
  }
}

function movePeriod(direction) {
  if (state.period === "week") state.anchor = shiftDate(state.anchor, direction * 7);
  else if (state.period === "month") state.anchor = new Date(state.anchor.getFullYear(), state.anchor.getMonth() + direction, 1);
}

function changeTask(taskId, changes) {
  const existing = state.tasks.find((task) => task.id === taskId);
  if (!existing) {
    state.error = "Эта задача не найдена. Обновите список и попробуйте снова.";
    render();
    return;
  }
  return persistTask({ ...existing, ...changes });
}

async function saveTaskAction(task, changes, noticeMessage) {
  state.busy = true;
  state.error = "";
  render();
  try {
    await persistTask({ ...task, ...changes }, noticeMessage);
  } finally {
    state.busy = false;
    render();
  }
}

async function bulkUpdateTasks(changes) {
  const taskIds = state.selectedTaskIds.filter((id) => state.tasks.some((task) => task.id === id));
  if (!taskIds.length) return;
  const now = new Date().toISOString();
  const payload = { ...changes, updated_at: now };
  if (Object.prototype.hasOwnProperty.call(payload, "status")) {
    payload.completed = payload.status === "completed";
    payload.completed_at = payload.completed ? now : null;
  }
  if (!supabase) {
    saveDemoTasks(state.tasks.map((task) => taskIds.includes(task.id) ? normalizeTask({ ...task, ...payload }) : task));
  } else {
    const { error } = await supabase.from("tasks").update(payload).in("id", taskIds);
    if (error) throw error;
    await loadTasks();
  }
  state.selectedTaskIds = [];
  render();
}

async function saveTaskRecurrence(task, frequency) {
  const existing = state.recurrences.find((item) => item.id === task.recurrence_id);
  if (!supabase) {
    const id = task.recurrence_id || `local-recurrence-${task.id}`;
    const recurrence = normalizeRecurrence({
      ...existing,
      id,
      frequency,
      interval_count: existing?.interval_count || 1,
      weekdays: existing?.weekdays || [],
      month_day: existing?.month_day ?? (task.task_date ? Number(task.task_date.slice(8, 10)) : null),
      year_month: existing?.year_month ?? (frequency === "yearly" && task.task_date ? Number(task.task_date.slice(5, 7)) : null),
      ends_on: existing?.ends_on || null,
      enabled: true,
    });
    state.recurrences = [...state.recurrences.filter((item) => item.id !== id), recurrence];
    saveDemoCollection(DEMO_RECURRENCES_KEY, state.recurrences, normalizeRecurrence);
    return id;
  }

  if (!state.user) throw new Error("Войдите в аккаунт, чтобы настроить повторение.");
  const payload = {
    ...(existing ? { id: existing.id } : {}),
    user_id: state.user.id,
    frequency,
    interval_count: existing?.interval_count || 1,
    weekdays: existing?.weekdays || [],
    month_day: existing?.month_day ?? (task.task_date ? Number(task.task_date.slice(8, 10)) : null),
    year_month: existing?.year_month ?? (frequency === "yearly" && task.task_date ? Number(task.task_date.slice(5, 7)) : null),
    ends_on: existing?.ends_on || null,
    enabled: true,
    updated_at: new Date().toISOString(),
  };
  const result = existing
    ? await supabase.from("task_recurrences").update(payload).eq("id", existing.id).select().single()
    : await supabase.from("task_recurrences").insert(payload).select().single();
  if (result.error) throw result.error;
  const recurrence = normalizeRecurrence(result.data);
  state.recurrences = [...state.recurrences.filter((item) => item.id !== recurrence.id), recurrence];
  return recurrence.id;
}

async function persistTaskRelations(task, tagIds, subtaskTitles) {
  const uniqueTagIds = [...new Set(tagIds)];
  const previousSubtasks = state.subtasks.filter((item) => item.task_id === task.id);
  const subtasks = subtaskTitles.map((title, index) => {
    const existing = previousSubtasks.find((item) => item.title === title);
    return {
      id: existing?.id || `local-subtask-${task.id}-${Date.now()}-${index}`,
      task_id: task.id,
      title,
      completed: existing?.completed || false,
      position: index,
    };
  });

  if (!supabase) {
    state.taskTags = [
      ...state.taskTags.filter((link) => link.task_id !== task.id),
      ...uniqueTagIds.map((tag_id) => ({ task_id: task.id, tag_id })),
    ];
    state.subtasks = [...state.subtasks.filter((item) => item.task_id !== task.id), ...subtasks];
    saveDemoCollection(DEMO_TASK_TAGS_KEY, state.taskTags, normalizeTaskTag);
    saveDemoCollection(DEMO_SUBTASKS_KEY, state.subtasks, normalizeSubtask);
    return;
  }

  if (!state.user) throw new Error("Войдите в аккаунт, чтобы сохранить задачу.");
  const { error: tagsDeleteError } = await supabase.from("task_tags").delete().eq("task_id", task.id);
  if (tagsDeleteError) throw tagsDeleteError;
  if (uniqueTagIds.length) {
    const { error } = await supabase.from("task_tags").insert(uniqueTagIds.map((tag_id) => ({
      user_id: state.user.id,
      task_id: task.id,
      tag_id,
    })));
    if (error) throw error;
  }
  const { error: subtasksDeleteError } = await supabase.from("task_subtasks").delete().eq("task_id", task.id);
  if (subtasksDeleteError) throw subtasksDeleteError;
  if (subtasks.length) {
    const { error } = await supabase.from("task_subtasks").insert(subtasks.map((item) => ({
      user_id: state.user.id,
      task_id: task.id,
      title: item.title,
      completed: item.completed,
      position: item.position,
    })));
    if (error) throw error;
  }
  await loadWorkspaceData();
}

async function persistTask(task, noticeMessage = "") {
  state.error = "";
  try {
    const previousTask = state.tasks.find((item) => item.id === task.id);
    const hasRecurrenceSelection = Object.prototype.hasOwnProperty.call(task, "recurrence_frequency");
    const recurrenceFrequency = task.recurrence_frequency;
    let recurrenceId = task.recurrence_id || null;
    if (hasRecurrenceSelection) {
      recurrenceId = recurrenceFrequency
        ? await saveTaskRecurrence(task, recurrenceFrequency)
        : null;
    }
    const status = task.status || (task.completed ? "completed" : "todo");
    const completedAt = status === "completed"
      ? task.completed_at || (previousTask?.status === "completed" ? null : new Date().toISOString())
      : null;
    const normalizedTask = normalizeTask({
      ...task,
      id: task.id || `local-${Date.now()}`,
      recurrence_id: recurrenceId,
      status,
      completed: status === "completed",
      completed_at: completedAt,
    });
    const isExisting = Boolean(task.id && previousTask);
    let savedTask = normalizedTask;

    if (!supabase) {
      const next = isExisting
        ? state.tasks.map((item) => item.id === normalizedTask.id ? normalizedTask : item)
        : [...state.tasks, normalizedTask];
      saveDemoTasks(next);
    } else {
      if (!state.user) throw new Error("Войдите в аккаунт, чтобы сохранить задачу.");
      const payload = {
        title: normalizedTask.title,
        description: normalizedTask.description,
        task_date: normalizedTask.task_date,
        task_time: normalizedTask.task_time,
        start_date: normalizedTask.start_date,
        deadline_date: normalizedTask.deadline_date,
        occurrence_date: normalizedTask.occurrence_date,
        category_id: normalizedTask.category_id,
        recurrence_id: normalizedTask.recurrence_id,
        estimated_minutes: normalizedTask.estimated_minutes,
        priority: normalizedTask.priority,
        notes: normalizedTask.notes,
        status: normalizedTask.status,
        completed: normalizedTask.completed,
        completed_at: normalizedTask.completed_at,
        archived_at: normalizedTask.archived_at,
        is_important: normalizedTask.is_important,
        is_urgent: normalizedTask.is_urgent,
        is_favorite: normalizedTask.is_favorite,
        user_id: state.user.id,
        updated_at: new Date().toISOString(),
      };
      let result;
      if (isExisting) {
        result = await supabase.from("tasks").update(payload).eq("id", normalizedTask.id).select().single();
      } else {
        result = await supabase.from("tasks").insert(payload).select().single();
      }
      if (result.error) throw result.error;
      savedTask = normalizeTask(result.data);
      await loadTasks();
    }
    if (Array.isArray(task._tagIds) && Array.isArray(task._subtaskTitles)) {
      await persistTaskRelations(savedTask, task._tagIds, task._subtaskTitles);
    }
    if (previousTask?.status !== "completed" && savedTask.status === "completed" && state.preferences.notifications.task_completed) {
      try {
        await createNotification(savedTask, "task_completed", "Задача выполнена", savedTask.title);
      } catch (error) {
        console.error("Could not create completion notification:", error);
        state.error = "Задача завершена, но уведомление сохранить не удалось.";
      }
    }
    if (previousTask?.status !== "completed" && savedTask.status === "completed" && savedTask.recurrence_id) {
      const rule = state.recurrences.find((item) => item.id === savedTask.recurrence_id);
      const currentDate = savedTask.occurrence_date || savedTask.task_date;
      if (rule && currentDate) {
        const nextDate = getNextOccurrenceDate(currentDate, rule);
        const alreadyCreated = nextDate && state.tasks.some((item) =>
          item.recurrence_id === savedTask.recurrence_id && item.occurrence_date === nextDate);
        if (nextDate && !alreadyCreated) {
          const nextTagIds = state.taskTags.filter((link) => link.task_id === savedTask.id).map((link) => link.tag_id);
          const nextSubtaskTitles = state.subtasks.filter((item) => item.task_id === savedTask.id).map((item) => item.title);
          await persistTask({
            ...savedTask,
            id: null,
            task_date: nextDate,
            occurrence_date: nextDate,
            status: "todo",
            completed: false,
            completed_at: null,
            _tagIds: nextTagIds,
            _subtaskTitles: nextSubtaskTitles,
          });
        }
      }
    }
    state.modalTask = null;
    render();
    showNotice(noticeMessage || (isExisting ? "Изменения сохранены" : "Задача добавлена"));
  } catch (error) {
    console.error("Could not save task:", error);
    state.error = error.message || "Не удалось сохранить задачу.";
    render();
    const taskError = document.querySelector("#task-error");
    if (taskError) taskError.textContent = state.error;
  }
}

async function loadTasks() {
  if (!supabase || !state.user) return;
  const { data, error } = await supabase
    .from("tasks")
    .select("id,user_id,title,description,task_date,task_time,start_date,deadline_date,occurrence_date,category_id,recurrence_id,estimated_minutes,priority,notes,status,completed,completed_at,archived_at,is_important,is_urgent,is_favorite,created_at,updated_at")
    .order("task_date", { ascending: true, nullsFirst: false })
    .order("task_time", { ascending: true, nullsFirst: false });

  if (error) {
    console.error("Could not load tasks:", error);
    state.error = "Не удалось загрузить задачи. Проверьте подключение и настройки базы.";
    render();
    return;
  }
  try {
    state.tasks = (data || []).map(normalizeTask);
  } catch (error) {
    console.error("Could not validate task records:", error);
    state.error = "В базе есть задача с некорректными данными. Синхронизация остановлена; проверьте запись и повторите загрузку.";
    render();
    return;
  }
  state.error = "";
  if (state.modalTask === null) render();
}

async function loadWorkspaceData() {
  if (!supabase || !state.user) return;
  const userId = state.user.id;
  const results = await Promise.all([
    supabase.from("categories").select("*").eq("user_id", userId).order("position"),
    supabase.from("tags").select("*").eq("user_id", userId).order("name"),
    supabase.from("task_subtasks").select("*").eq("user_id", userId).order("position"),
    supabase.from("task_tags").select("task_id,tag_id").eq("user_id", userId),
    supabase.from("daily_plan_items").select("*").eq("user_id", userId).order("plan_date").order("position"),
    supabase.from("task_recurrences").select("*").eq("user_id", userId).eq("enabled", true),
    supabase.from("focus_sessions").select("*").eq("user_id", userId).gte("started_at", new Date(Date.now() - 366 * 86400000).toISOString()).order("started_at", { ascending: false }),
    supabase.from("notifications").select("*").eq("user_id", userId).order("scheduled_at", { ascending: false }).limit(100),
    supabase.from("user_preferences").select("settings").eq("user_id", userId).maybeSingle(),
  ]);
  const failed = results.find((result) => result.error);
  if (failed) {
    console.error("Could not load workspace data:", failed.error);
    state.error = "Не удалось загрузить рабочее пространство. Проверьте подключение и примените последнюю миграцию Supabase.";
    if (state.modalTask === null) render();
    return;
  }

  try {
    const [categoriesResult, tagsResult, subtasksResult, taskTagsResult, dailyPlanResult, recurrencesResult, focusResult, notificationsResult, preferencesResult] = results;
    state.categories = (categoriesResult.data || []).map(normalizeCategory);
    state.tags = (tagsResult.data || []).map(normalizeTag);
    state.subtasks = (subtasksResult.data || []).map(normalizeSubtask);
    state.taskTags = (taskTagsResult.data || []).map(normalizeTaskTag);
    state.dailyPlan = (dailyPlanResult.data || []).map(normalizeDailyPlanItem);
    state.recurrences = (recurrencesResult.data || []).map(normalizeRecurrence);
    state.focusSessions = (focusResult.data || []).map(normalizeFocusSession);
    state.notifications = (notificationsResult.data || []).map(normalizeNotification);
    state.preferences = normalizePreferences(preferencesResult.data?.settings || defaultPreferences);
    setTheme(state.preferences.theme);
  } catch (error) {
    console.error("Could not validate workspace records:", error);
    state.error = "В рабочем пространстве есть запись с некорректными данными. Синхронизация остановлена.";
    if (state.modalTask === null) render();
    return;
  }

  if (state.categories.length === 0) {
    const defaults = [
      { name: "Работа", color: "#8b93ff", position: 0 },
      { name: "Учёба", color: "#6db8f5", position: 1 },
      { name: "Личные дела", color: "#83d6b2", position: 2 },
      { name: "Проекты", color: "#e9b56a", position: 3 },
      { name: "Финансы", color: "#ef8c9a", position: 4 },
      { name: "Другое", color: "#9097a4", position: 5 },
    ].map((category) => ({ ...category, user_id: userId }));
    const { data, error } = await supabase.from("categories").insert(defaults).select();
    if (error) {
      console.error("Could not create default categories:", error);
      state.error = "Не удалось создать начальные категории.";
    } else {
      state.categories = (data || []).map(normalizeCategory);
    }
  }

  if (state.modalTask === null) render();
}

async function persistPreferences() {
  if (!supabase || !state.user) {
    try {
      localStorage.setItem(DEMO_PREFERENCES_KEY, JSON.stringify(state.preferences));
    } catch (error) {
      state.error = "Не удалось сохранить настройки в браузере.";
      render();
      throw error;
    }
    return;
  }
  const { error } = await supabase.from("user_preferences").upsert({
    user_id: state.user.id,
    settings: state.preferences,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    console.error("Could not save preferences:", error);
    state.error = "Не удалось сохранить настройки.";
    render();
    throw error;
  }
}

async function createCategory(name, color) {
  const position = state.categories.length;
  if (!supabase) {
    const category = normalizeCategory({ id: `local-category-${Date.now()}`, name, color, position });
    state.categories = [...state.categories, category];
    saveDemoCollection(DEMO_CATEGORIES_KEY, state.categories, normalizeCategory);
  } else {
    const { data, error } = await supabase.from("categories").insert({
      user_id: state.user.id,
      name,
      color,
      position,
    }).select().single();
    if (error) throw error;
    state.categories = [...state.categories, normalizeCategory(data)];
  }
}

async function removeCategory(categoryId) {
  if (state.categories.length < 2) throw new Error("Оставьте хотя бы одну категорию.");
  if (!supabase) {
    const nextTasks = state.tasks.map((task) => task.category_id === categoryId ? { ...task, category_id: null } : task);
    saveDemoTasks(nextTasks);
    state.categories = state.categories.filter((category) => category.id !== categoryId);
    saveDemoCollection(DEMO_CATEGORIES_KEY, state.categories, normalizeCategory);
    return;
  }
  const { error: tasksError } = await supabase.from("tasks").update({ category_id: null }).eq("category_id", categoryId);
  if (tasksError) throw tasksError;
  const { error } = await supabase.from("categories").delete().eq("id", categoryId);
  if (error) throw error;
  state.categories = state.categories.filter((category) => category.id !== categoryId);
  await loadTasks();
}

async function createTag(name) {
  if (!supabase) {
    const tag = normalizeTag({ id: `local-tag-${Date.now()}`, name });
    state.tags = [...state.tags, tag];
    saveDemoCollection(DEMO_TAGS_KEY, state.tags, normalizeTag);
  } else {
    const { data, error } = await supabase.from("tags").insert({ user_id: state.user.id, name }).select().single();
    if (error) throw error;
    state.tags = [...state.tags, normalizeTag(data)];
  }
}

async function removeTag(tagId) {
  if (supabase) {
    const { error } = await supabase.from("tags").delete().eq("id", tagId);
    if (error) throw error;
  } else {
    state.taskTags = state.taskTags.filter((link) => link.tag_id !== tagId);
    saveDemoCollection(DEMO_TASK_TAGS_KEY, state.taskTags, normalizeTaskTag);
  }
  state.tags = state.tags.filter((tag) => tag.id !== tagId);
  if (!supabase) saveDemoCollection(DEMO_TAGS_KEY, state.tags, normalizeTag);
  else await loadWorkspaceData();
}

async function saveDailyPlan(taskId, date, groupName, position) {
  const existing = state.dailyPlan.find((item) => item.task_id === taskId && item.plan_date === date);
  if (!supabase) {
    const item = normalizeDailyPlanItem({
      id: existing?.id || `local-plan-${taskId}-${date}`,
      task_id: taskId,
      plan_date: date,
      group_name: groupName,
      position,
    });
    state.dailyPlan = [...state.dailyPlan.filter((row) => row.id !== item.id), item];
    saveDemoCollection(DEMO_DAILY_PLAN_KEY, state.dailyPlan, normalizeDailyPlanItem);
    return;
  }
  const { data, error } = await supabase.from("daily_plan_items").upsert({
    user_id: state.user.id,
    task_id: taskId,
    plan_date: date,
    group_name: groupName,
    position,
  }, { onConflict: "user_id,task_id,plan_date" }).select().single();
  if (error) throw error;
  const item = normalizeDailyPlanItem(data);
  state.dailyPlan = [...state.dailyPlan.filter((row) => row.id !== item.id), item];
}

async function removeDailyPlanItem(itemId) {
  if (supabase) {
    const { error } = await supabase.from("daily_plan_items").delete().eq("id", itemId);
    if (error) throw error;
  }
  state.dailyPlan = state.dailyPlan.filter((item) => item.id !== itemId);
  if (!supabase) saveDemoCollection(DEMO_DAILY_PLAN_KEY, state.dailyPlan, normalizeDailyPlanItem);
}

async function toggleSubtask(subtaskId) {
  const subtask = state.subtasks.find((item) => item.id === subtaskId);
  if (!subtask) return;
  const updated = { ...subtask, completed: !subtask.completed };
  if (supabase) {
    const { error } = await supabase.from("task_subtasks").update({ completed: updated.completed }).eq("id", subtaskId);
    if (error) throw error;
  }
  state.subtasks = state.subtasks.map((item) => item.id === subtaskId ? updated : item);
  if (!supabase) saveDemoCollection(DEMO_SUBTASKS_KEY, state.subtasks, normalizeSubtask);
}

async function setNotificationRead(notificationId, read = true) {
  const readAt = read ? new Date().toISOString() : null;
  if (supabase) {
    const { error } = await supabase.from("notifications").update({ read_at: readAt }).eq("id", notificationId);
    if (error) throw error;
  }
  state.notifications = state.notifications.map((item) =>
    item.id === notificationId ? { ...item, read_at: readAt } : item);
  if (!supabase) saveDemoCollection(DEMO_NOTIFICATIONS_KEY, state.notifications, normalizeNotification);
}

async function createNotification(task, type, title, body) {
  const now = new Date();
  const today = localDateString(now);
  const alreadySent = state.notifications.some((item) =>
    item.task_id === (task?.id || null) && item.type === type && item.scheduled_at.slice(0, 10) === today);
  if (alreadySent) return;
  const draft = normalizeNotification({
    id: `local-notification-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    task_id: task?.id || null,
    type,
    title,
    scheduled_at: now.toISOString(),
    delivered_at: now.toISOString(),
    read_at: null,
  });
  let notification = draft;
  if (supabase) {
    if (!state.user) return;
    const { data, error } = await supabase.from("notifications").insert({
      user_id: state.user.id,
      task_id: draft.task_id,
      type: draft.type,
      title: draft.title,
      scheduled_at: draft.scheduled_at,
      delivered_at: draft.delivered_at,
      read_at: null,
    }).select().single();
    if (error) throw error;
    notification = normalizeNotification(data);
  } else {
    state.notifications = [draft, ...state.notifications].slice(0, 100);
    saveDemoCollection(DEMO_NOTIFICATIONS_KEY, state.notifications, normalizeNotification);
  }
  if (supabase) state.notifications = [notification, ...state.notifications].slice(0, 100);
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body });
  }
}

async function scanNotifications() {
  if (!state.preferences.notifications || (supabase && !state.user)) return;
  const now = new Date();
  const today = localDateString(now);
  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const activeTasks = state.tasks.filter((task) => !task.archived_at && !["completed", "cancelled", "inbox"].includes(task.status));
  const reminders = [];
  for (const task of activeTasks) {
    if (state.preferences.notifications.overdue && task.deadline_date && task.deadline_date < today) {
      reminders.push([task, "overdue", "Задача просрочена", task.title]);
    } else if (state.preferences.notifications.deadline_soon && task.deadline_date && task.deadline_date >= today) {
      const daysUntil = Math.floor((Date.parse(`${task.deadline_date}T00:00:00`) - Date.parse(`${today}T00:00:00`)) / 86400000);
      if (daysUntil <= 1) reminders.push([task, "deadline_soon", "Скоро дедлайн", task.title]);
    }
    if (state.preferences.notifications.task_time && task.task_date === today && task.task_time === currentTime) {
      reminders.push([task, "task_time", "Время задачи", task.title]);
    }
  }
  const hasTodayPlan = state.dailyPlan.some((item) => item.plan_date === today && item.group_name === "main");
  if (state.preferences.notifications.daily_plan && hasTodayPlan && now.getHours() === 9 && now.getMinutes() < 2) {
    reminders.push([null, "daily_plan", "План на день", "Откройте приложение, чтобы посмотреть задачи на сегодня."]);
  }
  for (const reminder of reminders) {
    await createNotification(...reminder);
  }
}

function runNotificationScan() {
  scanNotifications().catch((error) => {
    console.error("Could not check notifications:", error);
    state.error = "Не удалось проверить напоминания.";
    if (state.modalTask === null) render();
  });
}

async function saveFocusSession(session, isNew = false) {
  const normalized = normalizeFocusSession(session);
  if (!supabase) {
    state.focusSessions = [...state.focusSessions.filter((item) => item.id !== normalized.id), normalized]
      .sort((a, b) => b.started_at.localeCompare(a.started_at));
    saveDemoCollection(DEMO_FOCUS_SESSIONS_KEY, state.focusSessions, normalizeFocusSession);
    return normalized;
  }
  if (!state.user) throw new Error("Войдите в аккаунт, чтобы сохранить сессию фокуса.");
  const payload = {
    user_id: state.user.id,
    task_id: normalized.task_id,
    task_title: normalized.task_title,
    started_at: normalized.started_at,
    last_resumed_at: normalized.last_resumed_at,
    last_heartbeat_at: normalized.last_heartbeat_at,
    ended_at: normalized.ended_at,
    active_seconds: normalized.active_seconds,
    status: normalized.status,
    session_type: normalized.session_type,
  };
  const result = isNew
    ? await supabase.from("focus_sessions").insert(payload).select().single()
    : await supabase.from("focus_sessions").update(payload).eq("id", normalized.id).select().single();
  if (result.error) throw result.error;
  const saved = normalizeFocusSession(result.data);
  state.focusSessions = [...state.focusSessions.filter((item) => item.id !== saved.id), saved]
    .sort((a, b) => b.started_at.localeCompare(a.started_at));
  return saved;
}

function runningSessionSeconds(session, now = Date.now()) {
  if (session.status !== "running" || !session.last_resumed_at) return session.active_seconds;
  const currentRun = Math.max(0, Math.floor((now - Date.parse(session.last_resumed_at)) / 1000));
  return session.active_seconds + currentRun;
}

function startFocusClock() {
  window.clearInterval(state.focusTimerHandle);
  state.focusTimerHandle = window.setInterval(async () => {
    const session = state.focusSessions.find((item) => item.id === state.activeFocusSessionId);
    if (!session || session.status !== "running") {
      window.clearInterval(state.focusTimerHandle);
      state.focusTimerHandle = null;
      return;
    }
    const elapsed = runningSessionSeconds(session) - session.active_seconds;
    const configuredMinutes = session.session_type === "short_break"
      ? state.preferences.shortBreakMinutes
      : session.session_type === "long_break"
        ? state.preferences.longBreakMinutes
        : state.preferences.pomodoroMinutes;
    state.focusRemainingSeconds = Math.max(0, configuredMinutes * 60 - runningSessionSeconds(session));
    if (state.focusRemainingSeconds === 0) {
      const completed = await finishFocusSession();
      if (!completed) return;
      if ("Notification" in window && Notification.permission === "granted") new Notification("Сессия завершена", { body: "Отличная работа. Сделайте короткий перерыв." });
      showNotice("Сессия завершена");
      return;
    }
    if (elapsed >= 15 && !state.focusCheckpointPending) {
      const now = new Date().toISOString();
      state.focusCheckpointPending = true;
      try {
        await saveFocusSession({
          ...session,
          active_seconds: session.active_seconds + elapsed,
          last_resumed_at: now,
          last_heartbeat_at: now,
        });
      } catch (error) {
        console.error("Could not checkpoint focus session:", error);
        state.error = "Не удалось синхронизировать сессию фокуса.";
      } finally {
        state.focusCheckpointPending = false;
      }
    }
    render();
  }, 1000);
}

async function startFocusSession(sessionType = "focus") {
  const existing = state.focusSessions.find((item) => item.id === state.activeFocusSessionId);
  const now = new Date().toISOString();
  try {
    if (existing && existing.status === "paused") {
      const durationMinutes = existing.session_type === "short_break"
        ? state.preferences.shortBreakMinutes
        : existing.session_type === "long_break"
          ? state.preferences.longBreakMinutes
          : state.preferences.pomodoroMinutes;
      const resumed = await saveFocusSession({
        ...existing,
        status: "running",
        last_resumed_at: now,
        last_heartbeat_at: now,
        ended_at: null,
      });
      state.activeFocusSessionId = resumed.id;
      state.focusRemainingSeconds = Math.max(0, durationMinutes * 60 - resumed.active_seconds);
    } else {
      const task = state.tasks.find((item) => item.id === state.focusTaskId);
      const draft = {
        id: `local-focus-${Date.now()}`,
        task_id: sessionType === "focus" ? task?.id || null : null,
        task_title: sessionType === "focus" ? task?.title || "Фокус без задачи" : sessionType === "short_break" ? "Короткий перерыв" : "Длинный перерыв",
        started_at: now,
        last_resumed_at: now,
        last_heartbeat_at: now,
        ended_at: null,
        active_seconds: 0,
        status: "running",
        session_type: sessionType,
      };
      const saved = await saveFocusSession(draft, true);
      state.activeFocusSessionId = saved.id;
      state.focusRemainingSeconds = (sessionType === "short_break" ? state.preferences.shortBreakMinutes : sessionType === "long_break" ? state.preferences.longBreakMinutes : state.preferences.pomodoroMinutes) * 60;
    }
    startFocusClock();
    render();
  } catch (error) {
    console.error("Could not start focus session:", error);
    state.error = error.message || "Не удалось начать сессию фокуса.";
    render();
  }
}

async function pauseFocusSession() {
  const session = state.focusSessions.find((item) => item.id === state.activeFocusSessionId);
  if (!session || session.status !== "running") return;
  const now = new Date().toISOString();
  try {
    await saveFocusSession({
      ...session,
      active_seconds: runningSessionSeconds(session),
      status: "paused",
      last_resumed_at: null,
      last_heartbeat_at: now,
    });
    window.clearInterval(state.focusTimerHandle);
    state.focusTimerHandle = null;
    render();
  } catch (error) {
    console.error("Could not pause focus session:", error);
    state.error = error.message || "Не удалось приостановить сессию.";
    render();
  }
}

async function finishFocusSession() {
  if (state.focusFinalizing) return false;
  const session = state.focusSessions.find((item) => item.id === state.activeFocusSessionId);
  if (!session) return false;
  state.focusFinalizing = true;
  try {
    await saveFocusSession({
      ...session,
      active_seconds: runningSessionSeconds(session),
      status: "completed",
      last_resumed_at: null,
      last_heartbeat_at: new Date().toISOString(),
      ended_at: new Date().toISOString(),
    });
    window.clearInterval(state.focusTimerHandle);
    state.focusTimerHandle = null;
    state.activeFocusSessionId = null;
    state.focusTaskId = null;
    state.focusRemainingSeconds = 0;
    render();
    return true;
  } catch (error) {
    console.error("Could not finish focus session:", error);
    state.error = error.message || "Не удалось завершить сессию.";
    render();
    return false;
  } finally {
    state.focusFinalizing = false;
  }
}

async function recoverFocusSession() {
  const running = state.focusSessions.filter((item) => item.status === "running")
    .sort((a, b) => b.started_at.localeCompare(a.started_at));
  if (!running.length) {
    const paused = state.focusSessions.find((item) => item.status === "paused");
    if (paused) {
      state.activeFocusSessionId = paused.id;
      const minutes = paused.session_type === "short_break"
        ? state.preferences.shortBreakMinutes
        : paused.session_type === "long_break"
          ? state.preferences.longBreakMinutes
          : state.preferences.pomodoroMinutes;
      state.focusRemainingSeconds = Math.max(0, minutes * 60 - paused.active_seconds);
    }
    if (state.modalTask === null) render();
    return;
  }
  for (const [index, session] of running.entries()) {
    const recoverableSeconds = session.last_heartbeat_at
      ? Math.min(30, Math.max(0, Math.floor((Date.now() - Date.parse(session.last_heartbeat_at)) / 1000)))
      : 0;
    try {
      const recovered = await saveFocusSession({
        ...session,
        active_seconds: session.active_seconds + recoverableSeconds,
        status: index === 0 ? "paused" : "interrupted",
        last_resumed_at: null,
        ended_at: index === 0 ? null : new Date().toISOString(),
      });
      if (index === 0) {
        state.activeFocusSessionId = recovered.id;
        const minutes = recovered.session_type === "short_break"
          ? state.preferences.shortBreakMinutes
          : recovered.session_type === "long_break"
            ? state.preferences.longBreakMinutes
            : state.preferences.pomodoroMinutes;
        state.focusRemainingSeconds = Math.max(0, minutes * 60 - recovered.active_seconds);
      }
    } catch (error) {
      console.error("Could not recover focus session:", error);
      state.error = "Не удалось восстановить сессию фокуса.";
    }
  }
  if (state.modalTask === null) render();
}

function watchTasks() {
  if (!supabase || !state.user) return;
  if (state.calendarChannel) supabase.removeChannel(state.calendarChannel);
  let channel = supabase.channel(`workspace-${state.user.id}`)
    .on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "tasks",
      filter: `user_id=eq.${state.user.id}`,
    }, () => loadTasks())
    ;
  for (const table of ["categories", "tags", "task_subtasks", "task_tags", "task_recurrences", "daily_plan_items", "focus_sessions", "notifications", "user_preferences"]) {
    channel = channel.on("postgres_changes", {
      event: "*",
      schema: "public",
      table,
      filter: `user_id=eq.${state.user.id}`,
    }, () => loadWorkspaceData());
  }
  state.calendarChannel = channel.subscribe((status) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        console.error("Task live sync channel status:", status);
        state.error = "Не удалось включить синхронизацию в реальном времени. Проверьте Realtime в настройках Supabase.";
        if (state.modalTask === null) render();
      }
    });
}

async function handleAuthSubmit(form) {
  const formData = new FormData(form);
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  state.error = "";
  state.busy = true;
  render();

  try {
    const result = state.authMode === "signup"
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    if (result.error) throw result.error;

    if (state.authMode === "signup" && !result.data.session) {
      state.error = "Отключите подтверждение email в настройках Supabase Auth и повторите регистрацию.";
    } else if (result.data.session) {
      state.user = result.data.session.user;
      await loadTasks();
      await loadWorkspaceData();
      await recoverFocusSession();
      runNotificationScan();
      watchTasks();
    }
  } catch (error) {
    console.error("Authentication failed:", error);
    state.error = error.message || "Не удалось выполнить вход.";
  } finally {
    state.busy = false;
    render();
  }
}

async function handleClick(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;

  if (action === "backdrop-close" && event.target === button) {
    if (state.deleteConfirmTaskId) state.deleteConfirmTaskId = null;
    else if (state.planModalOpen) state.planModalOpen = false;
    else state.modalTask = null;
    state.error = "";
    render();
    return;
  }

  if (action === "navigate") {
    state.view = button.dataset.view;
    if (state.view === "calendar") {
      state.calendarMonth = new Date(state.anchor.getFullYear(), state.anchor.getMonth(), 1);
      state.selectedDate = localDateString(state.anchor);
    } else if (state.view === "my-day") {
      state.selectedDate = localDateString(new Date());
    }
    state.error = "";
    render();
  } else if (action === "task-list-filter") {
    state.taskListFilter = button.dataset.filter;
    render();
  } else if (action === "period") {
    state.period = button.dataset.period;
    state.anchor = new Date();
    render();
  } else if (action === "move-period") {
    movePeriod(Number(button.dataset.dir));
    render();
  } else if (action === "move-calendar") {
    const direction = Number(button.dataset.dir);
    const selected = fromDateString(state.selectedDate);
    const shifted = state.calendarMode === "day"
      ? shiftDate(selected, direction)
      : state.calendarMode === "week"
        ? shiftDate(selected, direction * 7)
        : shiftCalendarMonth(selected, direction);
    state.selectedDate = localDateString(shifted);
    state.calendarMonth = new Date(shifted.getFullYear(), shifted.getMonth(), 1);
    render();
  } else if (action === "calendar-mode") {
    state.calendarMode = button.dataset.mode;
    render();
  } else if (action === "calendar-today") {
    const today = new Date();
    state.calendarMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    state.selectedDate = localDateString(today);
    render();
  } else if (action === "select-calendar-date") {
    state.selectedDate = button.dataset.date;
    const selected = fromDateString(state.selectedDate);
    state.calendarMonth = new Date(selected.getFullYear(), selected.getMonth(), 1);
    render();
  } else if (action === "new-task-for-date") {
    state.selectedDate = button.dataset.date;
    state.modalTask = { status: "todo", task_date: button.dataset.date };
    render();
  } else if (action === "plan-day") {
    state.planModalDate = localDateString(new Date());
    state.planModalOpen = true;
    render();
  } else if (action === "close-plan-modal") {
    state.planModalOpen = false;
    state.error = "";
    render();
  } else if (action === "remove-from-day") {
    try {
      await removeDailyPlanItem(button.dataset.planId);
      render();
      showNotice("Убрали из плана на день");
    } catch (error) {
      console.error("Could not remove task from daily plan:", error);
      state.error = error.message || "Не удалось изменить план дня.";
      render();
    }
  } else if (action === "new-quadrant-task") {
    const flags = {
      do: { is_important: true, is_urgent: true },
      schedule: { is_important: true, is_urgent: false },
      delegate: { is_important: false, is_urgent: true },
      eliminate: { is_important: false, is_urgent: false },
    }[button.dataset.quadrant];
    state.modalTask = { status: "todo", ...(flags || {}) };
    render();
  } else if (action === "analytics-period") {
    state.analyticsPeriod = button.dataset.period;
    render();
  } else if (action === "start-focus") {
    await startFocusSession("focus");
  } else if (action === "start-short-break") {
    await startFocusSession("short_break");
  } else if (action === "start-long-break") {
    await startFocusSession("long_break");
  } else if (action === "pause-focus") {
    await pauseFocusSession();
  } else if (action === "finish-focus") {
    await finishFocusSession();
  } else if (action === "exit-focus") {
    await pauseFocusSession();
    state.view = "dashboard";
    render();
  } else if (action === "focus-complete-task") {
    const activeSession = state.focusSessions.find((item) => item.id === state.activeFocusSessionId);
    const task = state.tasks.find((item) => item.id === (state.focusTaskId || activeSession?.task_id));
    if (task) {
      await changeTask(task.id, { status: "completed", completed: true, completed_at: new Date().toISOString() });
      showNotice("Задача выполнена");
    }
  } else if (action === "read-notification") {
    try {
      await setNotificationRead(button.dataset.id);
      render();
    } catch (error) {
      console.error("Could not mark notification read:", error);
      state.error = "Не удалось обновить уведомление.";
      render();
    }
  } else if (action === "read-all-notifications") {
    try {
      await Promise.all(state.notifications.filter((item) => !item.read_at).map((item) => setNotificationRead(item.id)));
      render();
    } catch (error) {
      console.error("Could not mark notifications read:", error);
      state.error = "Не удалось обновить уведомления.";
      render();
    }
  } else if (action === "remove-category") {
    try {
      await removeCategory(button.dataset.id);
      render();
      showNotice("Категория удалена");
    } catch (error) {
      console.error("Could not remove category:", error);
      state.error = error.message || "Не удалось удалить категорию.";
      render();
    }
  } else if (action === "remove-tag") {
    try {
      await removeTag(button.dataset.id);
      render();
      showNotice("Тег удалён");
    } catch (error) {
      console.error("Could not remove tag:", error);
      state.error = error.message || "Не удалось удалить тег.";
      render();
    }
  } else if (action === "enable-notifications") {
    if (!("Notification" in window)) {
      state.error = "Этот браузер не поддерживает уведомления.";
      render();
    } else {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        state.preferences = normalizePreferences({
          ...state.preferences,
          notifications: { ...state.preferences.notifications, deadline_soon: true, overdue: true, task_time: true },
        });
        try {
          await persistPreferences();
        } catch (error) {
          console.error("Could not save notification preferences:", error);
        }
        showNotice("Уведомления включены");
      }
      else {
        state.error = "Разрешите уведомления в настройках браузера.";
        render();
      }
    }
  } else if (action === "new-task") {
    state.error = "";
    state.modalTask = state.view === "inbox" ? { status: "inbox", task_date: null } : { status: "todo" };
    render();
    document.querySelector("#task-title")?.focus();
  } else if (action === "edit-task") {
    const task = state.tasks.find((item) => item.id === button.dataset.id);
    if (!task) {
      state.error = "Не удалось найти выбранную задачу.";
      render();
      return;
    }
    state.error = "";
    state.modalTask = { ...task };
    render();
  } else if (action === "duplicate-task") {
    const task = state.tasks.find((item) => item.id === button.dataset.id);
    if (!task) return;
    state.modalTask = {
      ...task,
      id: null,
      title: `${task.title} (копия)`,
      status: "todo",
      completed: false,
      completed_at: null,
      archived_at: null,
      recurrence_id: null,
      recurrence_frequency: "",
      _tagIds: state.taskTags.filter((link) => link.task_id === task.id).map((link) => link.tag_id),
      _subtaskTitles: state.subtasks.filter((item) => item.task_id === task.id).sort((a, b) => a.position - b.position).map((item) => item.title),
    };
    render();
  } else if (action === "bulk-apply") {
    const status = document.querySelector("#bulk-status")?.value;
    const priority = document.querySelector("#bulk-priority")?.value;
    const changes = {};
    if (status) changes.status = status;
    if (priority) changes.priority = priority;
    if (!Object.keys(changes).length) {
      state.error = "Выберите статус или приоритет для изменения.";
      render();
      return;
    }
    try {
      await bulkUpdateTasks(changes);
      showNotice("Изменения применены");
    } catch (error) {
      console.error("Could not bulk update tasks:", error);
      state.error = error.message || "Не удалось изменить задачи.";
      render();
    }
  } else if (action === "bulk-archive") {
    try {
      await bulkUpdateTasks({ archived_at: new Date().toISOString() });
      showNotice("Задачи перемещены в архив");
    } catch (error) {
      console.error("Could not bulk archive tasks:", error);
      state.error = error.message || "Не удалось архивировать задачи.";
      render();
    }
  } else if (action === "bulk-clear") {
    state.selectedTaskIds = [];
    render();
  } else if (action === "close-modal") {
    state.modalTask = null;
    state.error = "";
    render();
  } else if (action === "toggle-task") {
    const task = state.tasks.find((item) => item.id === button.dataset.id);
    if (task) {
      const completing = task.status !== "completed";
      if (completing) state.lastCompletedTaskId = task.id;
      await changeTask(task.id, {
        status: completing ? "completed" : "todo",
        completed: completing,
        completed_at: completing ? new Date().toISOString() : null,
      });
      if (completing) {
        const todayTasks = state.tasks.filter((item) =>
          !item.archived_at &&
          item.task_date === localDateString(new Date()) &&
          item.status !== "inbox" &&
          item.status !== "cancelled");
        const finishedToday = todayTasks.length > 0 && todayTasks.every((item) => item.completed);
        showNotice(finishedToday ? "День закрыт. Отличная работа!" : "Есть! Ещё один шаг сделан.");
        if (finishedToday) celebrateToday();
        window.setTimeout(() => {
          if (state.lastCompletedTaskId === task.id) {
            state.lastCompletedTaskId = null;
            render();
          }
        }, 850);
      } else {
        showNotice("Вернули задачу в план.");
      }
    }
  } else if (action === "toggle-subtask") {
    try {
      await toggleSubtask(button.dataset.id);
      render();
    } catch (error) {
      console.error("Could not update subtask:", error);
      state.error = error.message || "Не удалось обновить подзадачу.";
      render();
    }
  } else if (action === "toggle-favorite" || action === "toggle-archive") {
    const task = state.tasks.find((item) => item.id === button.dataset.id);
    if (task) {
      if (action === "toggle-favorite") {
        await saveTaskAction(
          task,
          { is_favorite: !task.is_favorite },
          task.is_favorite ? "Убрано из избранного" : "Добавлено в избранное",
        );
      } else {
        const archivedAt = task.archived_at ? null : new Date().toISOString();
        await saveTaskAction(
          task,
          { archived_at: archivedAt },
          archivedAt ? "Задача перемещена в архив" : "Задача восстановлена",
        );
      }
    }
  } else if (action === "delete-task") {
    const taskId = button.dataset.id || state.modalTask?.id;
    if (state.tasks.some((item) => item.id === taskId)) {
      state.deleteConfirmTaskId = taskId;
      state.error = "";
      render();
    }
  } else if (action === "cancel-delete") {
    state.deleteConfirmTaskId = null;
    state.error = "";
    render();
  } else if (action === "confirm-delete") {
    const taskId = state.deleteConfirmTaskId;
    const task = state.tasks.find((item) => item.id === taskId);
    if (!task) return;
    state.busy = true;
    state.error = "";
    render();
    try {
      if (supabase) {
        if (task.recurrence_id) {
          const { error: recurrenceError } = await supabase.from("tasks").update({ recurrence_id: null }).eq("id", task.id);
          if (recurrenceError) throw recurrenceError;
        }
        const { error } = await supabase.from("tasks").delete().eq("id", task.id);
        if (error) throw error;
        state.tasks = state.tasks.filter((item) => item.id !== task.id);
      } else {
        saveDemoTasks(state.tasks.filter((item) => item.id !== task.id));
        state.taskTags = state.taskTags.filter((item) => item.task_id !== task.id);
        state.subtasks = state.subtasks.filter((item) => item.task_id !== task.id);
        state.dailyPlan = state.dailyPlan.filter((item) => item.task_id !== task.id);
        state.notifications = state.notifications.map((item) => item.task_id === task.id ? { ...item, task_id: null } : item);
        saveDemoCollection(DEMO_TASK_TAGS_KEY, state.taskTags, normalizeTaskTag);
        saveDemoCollection(DEMO_SUBTASKS_KEY, state.subtasks, normalizeSubtask);
        saveDemoCollection(DEMO_DAILY_PLAN_KEY, state.dailyPlan, normalizeDailyPlanItem);
        saveDemoCollection(DEMO_NOTIFICATIONS_KEY, state.notifications, normalizeNotification);
      }
      state.modalTask = null;
      state.deleteConfirmTaskId = null;
      state.error = "";
      showNotice("Задача удалена");
    } catch (error) {
      console.error("Could not delete task:", error);
      state.error = error.message || "Не удалось удалить задачу.";
    } finally {
      state.busy = false;
      render();
    }
  } else if (action === "toggle-theme") {
    setTheme(document.body.dataset.theme === "dark" ? "light" : "dark");
    try {
      await persistPreferences();
    } catch (error) {
      console.error("Could not save theme:", error);
    }
    render();
  } else if (action === "auth-switch") {
    state.authMode = state.authMode === "login" ? "signup" : "login";
    state.error = "";
    render();
  } else if (action === "logout" && supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Could not sign out:", error);
      state.error = "Не удалось выйти из аккаунта.";
    } else {
      if (state.calendarChannel) await supabase.removeChannel(state.calendarChannel);
      window.clearInterval(state.focusTimerHandle);
      state.focusTimerHandle = null;
      state.user = null;
      state.tasks = [];
      state.categories = [];
      state.tags = [];
      state.subtasks = [];
      state.taskTags = [];
      state.dailyPlan = [];
      state.recurrences = [];
      state.focusSessions = [];
      state.notifications = [];
      state.preferences = normalizePreferences(defaultPreferences);
      state.activeFocusSessionId = null;
      state.focusTaskId = null;
      state.focusRemainingSeconds = 0;
      state.selectedTaskIds = [];
      state.searchQuery = "";
      state.calendarChannel = null;
      setTheme(state.preferences.theme);
    }
    render();
  }
}

app.addEventListener("click", handleClick);

app.addEventListener("dragstart", (event) => {
  const draggable = event.target.closest("[data-drag-task]");
  if (!draggable || !event.dataTransfer) return;
  event.dataTransfer.setData("text/plain", draggable.dataset.dragTask);
  event.dataTransfer.effectAllowed = "move";
});

app.addEventListener("dragover", (event) => {
  const target = event.target.closest("[data-drop-quadrant], [data-drop-group], [data-drop-date]");
  if (!target) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
  target.classList.add("drop-target");
});

app.addEventListener("dragleave", (event) => {
  const target = event.target.closest(".drop-target");
  if (target && !target.contains(event.relatedTarget)) target.classList.remove("drop-target");
});

app.addEventListener("drop", async (event) => {
  const target = event.target.closest("[data-drop-quadrant], [data-drop-group], [data-drop-date]");
  if (!target || !event.dataTransfer) return;
  event.preventDefault();
  target.classList.remove("drop-target");
  const taskId = event.dataTransfer.getData("text/plain");
  if (!taskId) return;
  try {
    if (target.dataset.dropQuadrant) {
      const flags = {
        do: { is_important: true, is_urgent: true },
        schedule: { is_important: true, is_urgent: false },
        delegate: { is_important: false, is_urgent: true },
        eliminate: { is_important: false, is_urgent: false },
      }[target.dataset.dropQuadrant];
      if (flags) await changeTask(taskId, flags);
    } else if (target.dataset.dropGroup) {
      const item = state.dailyPlan.find((entry) => entry.task_id === taskId && entry.plan_date === localDateString(new Date()));
      if (item) await saveDailyPlan(taskId, item.plan_date, target.dataset.dropGroup, item.position);
      render();
    } else if (target.dataset.dropDate) {
      const task = state.tasks.find((item) => item.id === taskId);
      if (task) await changeTask(taskId, {
        task_date: target.dataset.dropDate,
        ...(task.status === "completed" ? {} : { status: "todo" }),
      });
      showNotice("Задача перенесена на выбранную дату");
    }
  } catch (error) {
    console.error("Could not move task:", error);
    state.error = error.message || "Не удалось переместить задачу.";
    render();
  }
});

app.addEventListener("change", async (event) => {
  const target = event.target;
  if (target instanceof HTMLInputElement && target.name === "plan_date" && state.planModalOpen) {
    state.planModalDate = target.value;
    render();
    return;
  }
  if (target instanceof HTMLInputElement && target.dataset.selectTask) {
    state.selectedTaskIds = target.checked
      ? [...new Set([...state.selectedTaskIds, target.dataset.selectTask])]
      : state.selectedTaskIds.filter((id) => id !== target.dataset.selectTask);
    render();
    return;
  }
  if (target instanceof HTMLSelectElement && target.id === "task-status-filter") {
    state.taskStatusFilter = target.value;
    render();
    return;
  }
  if (target instanceof HTMLSelectElement && target.id === "task-priority-filter") {
    state.taskPriorityFilter = target.value;
    render();
    return;
  }
  if (target instanceof HTMLSelectElement && target.id === "task-category-filter") {
    state.taskCategoryFilter = target.value;
    render();
    return;
  }
  if (target instanceof HTMLSelectElement && target.id === "task-sort") {
    state.taskSort = target.value;
    render();
    return;
  }
  if (target instanceof HTMLSelectElement && target.id === "focus-task-select") {
    state.focusTaskId = target.value || null;
    render();
    return;
  }
  if (target instanceof HTMLInputElement && target.dataset.action === "matrix-completed") {
    state.preferences = normalizePreferences({ ...state.preferences, showCompletedInMatrix: target.checked });
    try {
      await persistPreferences();
    } catch (error) {
      console.error("Could not save matrix preferences:", error);
    }
    render();
    return;
  }
  if (target instanceof HTMLSelectElement && target.dataset.action === "matrix-quadrant") {
    const flags = {
      do: { is_important: true, is_urgent: true },
      schedule: { is_important: true, is_urgent: false },
      delegate: { is_important: false, is_urgent: true },
      eliminate: { is_important: false, is_urgent: false },
    }[target.value];
    if (flags) await changeTask(target.dataset.taskId, flags);
    return;
  }
  if (target instanceof HTMLSelectElement && target.dataset.preference) {
    const key = target.dataset.preference;
    const value = key === "weekStartsOn" ? Number(target.value) : target.value;
    state.preferences = normalizePreferences({ ...state.preferences, [key]: value });
    if (key === "theme") setTheme(value);
    try {
      await persistPreferences();
    } catch (error) {
      console.error("Could not save preference:", error);
    }
    render();
    return;
  }
  if (target instanceof HTMLInputElement && target.dataset.preference) {
    const key = target.dataset.preference;
    const value = target.type === "checkbox" ? target.checked : Number(target.value);
    state.preferences = normalizePreferences({ ...state.preferences, [key]: value });
    try {
      await persistPreferences();
    } catch (error) {
      console.error("Could not save preference:", error);
    }
    render();
    return;
  }
  if (target instanceof HTMLInputElement && target.dataset.preferenceNotification) {
    const notifications = {
      ...state.preferences.notifications,
      [target.dataset.preferenceNotification]: target.checked,
    };
    state.preferences = normalizePreferences({ ...state.preferences, notifications });
    try {
      await persistPreferences();
    } catch (error) {
      console.error("Could not save notification preference:", error);
    }
    render();
  }
});

app.addEventListener("input", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement) || target.id !== "task-search") return;
  const selectionStart = target.selectionStart;
  const selectionEnd = target.selectionEnd;
  state.searchQuery = target.value;
  render();
  const nextInput = document.querySelector("#task-search");
  nextInput?.focus();
  if (nextInput instanceof HTMLInputElement && selectionStart !== null && selectionEnd !== null) {
    nextInput.setSelectionRange(selectionStart, selectionEnd);
  }
});

app.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!(event.target instanceof HTMLFormElement)) return;
  if (event.target.id === "auth-form") {
    await handleAuthSubmit(event.target);
    return;
  }
  if (event.target.id === "category-form") {
    const formData = new FormData(event.target);
    try {
      await createCategory(String(formData.get("name") || "").trim(), String(formData.get("color") || "#8b93ff"));
      render();
      showNotice("Категория добавлена");
    } catch (error) {
      console.error("Could not create category:", error);
      state.error = error.message || "Не удалось добавить категорию.";
      render();
    }
    return;
  }
  if (event.target.id === "tag-form") {
    const formData = new FormData(event.target);
    try {
      await createTag(String(formData.get("name") || "").trim());
      render();
      showNotice("Тег добавлен");
    } catch (error) {
      console.error("Could not create tag:", error);
      state.error = error.message || "Не удалось добавить тег.";
      render();
    }
    return;
  }
  if (event.target.id === "plan-day-form") {
    const formData = new FormData(event.target);
    const date = String(formData.get("plan_date") || "");
    const selectedIds = new Set(formData.getAll("task_ids").map(String));
    const existing = state.dailyPlan.filter((item) => item.plan_date === date);
    try {
      for (const item of existing) {
        if (!selectedIds.has(item.task_id)) await removeDailyPlanItem(item.id);
      }
      let position = 0;
      for (const taskId of selectedIds) {
        await saveDailyPlan(taskId, date, position < 3 ? "main" : "other", position);
        position += 1;
      }
      state.planModalOpen = false;
      render();
      showNotice("План дня сохранён");
    } catch (error) {
      console.error("Could not save daily plan:", error);
      state.error = error.message || "Не удалось сохранить план дня.";
      render();
    }
    return;
  }
  if (event.target.id === "inbox-form") {
    const formData = new FormData(event.target);
    const title = String(formData.get("title") || "").trim();
    if (!title) return;
    state.inboxDraft = title;
    state.busy = true;
    render();
    await persistTask({
      id: `local-${Date.now()}`,
      title,
      task_date: null,
      task_time: null,
      start_date: null,
      deadline_date: null,
      priority: "normal",
      notes: "",
      status: "inbox",
      completed: false,
      completed_at: null,
      is_important: false,
      is_urgent: false,
      is_favorite: false,
    });
    if (!state.error) state.inboxDraft = "";
    state.busy = false;
    render();
    return;
  }
  if (event.target.id === "task-form") {
    const formData = new FormData(event.target);
    const title = String(formData.get("title") || "").trim();
    const taskDate = String(formData.get("task_date") || "") || null;
    const status = String(formData.get("status") || "todo");
    if (!title || (!taskDate && !["inbox", "completed", "cancelled"].includes(status))) {
      const error = document.querySelector("#task-error");
      if (error) error.textContent = !title
        ? "Укажите название задачи."
        : "Укажите плановую дату или выберите статус «Входящие».";
      return;
    }
    const submittedTask = {
      ...(state.modalTask || {}),
      title,
      task_date: taskDate,
      task_time: String(formData.get("task_time") || ""),
      start_date: String(formData.get("start_date") || "") || null,
      deadline_date: String(formData.get("deadline_date") || "") || null,
      description: String(formData.get("description") || "").trim(),
      category_id: String(formData.get("category_id") || "") || null,
      estimated_minutes: String(formData.get("estimated_minutes") || "") ? Number(formData.get("estimated_minutes")) : null,
      priority: String(formData.get("priority") || "normal"),
      recurrence_frequency: String(formData.get("recurrence_frequency") || ""),
      _tagIds: formData.getAll("tag_ids").map(String),
      _subtaskTitles: String(formData.get("subtasks") || "").split(/\r?\n/).map((title) => title.trim()).filter(Boolean),
      status,
      notes: String(formData.get("notes") || "").trim(),
      completed: status === "completed",
      completed_at: status === "completed" ? state.modalTask?.completed_at || null : null,
      is_important: formData.has("is_important"),
      is_urgent: formData.has("is_urgent"),
      is_favorite: formData.has("is_favorite"),
    };
    state.modalTask = submittedTask;
    state.busy = true;
    render();
    await persistTask(submittedTask);
    state.busy = false;
    if (state.modalTask !== null) render();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && (state.modalTask !== null || state.deleteConfirmTaskId !== null || state.planModalOpen)) {
    if (state.deleteConfirmTaskId) state.deleteConfirmTaskId = null;
    else if (state.planModalOpen) state.planModalOpen = false;
    else state.modalTask = null;
    state.error = "";
    render();
  }
  const target = event.target;
  const isTyping = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
  if (!isTyping && (event.key === "/" || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k"))) {
    event.preventDefault();
    state.view = "all";
    render();
    document.querySelector("#task-search")?.focus();
    return;
  }
  if (!isTyping && event.key.toLowerCase() === "n" && (!supabase || state.user)) {
    state.modalTask = {};
    render();
    document.querySelector("#task-title")?.focus();
  }
});

function start() {
  if (!supabase) {
    try {
      state.tasks = loadDemoTasks().sort(compareTasks);
      loadDemoWorkspace();
    } catch (error) {
      console.error("Could not load local workspace:", error);
      state.error = "Не удалось загрузить локальное рабочее пространство. Проверьте сохранённые данные браузера.";
    }
    recoverFocusSession().catch((error) => {
      console.error("Could not recover local focus session:", error);
      state.error = "Не удалось восстановить сессию фокуса.";
    });
    runNotificationScan();
    setTheme(state.preferences.theme);
    render();
  } else {
    setTheme(state.preferences.theme);
    app.innerHTML = '<div class="loading-state"><span class="spinner"></span>Подключаем аккаунт…</div>';
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) throw error;
      state.user = data.session?.user || null;
      if (state.user) {
        return loadTasks().then(() => loadWorkspaceData()).then(() => recoverFocusSession()).then(() => {
          runNotificationScan();
          watchTasks();
        });
      }
      render();
    }).catch((error) => {
      console.error("Could not restore session:", error);
      state.error = "Не удалось восстановить сессию. Проверьте подключение к Supabase.";
      render();
    });
    supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user || null;
      if (nextUser?.id === state.user?.id) return;
      state.user = nextUser;
      if (state.user) {
        window.setTimeout(() => {
          loadTasks().then(() => loadWorkspaceData()).then(() => recoverFocusSession()).then(() => {
            runNotificationScan();
            watchTasks();
          }).catch((error) => {
            console.error("Could not load signed-in workspace:", error);
            state.error = "Не удалось загрузить рабочее пространство.";
            render();
          });
        }, 0);
      } else {
        window.clearInterval(state.focusTimerHandle);
        state.focusTimerHandle = null;
        state.tasks = [];
        state.categories = [];
        state.tags = [];
        state.subtasks = [];
        state.taskTags = [];
        state.dailyPlan = [];
        state.recurrences = [];
        state.focusSessions = [];
        state.notifications = [];
        state.preferences = normalizePreferences(defaultPreferences);
        state.activeFocusSessionId = null;
        state.focusRemainingSeconds = 0;
        state.selectedTaskIds = [];
        state.searchQuery = "";
        if (state.calendarChannel) supabase.removeChannel(state.calendarChannel);
        state.calendarChannel = null;
        setTheme(state.preferences.theme);
        render();
      }
    });
  }

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (event) => {
    if (state.preferences.theme === "system") {
      document.body.dataset.theme = event.matches ? "dark" : "light";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", event.matches ? "#0b0d12" : "#f4f5f9");
    }
  });
  state.notificationTimerHandle = window.setInterval(runNotificationScan, 60000);

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.error("Could not register service worker:", error);
    });
  }
}

start();
