import { isValidDateOnly } from "./date.ts";
import type { RecurrenceFrequency } from "./recurrence.ts";

export interface Category {
  id: string;
  user_id?: string;
  name: string;
  color: string;
  position: number;
}

export interface Tag {
  id: string;
  user_id?: string;
  name: string;
}

export interface TaskSubtask {
  id: string;
  task_id: string;
  title: string;
  completed: boolean;
  position: number;
}

export interface TaskTag {
  task_id: string;
  tag_id: string;
}

export interface DailyPlanItem {
  id: string;
  task_id: string;
  plan_date: string;
  group_name: "main" | "other" | "done";
  position: number;
}

export interface DailyTaskTemplate {
  id: string;
  user_id?: string;
  title: string;
  duration_minutes: number;
  created_at?: string;
  updated_at?: string;
}

export type PlannedActivityType = "task" | "daily" | "event";

export interface PlannedActivity {
  id: string;
  user_id?: string;
  plan_date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  activity_type: PlannedActivityType;
  task_id: string | null;
  template_id: string | null;
  title_snapshot: string;
  duration_minutes: number;
  completed: boolean;
  completed_at: string | null;
  color: string;
  description: string;
  recurrence_id: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface TaskRecurrence {
  id: string;
  frequency: RecurrenceFrequency;
  interval_count: number;
  weekdays: number[];
  month_day: number | null;
  year_month: number | null;
  ends_on: string | null;
  enabled: boolean;
}

export interface FocusSession {
  id: string;
  task_id: string | null;
  task_title: string;
  started_at: string;
  last_resumed_at: string | null;
  last_heartbeat_at: string | null;
  ended_at: string | null;
  active_seconds: number;
  status: "running" | "paused" | "completed" | "interrupted";
  session_type: "focus" | "short_break" | "long_break";
}

export interface AppNotification {
  id: string;
  task_id: string | null;
  type: "deadline_soon" | "overdue" | "task_time" | "task_completed" | "daily_plan";
  title: string;
  scheduled_at: string;
  delivered_at: string | null;
  read_at: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, maximum: number, field: string): string {
  if (typeof value !== "string" || !value.trim() || value.length > maximum) {
    throw new Error(`Invalid ${field}.`);
  }
  return value.trim();
}

function nullableString(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new Error(`Invalid ${field}.`);
  return value;
}

function requiredId(value: unknown, field: string): string {
  return requiredString(value, 120, field);
}

function optionalOwner(value: unknown): { user_id?: string } {
  if (value === undefined) return {};
  return { user_id: requiredId(value, "owner") };
}

function position(value: unknown): number {
  if (value === undefined) return 0;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) throw new Error("Invalid position.");
  return value;
}

function isRecurrenceFrequency(value: unknown): value is RecurrenceFrequency {
  return value === "daily" || value === "weekly" || value === "monthly" || value === "yearly" || value === "custom";
}

function isSessionStatus(value: unknown): value is FocusSession["status"] {
  return value === "running" || value === "paused" || value === "completed" || value === "interrupted";
}

function isSessionType(value: unknown): value is FocusSession["session_type"] {
  return value === "focus" || value === "short_break" || value === "long_break";
}

function isNotificationType(value: unknown): value is AppNotification["type"] {
  return value === "deadline_soon" || value === "overdue" || value === "task_time" ||
    value === "task_completed" || value === "daily_plan";
}

export function normalizeCategory(value: unknown): Category {
  if (!isRecord(value)) throw new Error("Invalid category record.");
  const color = value.color === undefined ? "#8b93ff" : value.color;
  if (typeof color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(color)) throw new Error("Invalid category color.");
  return {
    id: requiredId(value.id, "category id"),
    ...optionalOwner(value.user_id),
    name: requiredString(value.name, 60, "category name"),
    color,
    position: position(value.position),
  };
}

export function normalizeTag(value: unknown): Tag {
  if (!isRecord(value)) throw new Error("Invalid tag record.");
  return {
    id: requiredId(value.id, "tag id"),
    ...optionalOwner(value.user_id),
    name: requiredString(value.name, 40, "tag name"),
  };
}

