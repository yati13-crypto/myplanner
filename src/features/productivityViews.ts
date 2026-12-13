import { calculateAnalytics } from "../domain/analytics.ts";
import { compareTaskImportance, eisenhowerQuadrants, getEisenhowerQuadrant, type EisenhowerQuadrant } from "../domain/eisenhower.ts";
import type { Task } from "../domain/task.ts";
import type { DailyPlanItem, FocusSession } from "../domain/workspace.ts";

interface ViewHelpers {
  escapeHtml(value: unknown): string;
  icon(name: string): string;
  renderTaskCard(task: Task): string;
}

function localDate(date: string): Date {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function dateLabel(date: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("ru-RU", options).format(localDate(date));
}

function addDays(date: string, count: number): string {
  const next = localDate(date);
  next.setDate(next.getDate() + count);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
}

function plural(number: number, one: string, few: string, many: string): string {
  const mod10 = number % 10;
  const mod100 = number % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function statCard(label: string, value: number | string, detail: string, tone: string, iconMarkup = ""): string {
  return `<article class="dashboard-stat ${tone}">
    ${iconMarkup ? `<span class="dashboard-stat-icon" aria-hidden="true">${iconMarkup}</span>` : ""}
    <span class="dashboard-stat-value">${value}</span>
    <span class="dashboard-stat-label">${label}</span>
    <span class="dashboard-stat-detail">${detail}</span>
  </article>`;
}

export function renderDashboard(
  tasks: Task[],
  dailyPlan: DailyPlanItem[],
  today: string,
  helpers: ViewHelpers,
  now = new Date(),
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
): string {
  const active = tasks.filter((task) => !task.archived_at && task.status !== "completed");
  const byCompletion = (a: Task, b: Task): number =>
    Number(a.status === "completed") - Number(b.status === "completed");
  const isDoneToday = (task: Task): boolean =>
    task.status === "completed" && task.completed_at?.slice(0, 10) === today;
  const todays = tasks
    .filter((task) => !task.archived_at)
    .filter((task) => task.task_date === today || task.deadline_date === today || isDoneToday(task))
    .sort(byCompletion);
  const overdue = active.filter((task) => task.deadline_date !== null && task.deadline_date < today);
  const completedToday = tasks.filter((task) => task.status === "completed" && task.completed_at?.slice(0, 10) === today).length;
  const weekStart = addDays(today, -((localDate(today).getDay() + 6) % 7));
  const weekEnd = addDays(weekStart, 6);
  const completedThisWeek = tasks.filter((task) =>
    task.status === "completed" &&
    task.completed_at !== null &&
    task.completed_at.slice(0, 10) >= weekStart &&
    task.completed_at.slice(0, 10) <= weekEnd).length;
  const greeting = now.getHours() < 12 ? "Доброе утро" : now.getHours() < 18 ? "Добрый день" : "Добрый вечер";
  const dateText = new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long" }).format(now);
  const clockText = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone }).format(now);
  const plannedMainIds = new Set(dailyPlan
    .filter((item) => item.plan_date === today && item.group_name === "main")
    .map((item) => item.task_id));
  const mainTasks = [...tasks]
    .filter((task) => !task.archived_at)
    .filter((task) => task.status !== "completed" || plannedMainIds.has(task.id) ||
      task.task_date === today || task.deadline_date === today || isDoneToday(task))
    .sort(compareTaskImportance)
    .filter((task) => plannedMainIds.has(task.id) || task.is_important || task.is_urgent)
    .sort(byCompletion)
    .slice(0, 3);
  const shownMain = mainTasks.length ? mainTasks : [...todays].sort(compareTaskImportance).sort(byCompletion).slice(0, 3);
  const upcoming = tasks
    .filter((task) => !task.archived_at)
    .filter((task) => task.task_date && task.task_date > today && task.task_date <= addDays(today, 7))
    .sort((a, b) => (a.task_date || "").localeCompare(b.task_date || ""));
  const upcomingGroups = new Map<string, Task[]>();
  for (const task of upcoming) {
    const date = task.task_date || "";
    if (!upcomingGroups.has(date)) upcomingGroups.set(date, []);
    upcomingGroups.get(date)?.push(task);
  }
  const upcomingMarkup = [...upcomingGroups.entries()].map(([date, group]) =>
    `<section class="upcoming-group">
      <h3>${helpers.escapeHtml(dateLabel(date, { weekday: "short", day: "numeric", month: "short" }))}</h3>
      <div class="upcoming-group-list">${group.map(helpers.renderTaskCard).join("")}</div>
    </section>`).join("");
  const doneTasks = tasks
    .filter((task) => !task.archived_at && task.status === "completed")
    .sort((a, b) => (b.completed_at || b.task_date || "").localeCompare(a.completed_at || a.task_date || ""));
  const doneVisible = doneTasks.slice(0, 6);
  const doneRest = doneTasks.slice(6);
  const doneMarkup = doneTasks.length
    ? `<div class="task-list">${doneVisible.map(helpers.renderTaskCard).join("")}</div>${doneRest.length
      ? `<details class="done-more"><summary>Показать ещё ${doneRest.length}</summary><div class="task-list">${doneRest.map(helpers.renderTaskCard).join("")}</div></details>`
      : ""}`
    : `<p class="empty-copy">Выполненные задачи появятся здесь.</p>`;
  const todayMarkup = todays.length
    ? `<div class="task-list">${todays.map(helpers.renderTaskCard).join("")}</div>`
    : `<div class="empty-state dashboard-empty"><p class="empty-title">Сегодня свободно</p><p class="empty-copy">Можно запланировать первую задачу или отдохнуть.</p></div>`;

  return `<section class="dashboard-welcome">
      <div><p class="eyebrow">${helpers.escapeHtml(dateText)}</p><h2>${greeting}!</h2><p class="dashboard-subtitle">Вот что важно на сегодня <span class="dashboard-live-time"><span class="live-time-indicator" aria-hidden="true"></span><time class="dashboard-clock" data-live-clock>${clockText}</time></span></p></div>
      <button class="primary-button" type="button" data-action="new-task">${helpers.icon("plus")}Новая задача</button>
    </section>
    <section class="dashboard-stats" aria-label="Сводка продуктивности">
      ${statCard("Активные", active.length, "не завершены", "accent", helpers.icon("sparkle"))}
      ${statCard("Сегодня", completedToday, "выполнено", "green", helpers.icon("check"))}
      ${statCard("Просрочено", overdue.length, "требуют внимания", "red", helpers.icon("flame"))}
      ${statCard("За неделю", completedThisWeek, "задач выполнено", "amber", helpers.icon("chart"))}
    </section>
    <div class="dashboard-grid">
      <section class="dashboard-panel dashboard-today">
        <div class="dashboard-panel-heading"><div><p class="eyebrow">Рабочий список</p><h2>Сегодня</h2></div><button class="quiet-button" type="button" data-action="navigate" data-view="my-day">План дня</button></div>
        ${todayMarkup}
      </section>
      <section class="dashboard-panel dashboard-main">
        <div class="dashboard-panel-heading"><div><p class="eyebrow">Фокус</p><h2>Главное на сегодня</h2></div><button class="quiet-button" type="button" data-action="navigate" data-view="matrix">Матрица</button></div>
        ${shownMain.length ? `<div class="task-list">${shownMain.map(helpers.renderTaskCard).join("")}</div>` : `<p class="empty-copy">Отметьте важные задачи или добавьте их в план дня.</p>`}
      </section>
      <section class="dashboard-panel dashboard-upcoming">
        <div class="dashboard-panel-heading"><div><p class="eyebrow">Следующие 7 дней</p><h2>Дальше по плану</h2></div><button class="quiet-button" type="button" data-action="navigate" data-view="calendar">Календарь</button></div>
        ${upcomingMarkup || `<p class="empty-copy">На ближайшую неделю задач нет.</p>`}
      </section>
      <section class="dashboard-panel dashboard-done">
        <div class="dashboard-panel-heading"><div><p class="eyebrow">Готово</p><h2>Выполнено <span class="count-pill">${doneTasks.length}</span></h2></div></div>
        ${doneMarkup}
      </section>
    </div>`;
}

