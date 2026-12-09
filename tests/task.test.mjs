import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeTask } from "../src/domain/task.ts";

describe("normalizeTask", () => {
  it("maps legacy completion data and preserves existing task fields", () => {
    const task = normalizeTask({
      id: "legacy-1",
      title: "Старое дело",
      task_date: "2026-12-09",
      task_time: "09:30:00",
      priority: "high",
      notes: "Сохранённая заметка",
      completed: true,
    });

    assert.equal(task.status, "completed");
    assert.equal(task.completed, true);
    assert.equal(task.task_time, "09:30");
    assert.equal(task.notes, "Сохранённая заметка");
    assert.equal(task.completed_at, null);
    assert.equal(task.archived_at, null);
    assert.equal(task.description, "");
    assert.equal(task.estimated_minutes, null);
  });

  it("treats a new undated legacy task as Inbox", () => {
    const task = normalizeTask({
      id: "local-1",
      title: "Записать идею",
      task_date: null,
      completed: false,
    });

    assert.equal(task.status, "inbox");
    assert.equal(task.task_date, null);
    assert.equal(task.priority, "normal");
    assert.equal(task.is_important, false);
  });

  it("rejects invalid dates and statuses instead of silently accepting them", () => {
    const base = { id: "task-1", title: "Проверка", task_date: null };
    assert.throws(() => normalizeTask({ ...base, task_date: "2026-02-30" }), /Invalid task date/);
    assert.throws(() => normalizeTask({ ...base, status: "unknown" }), /Invalid task status/);
  });

  it("preserves archive timestamps and rejects malformed values", () => {
    const base = { id: "task-1", title: "Архивная задача", task_date: null };
    const archived = normalizeTask({ ...base, archived_at: "2026-12-09T08:00:00.000Z" });

    assert.equal(archived.archived_at, "2026-12-09T08:00:00.000Z");
    assert.throws(() => normalizeTask({ ...base, archived_at: "not-a-date" }), /Invalid task archive timestamp/);
  });
});