export function normalizeSubtask(value: unknown): TaskSubtask {
  if (!isRecord(value)) throw new Error("Invalid subtask record.");
  if (typeof value.completed !== "boolean" && value.completed !== undefined) throw new Error("Invalid subtask completion.");
  return {
    id: requiredId(value.id, "subtask id"),
    task_id: requiredId(value.task_id, "task id"),
    title: requiredString(value.title, 160, "subtask title"),
    completed: value.completed === true,
    position: position(value.position),
  };
}

export function normalizeTaskTag(value: unknown): TaskTag {
  if (!isRecord(value)) throw new Error("Invalid task tag record.");
  return {
    task_id: requiredId(value.task_id, "task id"),
    tag_id: requiredId(value.tag_id, "tag id"),
  };
}

export function normalizeDailyPlanItem(value: unknown): DailyPlanItem {
  if (!isRecord(value)) throw new Error("Invalid daily plan item.");
  const group = value.group_name === undefined ? "other" : value.group_name;
  if (group !== "main" && group !== "other" && group !== "done") throw new Error("Invalid daily plan group.");
  if (typeof value.plan_date !== "string" || !isValidDateOnly(value.plan_date)) throw new Error("Invalid daily plan date.");
  return {
    id: requiredId(value.id, "plan item id"),
    task_id: requiredId(value.task_id, "task id"),
    plan_date: value.plan_date,
    group_name: group,
    position: position(value.position),
  };
}

export function normalizeDailyTaskTemplate(value: unknown): DailyTaskTemplate {
  if (!isRecord(value)) throw new Error("Invalid daily task template.");
  const duration = value.duration_minutes;
  if (typeof duration !== "number" || !Number.isInteger(duration) || duration < 1 || duration > 1440) {
    throw new Error("Invalid daily task duration.");
  }
  return {
    id: requiredId(value.id, "daily task template id"),
    ...optionalOwner(value.user_id),
    title: requiredString(value.title, 240, "daily task title"),
    duration_minutes: duration,
    ...(typeof value.created_at === "string" ? { created_at: value.created_at } : {}),
    ...(typeof value.updated_at === "string" ? { updated_at: value.updated_at } : {}),
  };
}

export function normalizePlannedActivity(value: unknown): PlannedActivity {
  if (!isRecord(value)) throw new Error("Invalid planned activity.");
  const activityType = value.activity_type;
  if (activityType !== "task" && activityType !== "daily" && activityType !== "event") {
    throw new Error("Invalid planned activity type.");
  }
  if (typeof value.plan_date !== "string" || !isValidDateOnly(value.plan_date)) {
    throw new Error("Invalid planned activity date.");
  }
  const endDate = value.end_date === undefined || value.end_date === null || value.end_date === ""
    ? value.plan_date
    : value.end_date;
  if (typeof endDate !== "string" || !isValidDateOnly(endDate)) {
    throw new Error("Invalid planned activity end date.");
  }
  if (endDate < value.plan_date) throw new Error("Invalid planned activity date range.");
  const startTime = requiredString(value.start_time, 8, "planned activity start");
  const endTime = requiredString(value.end_time, 8, "planned activity end");
  if (!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(startTime) ||
      !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(endTime)) {
    throw new Error("Invalid planned activity time.");
  }
  const duration = value.duration_minutes;
  if (typeof duration !== "number" || !Number.isInteger(duration) || duration < 1 || duration > 1440) {
    throw new Error("Invalid planned activity duration.");
  }
  const color = typeof value.color === "string" ? value.color : "#9299ff";
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw new Error("Invalid planned activity color.");
  return {
    id: requiredId(value.id, "planned activity id"),
    ...optionalOwner(value.user_id),
    plan_date: value.plan_date,
    end_date: endDate,
    start_time: startTime.slice(0, 5),
    end_time: endTime.slice(0, 5),
    activity_type: activityType,
    task_id: nullableString(value.task_id, "planned task id"),
    template_id: nullableString(value.template_id, "planned template id"),
    title_snapshot: requiredString(value.title_snapshot, 240, "planned activity title"),
    duration_minutes: duration,
    completed: value.completed === true,
    completed_at: nullableString(value.completed_at, "planned activity completion"),
    color,
    description: typeof value.description === "string" ? value.description : "",
    recurrence_id: nullableString(value.recurrence_id, "planned activity recurrence"),
  };
}