export function renderEisenhowerMatrix(
  tasks: Task[],
  showCompleted: boolean,
  helpers: ViewHelpers,
): string {
  const active = tasks.filter((task) =>
    !task.archived_at &&
    (showCompleted || task.status !== "completed"));
  const importantCount = active.filter((task) => task.is_important).length;
  const urgentCount = active.filter((task) => task.is_urgent).length;
  const quadrants = (Object.keys(eisenhowerQuadrants) as EisenhowerQuadrant[]).map((key) => {
    const definition = eisenhowerQuadrants[key];
    const group = active.filter((task) => getEisenhowerQuadrant(task) === key);
    const cards = group.map((task) => {
      const deadline = task.deadline_date
        ? `<span class="matrix-deadline">${helpers.escapeHtml(dateLabel(task.deadline_date, { day: "numeric", month: "short" }))}</span>`
        : "";
      return `<article class="matrix-task" draggable="true" data-drag-task="${helpers.escapeHtml(task.id)}">
        <button class="task-check${task.completed ? " done" : ""}" type="button" data-action="toggle-task" data-id="${helpers.escapeHtml(task.id)}" aria-label="${task.completed ? "Вернуть задачу в план" : "Отметить выполненной"}" aria-pressed="${task.completed}">${task.completed ? helpers.icon("check") : ""}</button>
        <button class="matrix-task-main" type="button" data-action="edit-task" data-id="${helpers.escapeHtml(task.id)}" aria-label="Изменить задачу «${helpers.escapeHtml(task.title)}»"><p>${helpers.escapeHtml(task.title)}</p><div>${deadline}</div></button>
      </article>`;
    }).join("");
    return `<section class="quadrant quadrant-${key}" data-drop-quadrant="${key}">
      <header><span class="quadrant-numeral">${definition.numeral}</span><div><h2>${definition.title}</h2><p>${definition.description}</p></div><span class="quadrant-count">${group.length}</span></header>
      <div class="quadrant-tasks">${cards || `<p class="quadrant-empty">Нет задач</p>`}</div>
      <button class="quadrant-add" type="button" data-action="new-quadrant-task" data-quadrant="${key}">${helpers.icon("plus")}Добавить задачу</button>
    </section>`;
  }).join("");

  return `<section class="matrix-intro">
      <div><p class="eyebrow">Без лишних списков</p><h2>Сначала важное, затем срочное</h2><p>Перетащите задачу в нужное поле или выберите поле при редактировании.</p></div>
      <div class="matrix-stats"><span>${active.length} активных</span><span>${importantCount} важных</span><span>${urgentCount} срочных</span></div>
      <label class="matrix-completed"><input type="checkbox" data-action="matrix-completed" ${showCompleted ? "checked" : ""} /> Показывать выполненные</label>
    </section>
    <div class="eisenhower-grid">${quadrants}</div>`;
}

