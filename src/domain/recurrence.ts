import { formatDateOnly, parseDateOnly } from "./date.ts";

export type RecurrenceFrequency = "daily" | "weekly" | "monthly" | "yearly" | "custom";

export interface RecurrenceRule {
  frequency: RecurrenceFrequency;
  interval_count: number;
  weekdays: number[];
  ends_on: string | null;
  month_day?: number | null;
  year_month?: number | null;
}

function addMonths(date: Date, count: number, day: number): Date {
  const monthStart = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1));
  const lastDay = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 0)).getUTCDate();
  monthStart.setUTCDate(Math.min(day, lastDay));
  return monthStart;
}

export function getNextOccurrenceDate(currentDate: string, rule: RecurrenceRule): string | null {
  if (!Number.isInteger(rule.interval_count) || rule.interval_count < 1 || rule.interval_count > 365) {
    throw new Error("Invalid recurrence interval.");
  }
  if (rule.month_day !== undefined && rule.month_day !== null && (!Number.isInteger(rule.month_day) || rule.month_day < 1 || rule.month_day > 31)) {
    throw new Error("Invalid recurrence day of month.");
  }
  if (rule.year_month !== undefined && rule.year_month !== null && (!Number.isInteger(rule.year_month) || rule.year_month < 1 || rule.year_month > 12)) {
    throw new Error("Invalid recurrence month.");
  }
  const current = parseDateOnly(currentDate);
  const next = new Date(current);

  if (rule.frequency === "daily" || rule.frequency === "custom") {
    next.setUTCDate(next.getUTCDate() + rule.interval_count);
  } else if (rule.frequency === "weekly") {
    if (rule.weekdays.length === 0) {
      next.setUTCDate(next.getUTCDate() + rule.interval_count * 7);
    } else {
      if (rule.weekdays.some((day) => !Number.isInteger(day) || day < 1 || day > 7)) {
        throw new Error("Invalid recurrence weekdays.");
      }
      const currentWeekStart = new Date(current);
      currentWeekStart.setUTCDate(currentWeekStart.getUTCDate() - ((currentWeekStart.getUTCDay() + 6) % 7));
      for (let offset = 1; offset <= rule.interval_count * 7; offset += 1) {
        const candidate = new Date(current);
        candidate.setUTCDate(candidate.getUTCDate() + offset);
        const candidateWeekStart = new Date(candidate);
        candidateWeekStart.setUTCDate(candidateWeekStart.getUTCDate() - ((candidateWeekStart.getUTCDay() + 6) % 7));
        const weeksFromStart = Math.round((candidateWeekStart.getTime() - currentWeekStart.getTime()) / 604800000);
        const isoWeekday = candidate.getUTCDay() || 7;
        if (weeksFromStart % rule.interval_count === 0 && rule.weekdays.includes(isoWeekday)) {
          next.setTime(candidate.getTime());
          break;
        }
      }
    }
  } else if (rule.frequency === "monthly") {
    next.setTime(addMonths(current, rule.interval_count, rule.month_day || current.getUTCDate()).getTime());
  } else if (rule.frequency === "yearly") {
    const targetMonth = (rule.year_month || current.getUTCMonth() + 1) - 1;
    const targetYear = current.getUTCFullYear() + rule.interval_count;
    const firstOfMonth = new Date(Date.UTC(targetYear, targetMonth, 1));
    const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
    firstOfMonth.setUTCDate(Math.min(rule.month_day || current.getUTCDate(), lastDay));
    next.setTime(firstOfMonth.getTime());
  }

  const result = formatDateOnly(next);
  return rule.ends_on && result > rule.ends_on ? null : result;
}
