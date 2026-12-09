import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateAnalytics } from "../src/domain/analytics.ts";
import { getEisenhowerQuadrant, getUrgencyFromDeadline } from "../src/domain/eisenhower.ts";
import { normalizePreferences } from "../src/domain/preferences.ts";
import { getNextOccurrenceDate } from "../src/domain/recurrence.ts";
import { normalizeDailyPlanItem, normalizeFocusSession, normalizeRecurrence, normalizeTaskTag } from "../src/domain/workspace.ts";

describe("productivity domain", () => {
  it("maps importance and urgency independently to Eisenhower quadrants", () => {
    assert.equal(getEisenhowerQuadrant({ is_important: true, is_urgent: true }), "do");
    assert.equal(getEisenhowerQuadrant({ is_important: true, is_urgent: false }), "schedule");
    assert.equal(getEisenhowerQuadrant({ is_important: false, is_urgent: true }), "delegate");
    assert.equal(getEisenhowerQuadrant({ is_important: false, is_urgent: false }), "eliminate");
    assert.equal(getUrgencyFromDeadline("2026-12-10", "2026-12-09", 2), true);
    assert.equal(getUrgencyFromDeadline("2026-12-20", "2026-12-09", 2), false);
  });

  it("calculates calendar-safe recurrence dates and honors the end date", () => {
    assert.equal(getNextOccurrenceDate("2026-12-09", {
      frequency: "daily", interval_count: 1, weekdays: [], ends_on: null,
    }), "2026-12-10");
    assert.equal(getNextOccurrenceDate("2026-12-11", {
      frequency: "weekly", interval_count: 1, weekdays: [1, 5], ends_on: null,
    }), "2026-12-14");
    assert.equal(getNextOccurrenceDate("2026-01-31", {
      frequency: "monthly", interval_count: 1, weekdays: [], ends_on: null, month_day: 31,
    }), "2026-02-28");
    assert.equal(getNextOccurrenceDate("2024-02-29", {
      frequency: "yearly", interval_count: 1, weekdays: [], ends_on: null, month_day: 29, year_month: 2,
    }), "2025-02-28");
    assert.equal(getNextOccurrenceDate("2026-12-09", {
      frequency: "daily", interval_count: 1, weekdays: [], ends_on: "2026-12-09",
    }), null);
  });

  it("calculates analytics from completed tasks and completed focus sessions only", () => {
    const report = calculateAnalytics([
      {
        status: "completed", completed_at: "2026-12-09T08:00:00.000Z",
        task_date: "2026-12-09", deadline_date: null, archived_at: null,
        is_important: true, is_urgent: true, category_id: "work",
      },
      {
        status: "todo", completed_at: null,
        task_date: "2026-12-09", deadline_date: "2026-12-08", archived_at: null,
        is_important: false, is_urgent: true, category_id: null,
      },
      {
        status: "todo", completed_at: null,
        task_date: "2026-12-09", deadline_date: null, archived_at: "2026-12-09T09:00:00.000Z",
        is_important: false, is_urgent: false, category_id: null,
      },
    ], [
      { started_at: "2026-12-09T08:00:00.000Z", active_seconds: 1500, status: "completed" },
      { started_at: "2026-12-09T09:00:00.000Z", active_seconds: 600, status: "interrupted" },
    ], "2026-12-09", "2026-12-15", "2026-12-09");

    assert.equal(report.completedTaskCount, 1);
    assert.equal(report.overdueTaskCount, 1);
    assert.equal(report.activeTaskCount, 1);
    assert.equal(report.averageCompletedPerDay, 0.1);
    assert.equal(report.focusSeconds, 1500);
    assert.equal(report.byCategory.work, 1);
  });

  it("normalizes persisted settings and clamps numeric preferences", () => {
    const settings = normalizePreferences({
      theme: "system",
      weekStartsOn: 8,
      urgencyThresholdDays: -4,
      pomodoroMinutes: 45,
      notifications: { overdue: false },
    });

    assert.equal(settings.theme, "system");
    assert.equal(settings.weekStartsOn, 6);
    assert.equal(settings.urgencyThresholdDays, 0);
    assert.equal(settings.pomodoroMinutes, 45);
    assert.equal(settings.notifications.overdue, false);
    assert.equal(settings.notifications.task_time, true);
    assert.equal(normalizePreferences({ theme: "dark-pink" }).theme, "dark-pink");
    assert.equal(normalizePreferences({ theme: "light-pink" }).theme, "light-pink");
    assert.equal(normalizePreferences({ timeZone: "Invalid/Zone" }).timeZone, normalizePreferences({}).timeZone);
  });

  it("validates recurring schedules, daily plan groups, and focus records", () => {
    assert.equal(normalizeRecurrence({
      id: "repeat-1", frequency: "weekly", interval_count: 2, weekdays: [1, 3], enabled: true,
    }).interval_count, 2);
    assert.throws(() => normalizeRecurrence({
      id: "repeat-2", frequency: "weekly", weekdays: [8],
    }), /Invalid recurrence weekdays/);
    assert.equal(normalizeDailyPlanItem({
      id: "plan-1", task_id: "task-1", plan_date: "2026-12-09", group_name: "main",
    }).group_name, "main");
    assert.throws(() => normalizeDailyPlanItem({
      id: "plan-2", task_id: "task-1", plan_date: "2026-02-30",
    }), /Invalid daily plan date/);
    assert.equal(normalizeFocusSession({
      id: "focus-1", task_id: "task-1", task_title: "Работа",
      started_at: "2026-12-09T08:00:00.000Z", active_seconds: 900, status: "paused",
    }).active_seconds, 900);
  });

  it("validates task-to-tag links before persisting associations", () => {
    assert.deepEqual(normalizeTaskTag({ task_id: "task-1", tag_id: "tag-1" }), {
      task_id: "task-1",
      tag_id: "tag-1",
    });
    assert.throws(() => normalizeTaskTag({ task_id: "task-1" }), /Invalid tag id/);
  });
});
