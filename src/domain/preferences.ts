export type ThemePreference = "dark" | "light" | "dark-pink" | "light-pink" | "system";

export interface UserPreferences {
  theme: ThemePreference;
  timeZone: string;
  weekStartsOn: number;
  urgencyThresholdDays: number;
  pomodoroMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakEvery: number;
  showCompletedInMatrix: boolean;
  notifications: {
    deadline_soon: boolean;
    overdue: boolean;
    task_time: boolean;
    task_completed: boolean;
    daily_plan: boolean;
  };
}

export const defaultPreferences: UserPreferences = {
  theme: "system",
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  weekStartsOn: 1,
  urgencyThresholdDays: 2,
  pomodoroMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakEvery: 4,
  showCompletedInMatrix: false,
  notifications: {
    deadline_soon: true,
    overdue: true,
    task_time: true,
    task_completed: false,
    daily_plan: true,
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function boundedInteger(value: unknown, fallback: number, minimum: number, maximum: number): number {
  return typeof value === "number" && Number.isInteger(value)
    ? Math.max(minimum, Math.min(maximum, value))
    : fallback;
}

function validTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 100) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch (error) {
    if (error instanceof RangeError) return false;
    throw error;
  }
}

export function normalizePreferences(value: unknown): UserPreferences {
  if (!isRecord(value)) return { ...defaultPreferences, notifications: { ...defaultPreferences.notifications } };
  const notifications = isRecord(value.notifications) ? value.notifications : {};

  return {
    theme: value.theme === "light" || value.theme === "dark" || value.theme === "dark-pink" || value.theme === "light-pink" || value.theme === "system"
      ? value.theme
      : defaultPreferences.theme,
    timeZone: validTimeZone(value.timeZone) ? value.timeZone : defaultPreferences.timeZone,
    weekStartsOn: boundedInteger(value.weekStartsOn, defaultPreferences.weekStartsOn, 0, 6),
    urgencyThresholdDays: boundedInteger(value.urgencyThresholdDays, defaultPreferences.urgencyThresholdDays, 0, 30),
    pomodoroMinutes: boundedInteger(value.pomodoroMinutes, defaultPreferences.pomodoroMinutes, 1, 120),
    shortBreakMinutes: boundedInteger(value.shortBreakMinutes, defaultPreferences.shortBreakMinutes, 1, 60),
    longBreakMinutes: boundedInteger(value.longBreakMinutes, defaultPreferences.longBreakMinutes, 1, 120),
    longBreakEvery: boundedInteger(value.longBreakEvery, defaultPreferences.longBreakEvery, 2, 8),
    showCompletedInMatrix: typeof value.showCompletedInMatrix === "boolean" ? value.showCompletedInMatrix : defaultPreferences.showCompletedInMatrix,
    notifications: {
      deadline_soon: typeof notifications.deadline_soon === "boolean" ? notifications.deadline_soon : defaultPreferences.notifications.deadline_soon,
      overdue: typeof notifications.overdue === "boolean" ? notifications.overdue : defaultPreferences.notifications.overdue,
      task_time: typeof notifications.task_time === "boolean" ? notifications.task_time : defaultPreferences.notifications.task_time,
      task_completed: typeof notifications.task_completed === "boolean" ? notifications.task_completed : defaultPreferences.notifications.task_completed,
      daily_plan: typeof notifications.daily_plan === "boolean" ? notifications.daily_plan : defaultPreferences.notifications.daily_plan,
    },
  };
}