export function renderMyDay(
  tasks: Task[],
  plan: DailyPlanItem[],
  today: string,
  helpers: ViewHelpers,
): string {
  const taskMap = new Map(tasks.map((task) => [task.id, task]));
  const entries = plan
    .filter((item) => item.plan_date === today)
    .sort((a, b) => a.position - b.position)
    .map((item) => ({ item, task: taskMap.get(item.task_id) }))
    .filter((entry): entry is { item: DailyPlanItem; task: Task } =>
      entry.task !== undefined && !entry.task.archived_at);
  const activeEntries = entries.filter(({ task }) => task.status !== "completed");
  const completedCount = entries.filter(({ task }) => task.status === "completed").length;
  const groups = [
    { key: "main", title: "Главное", entries: activeEntries.filter(({ item }) => item.group_name === "main") },
    { key: "other", title: "Остальные задачи", entries: activeEntries.filter(({ item }) => item.group_name !== "main") },
    { key: "done", title: "Завершённые", entries: entries.filter(({ task }) => task.status === "completed") },
  ];
  const groupMarkup = groups.map(({ key, title, entries: group }) =>
    `<section class="day-plan-group" data-drop-group="${key}">
      <header><h2>${title}</h2><span>${group.length}</span></header>
      <div class="day-plan-list">${group.length ? group.map(({ item, task }) =>
        `<div class="day-plan-row" data-drag-task="${helpers.escapeHtml(task.id)}" draggable="true">
          ${helpers.renderTaskCard(task)}
          <button class="plan-remove" type="button" data-action="remove-from-day" data-plan-id="${helpers.escapeHtml(item.id)}" aria-label="Убрать из плана на сегодня" title="Убрать из плана">${helpers.icon("close")}</button>
        </div>`).join("") : `<p class="empty-copy">Перетащите сюда задачу или добавьте её через планирование дня.</p>`}</div>
    </section>`).join("");

  return `<section class="my-day-heading">
      <div><p class="eyebrow">${helpers.escapeHtml(dateLabel(today, { weekday: "long", day: "numeric", month: "long" }))}</p><h2>План на сегодня</h2><p>${activeEntries.length} ${plural(activeEntries.length, "задача", "задачи", "задач")} осталось · ${completedCount} завершено</p></div>
      <button class="primary-button" type="button" data-action="plan-day">${helpers.icon("plus")}Спланировать день</button>
    </section>
    <div class="day-plan-progress"><span style="width:${entries.length ? Math.round((completedCount / entries.length) * 100) : 0}%"></span></div>
    <div class="my-day-groups">${groupMarkup}</div>`;
}

function formatDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return hours ? `${hours} ч ${minutes} мин` : `${minutes} мин`;
}

export function renderAnalyticsView(
  tasks: Task[],
  sessions: FocusSession[],
  startDate: string,
  endDate: string,
  today: string,
  categories: Array<{ id: string; name: string }>,
  helpers: ViewHelpers,
): string {
  const report = calculateAnalytics(
    tasks,
    sessions,
    startDate,
    endDate,
    today,
  );
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  const completionEntries = Object.entries(report.completedByDate).sort(([a], [b]) => a.localeCompare(b));
  const maximum = Math.max(1, ...completionEntries.map(([, count]) => count));
  const chart = completionEntries.length
    ? `<div class="analytics-bars" role="img" aria-label="Выполненные задачи по дням">${completionEntries.map(([date, count]) =>
      `<div class="analytics-bar-column"><span>${count}</span><div style="height:${Math.max(6, Math.round((count / maximum) * 100))}%"></div><small>${helpers.escapeHtml(dateLabel(date, { day: "numeric", month: "short" }))}</small></div>`).join("")}</div>`
    : `<p class="empty-copy">За выбранный период завершённых задач пока нет.</p>`;
  const quadrantEntries = Object.entries(report.byQuadrant);
  const quadrantMarkup = quadrantEntries.length
    ? quadrantEntries.map(([key, count]) => `<div class="analytics-breakdown-row"><span>${key.replaceAll("_", " ")}</span><strong>${count}</strong></div>`).join("")
    : `<p class="empty-copy">Нет активных задач для распределения.</p>`;
  const categoryMarkup = Object.entries(report.byCategory).map(([id, count]) =>
    `<div class="analytics-breakdown-row"><span>${helpers.escapeHtml(categoryNames.get(id) || (id === "uncategorized" ? "Без категории" : id))}</span><strong>${count}</strong></div>`).join("");

  return `<section class="analytics-heading"><div><p class="eyebrow">Только реальные записи</p><h2>Продуктивность</h2><p>${helpers.escapeHtml(dateLabel(startDate, { day: "numeric", month: "short" }))} — ${helpers.escapeHtml(dateLabel(endDate, { day: "numeric", month: "short", year: "numeric" }))}</p></div>
      <div class="analytics-periods" role="group" aria-label="Период аналитики">
        <button class="quiet-button" type="button" data-action="analytics-period" data-period="week">Неделя</button>
        <button class="quiet-button" type="button" data-action="analytics-period" data-period="month">Месяц</button>
        <button class="quiet-button" type="button" data-action="analytics-period" data-period="year">Год</button>
      </div>
    </section>
    <section class="dashboard-stats analytics-stats">
      ${statCard("Выполнено", report.completedTaskCount, "за выбранный период", "green")}
      ${statCard("В среднем", report.averageCompletedPerDay, "задач в день", "accent")}
      ${statCard("Просрочено", report.overdueTaskCount, "активных задач", "red")}
      ${statCard("Фокус", formatDuration(report.focusSeconds), "завершённые сессии", "amber")}
    </section>
    <div class="analytics-grid">
      <section class="dashboard-panel"><div class="dashboard-panel-heading"><h2>Выполнено по дням</h2></div>${chart}</section>
      <section class="dashboard-panel"><div class="dashboard-panel-heading"><h2>По квадрантам</h2></div>${quadrantMarkup}</section>
      <section class="dashboard-panel"><div class="dashboard-panel-heading"><h2>По категориям</h2></div>${categoryMarkup || `<p class="empty-copy">Категории пока не заданы.</p>`}</section>
    </div>`;
}

