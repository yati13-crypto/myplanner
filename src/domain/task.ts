import { isValidDateOnly } from "./date.ts";

export const taskStatuses = [
  "todo",
  "in_progress",
  "completed",
] as const;

export type TaskStatus = (typeof taskStatuses)[number];
export type TaskPriority = "low" | "normal" | "high" | "critical";

export interface Task {
  id: string;
  user_id?: string;
  title: string;
  description: string;
  task_date: string | null;
  task_time: string | null;
  start_date: string | null;
  deadline_date: string | null;
  deadline_time: string | null;
  occurrence_date: string | null;
  category_id: string | null;
  recurrence_id: string | null;
  estimated_minutes: number | null;
  priority: TaskPriority;
  notes: string;
  status: TaskStatus;
  completed: boolean;
  completed_at: string | null;
  archived_at: string | null;
  is_important: boolean;
  is_urgent: boolean;
  is_favorite: boolean;
  created_at?: string;
  updated_at?: string;
}

const prioritySet = new Set<string>(["low", "normal", "high", "critical"]);
const statusSet = new Set<string>(taskStatuses);

function normalizeStatus(value: unknown): TaskStatus {
  if (value === undefined) return "todo";
  if (typeof value !== "string") throw new Error("Invalid task status.");
  if (isTaskStatus(value)) return value;
  if (value === "inbox" || value === "postponed" || value === "cancelled") return "todo";
  throw new Error("Invalid task status.");
}

function isTaskStatus(value: string): value is TaskStatus {
  return statusSet.has(value);
}

function isTaskPriority(value: unknown): value is TaskPriority {
  return typeof value === "string" && prioritySet.has(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalDate(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !isValidDateOnly(value)) {
    throw new Error(`Invalid task ${field}.`);
  }
  return value;
}

function optionalTime(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value)) {
    throw new Error("Invalid task time.");
  }
  return value.slice(0, 5);
}

function optionalTimestamp(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
    throw new Error(`Invalid task ${field}.`);
  }
  return value;
}

function optionalBoolean(value: unknown, field: string): boolean {
  if (value === undefined) return false;
  if (typeof value !== "boolean") throw new Error(`Invalid task ${field}.`);
  return value;
}

function optionalText(value: unknown, field: string, maximumLength: number): string {
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > maximumLength) {
    throw new Error(`Invalid task ${field}.`);
  }
  return value;
}

function optionalId(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new Error(`Invalid task ${field}.`);
  return value;
}

function optionalPositiveInteger(value: unknown, field: string): number | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 100000) {
    throw new Error(`Invalid task ${field}.`);
  }
  return value;
}

export function normalizeTask(value: unknown): Task {
  if (!isRecord(value)) throw new Error("Invalid task record.");

  const id = typeof value.id === "string" ? value.id : "";
  const title = typeof value.title === "string" ? value.title.trim() : "";
  if (!id || !title || title.length > 240) throw new Error("Invalid task identity or title.");

  const taskDate = optionalDate(value.task_date, "date");
  const rawStatus = normalizeStatus(value.status);

  const completed = optionalBoolean(value.completed, "completion");
  const status: TaskStatus = rawStatus === "todo" && completed ? "completed" : rawStatus;
  const priority = value.priority === undefined ? "normal" : value.priority;
  if (!isTaskPriority(priority)) throw new Error("Invalid task priority.");
  const notes = value.notes === undefined ? "" : value.notes;
  if (typeof notes !== "string") throw new Error("Invalid task notes.");
  const userId = value.user_id;
  if (userId !== undefined && typeof userId !== "string") throw new Error("Invalid task owner.");

  return {
    id,
    ...(typeof userId === "string" ? { user_id: userId } : {}),
    title,
    description: optionalText(value.description, "description", 5000),
    task_date: taskDate,
    task_time: optionalTime(value.task_time),
    start_date: optionalDate(value.start_date, "start date"),
    deadline_date: optionalDate(value.deadline_date, "deadline"),
    deadline_time: optionalTime(value.deadline_time),
    occurrence_date: optionalDate(value.occurrence_date, "occurrence date"),
    category_id: optionalId(value.category_id, "category"),
    recurrence_id: optionalId(value.recurrence_id, "recurrence"),
    estimated_minutes: optionalPositiveInteger(value.estimated_minutes, "estimate"),
    priority,
    notes,
    status,
    completed: status === "completed",
    completed_at: status === "completed" ? optionalTimestamp(value.completed_at, "completion timestamp") : null,
    archived_at: optionalTimestamp(value.archived_at, "archive timestamp"),
    is_important: optionalBoolean(value.is_important, "importance"),
    is_urgent: optionalBoolean(value.is_urgent, "urgency"),
    is_favorite: optionalBoolean(value.is_favorite, "favorite flag"),
    ...(typeof value.created_at === "string" ? { created_at: value.created_at } : {}),
    ...(typeof value.updated_at === "string" ? { updated_at: value.updated_at } : {}),
  };
}