export function normalizeRecurrence(value: unknown): TaskRecurrence {
  if (!isRecord(value)) throw new Error("Invalid recurrence record.");
  const frequency = value.frequency;
  if (!isRecurrenceFrequency(frequency)) throw new Error("Invalid recurrence frequency.");
  const interval = value.interval_count === undefined ? 1 : value.interval_count;
  const weekdays = value.weekdays === undefined ? [] : value.weekdays;
  if (typeof interval !== "number" || !Number.isInteger(interval) || interval < 1 || interval > 365) {
    throw new Error("Invalid recurrence interval.");
  }
  if (!Array.isArray(weekdays) || weekdays.some((day) => typeof day !== "number" || !Number.isInteger(day) || day < 1 || day > 7)) {
    throw new Error("Invalid recurrence weekdays.");
  }
  const monthDay = value.month_day ?? null;
  const yearMonth = value.year_month ?? null;
  if (monthDay !== null && (typeof monthDay !== "number" || !Number.isInteger(monthDay) || monthDay < 1 || monthDay > 31)) {
    throw new Error("Invalid recurrence month day.");
  }
  if (yearMonth !== null && (typeof yearMonth !== "number" || !Number.isInteger(yearMonth) || yearMonth < 1 || yearMonth > 12)) {
    throw new Error("Invalid recurrence month.");
  }
  const endsOn = nullableString(value.ends_on, "recurrence end date");
  if (endsOn !== null && !isValidDateOnly(endsOn)) throw new Error("Invalid recurrence end date.");
  if (typeof value.enabled !== "boolean" && value.enabled !== undefined) throw new Error("Invalid recurrence enabled flag.");

  return {
    id: requiredId(value.id, "recurrence id"),
    frequency,
    interval_count: interval,
    weekdays: [...weekdays],
    month_day: monthDay,
    year_month: yearMonth,
    ends_on: endsOn,
    enabled: value.enabled !== false,
  };
}

export function normalizeFocusSession(value: unknown): FocusSession {
  if (!isRecord(value)) throw new Error("Invalid focus session.");
  const status = value.status === undefined ? "running" : value.status;
  const sessionType = value.session_type === undefined ? "focus" : value.session_type;
  const seconds = value.active_seconds === undefined ? 0 : value.active_seconds;
  if (!isSessionStatus(status)) throw new Error("Invalid focus session status.");
  if (!isSessionType(sessionType)) throw new Error("Invalid focus session type.");
  if (typeof seconds !== "number" || !Number.isInteger(seconds) || seconds < 0) throw new Error("Invalid focus duration.");
  const startedAt = requiredString(value.started_at, 40, "focus start time");
  if (Number.isNaN(Date.parse(startedAt))) throw new Error("Invalid focus start time.");
  return {
    id: requiredId(value.id, "focus session id"),
    task_id: nullableString(value.task_id, "focus task id"),
    task_title: requiredString(value.task_title, 240, "focus task title"),
    started_at: startedAt,
    last_resumed_at: nullableString(value.last_resumed_at, "focus resume time"),
    last_heartbeat_at: nullableString(value.last_heartbeat_at, "focus heartbeat"),
    ended_at: nullableString(value.ended_at, "focus end time"),
    active_seconds: seconds,
    status,
    session_type: sessionType,
  };
}

export function normalizeNotification(value: unknown): AppNotification {
  if (!isRecord(value)) throw new Error("Invalid notification record.");
  const type = value.type;
  if (!isNotificationType(type)) throw new Error("Invalid notification type.");
  const scheduledAt = requiredString(value.scheduled_at, 40, "notification time");
  if (Number.isNaN(Date.parse(scheduledAt))) throw new Error("Invalid notification time.");
  return {
    id: requiredId(value.id, "notification id"),
    task_id: nullableString(value.task_id, "notification task id"),
    type,
    title: requiredString(value.title, 240, "notification title"),
    scheduled_at: scheduledAt,
    delivered_at: nullableString(value.delivered_at, "notification delivery time"),
    read_at: nullableString(value.read_at, "notification read time"),
  };
}