export function renderFocusMode(
  task: Task | undefined,
  session: FocusSession | null,
  remainingSeconds: number,
  todayFocusSeconds: number,
  todaySessions: number,
  suggestLongBreak: boolean,
  helpers: ViewHelpers,
  plan?: { estimatedMinutes: number; focusMinutes: number; shortBreakMinutes: number; longBreakMinutes: number; longBreakEvery: number },
): string {
  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;
  const timer = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  const running = session?.status === "running";
  const timeline = plan && plan.estimatedMinutes > 30
    ? (() => {
      const steps: string[] = [];
      let workRemaining = plan.estimatedMinutes;
      let focusCount = 0;
      while (workRemaining > 0) {
        const workMinutes = Math.min(plan.focusMinutes, workRemaining);
        steps.push(`<li class="focus-timeline-work"><span class="focus-timeline-dot"></span><div><strong>Фокус · ${workMinutes} мин</strong><small>${focusCount ? "Продолжаем работу" : "Начало задачи"}</small></div></li>`);
        workRemaining -= workMinutes;
        focusCount += 1;
        if (workRemaining > 0) {
          const isLongBreak = focusCount % plan.longBreakEvery === 0;
          const breakMinutes = isLongBreak ? plan.longBreakMinutes : plan.shortBreakMinutes;
          steps.push(`<li class="focus-timeline-break"><span class="focus-timeline-dot"></span><div><strong>${isLongBreak ? "Длинный" : "Короткий"} перерыв · ${breakMinutes} мин</strong><small>Отдохните и возвращайтесь</small></div></li>`);
        }
      }
      return `<section class="focus-timeline"><div class="focus-timeline-heading"><span class="eyebrow">План работы</span><strong>${plan.estimatedMinutes} мин</strong></div><ol>${steps.join("")}</ol></section>`;
    })()
    : "";

  return `<section class="focus-screen">
      <p class="eyebrow">${session?.session_type === "short_break" ? "Короткий перерыв" : session?.session_type === "long_break" ? "Длинный перерыв" : "Сессия концентрации"}</p>
      <h2>${helpers.escapeHtml(task?.title || session?.task_title || "Выберите задачу")}</h2>
      <p class="focus-description">${helpers.escapeHtml(task?.description || "Уберите отвлекающие факторы и сосредоточьтесь на одном шаге.")}</p>
      <div class="focus-timer" aria-live="polite">${timer}</div>
      <div class="focus-controls">
        ${running
          ? `<button class="quiet-button" type="button" data-action="pause-focus">${helpers.icon("close")}Пауза</button>`
          : `<button class="primary-button" type="button" data-action="start-focus">${helpers.icon("sparkle")}${session ? "Продолжить" : "Начать фокус"}</button>`}
        ${session ? `<button class="quiet-button" type="button" data-action="finish-focus">Завершить сессию</button>` : ""}
        ${!session ? `<button class="quiet-button" type="button" data-action="start-short-break">Короткий перерыв</button><button class="${suggestLongBreak ? "primary-button" : "quiet-button"}" type="button" data-action="start-long-break">${suggestLongBreak ? "Пора на длинный перерыв" : "Длинный перерыв"}</button>` : ""}
        ${task && !session ? `<button class="quiet-button" type="button" data-action="focus-complete-task">Завершить задачу</button>` : ""}
      </div>
      ${timeline}
      <div class="focus-stats"><span>Сегодня в фокусе: ${formatDuration(todayFocusSeconds)}</span><span>${todaySessions} ${plural(todaySessions, "сессия", "сессии", "сессий")}</span></div>
    </section>`;
}
