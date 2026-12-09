export interface AnalyticsTask {
  status: string;
  completed_at: string | null;
  task_date: string | null;
  deadline_date: string | null;
  archived_at: string | null;
  is_important: boolean;
  is_urgent: boolean;
  category_id: string | null;
}

export interface AnalyticsFocusSession {
  started_at: string;
  active_seconds: number;
  status: string;
}

export function calculateAnalytics(
  tasks: AnalyticsTask[],
  sessions: AnalyticsFocusSession[],
  startDate: string,
  endDate: string,
  today: string,
) {
  const activeTasks = tasks.filter((task) =>
    !task.archived_at && task.status !== "cancelled" && task.status !== "inbox");
  const completed = tasks.filter((task) =>
    task.status === "completed" &&
    task.completed_at !== null &&
    task.completed_at.slice(0, 10) >= startDate &&
    task.completed_at.slice(0, 10) <= endDate);
  const overdue = activeTasks.filter((task) =>
    task.status !== "completed" && task.deadline_date !== null && task.deadline_date < today);
  const focusSessions = sessions.filter((session) =>
    session.status === "completed" &&
    session.started_at.slice(0, 10) >= startDate &&
    session.started_at.slice(0, 10) <= endDate);
  const periodDays = Math.max(1, Math.floor(
    (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86400000,
  ) + 1);

  return {
    activeTaskCount: activeTasks.filter((task) => task.status !== "completed").length,
    completedTaskCount: completed.length,
    overdueTaskCount: overdue.length,
    averageCompletedPerDay: Math.round((completed.length / periodDays) * 10) / 10,
    focusSeconds: focusSessions.reduce((total, session) => total + session.active_seconds, 0),
    completedByDate: completed.reduce<Record<string, number>>((counts, task) => {
      const date = task.completed_at?.slice(0, 10);
      if (date) counts[date] = (counts[date] || 0) + 1;
      return counts;
    }, {}),
    byQuadrant: activeTasks.reduce<Record<string, number>>((counts, task) => {
      const key = `${task.is_important ? "important" : "not_important"}_${task.is_urgent ? "urgent" : "not_urgent"}`;
      counts[key] = (counts[key] || 0) + 1;
      return counts;
    }, {}),
    byCategory: activeTasks.reduce<Record<string, number>>((counts, task) => {
      const key = task.category_id || "uncategorized";
      counts[key] = (counts[key] || 0) + 1;
      return counts;
    }, {}),
  };
}
