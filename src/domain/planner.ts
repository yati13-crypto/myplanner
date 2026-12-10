export interface TimeRange {
  startTime: string;
  endTime: string;
}

export function timeToMinutes(time: string): number {
  if (time === "24:00") return 24 * 60;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) throw new Error("Invalid time.");
  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutesToTime(minutes: number): string {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 24 * 60) throw new Error("Invalid minute count.");
  if (minutes === 24 * 60) return "24:00";
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function addMinutes(time: string, duration: number): string {
  return minutesToTime(Math.min(24 * 60, timeToMinutes(time) + duration));
}

export function overlaps(left: TimeRange, right: TimeRange): boolean {
  return timeToMinutes(left.startTime) < timeToMinutes(right.endTime) &&
    timeToMinutes(right.startTime) < timeToMinutes(left.endTime);
}

export function findFreeRanges(ranges: TimeRange[], dayStart = "06:00", dayEnd = "24:00"): TimeRange[] {
  const start = timeToMinutes(dayStart);
  const end = timeToMinutes(dayEnd);
  const occupied = ranges
    .map((range) => ({
      startTime: minutesToTime(Math.max(start, timeToMinutes(range.startTime))),
      endTime: minutesToTime(Math.min(end, timeToMinutes(range.endTime))),
    }))
    .filter((range) => timeToMinutes(range.startTime) < timeToMinutes(range.endTime))
    .sort((left, right) => timeToMinutes(left.startTime) - timeToMinutes(right.startTime));
  const free: TimeRange[] = [];
  let cursor = start;
  for (const range of occupied) {
    const rangeStart = timeToMinutes(range.startTime);
    if (rangeStart > cursor) {
      free.push({ startTime: minutesToTime(cursor), endTime: minutesToTime(rangeStart) });
    }
    cursor = Math.max(cursor, timeToMinutes(range.endTime));
  }
  if (cursor < end) free.push({ startTime: minutesToTime(cursor), endTime: minutesToTime(end) });
  return free;
}

export function occurrenceMatchesDate(
  startDate: string,
  targetDate: string,
  rule: {
    frequency: "daily" | "weekly" | "monthly" | "yearly" | "custom";
    interval_count: number;
    weekdays: number[];
    month_day: number | null;
    year_month: number | null;
    ends_on: string | null;
  },
): boolean {
  if (targetDate < startDate) return false;
  if (rule.ends_on && targetDate > rule.ends_on) return false;
  const [startYear = 0, startMonth = 1, startDay = 1] = startDate.split("-").map(Number);
  const [targetYear = 0, targetMonth = 1, targetDay = 1] = targetDate.split("-").map(Number);
  const start = new Date(startYear, startMonth - 1, startDay);
  const target = new Date(targetYear, targetMonth - 1, targetDay);
  if (rule.frequency === "daily" || rule.frequency === "custom") {
    const diff = Math.round((Date.UTC(targetYear, targetMonth - 1, targetDay) - Date.UTC(startYear, startMonth - 1, startDay)) / 86400000);
    return diff % rule.interval_count === 0;
  }
  if (rule.frequency === "weekly") {
    if (rule.weekdays.length) {
      const diffDays = Math.round((Date.UTC(targetYear, targetMonth - 1, targetDay) - Date.UTC(startYear, startMonth - 1, startDay)) / 86400000);
      const weekDiff = Math.floor(diffDays / 7);
      const weekday = target.getDay() || 7;
      return weekDiff % rule.interval_count === 0 && rule.weekdays.includes(weekday);
    }
    const diffDays = Math.round((Date.UTC(targetYear, targetMonth - 1, targetDay) - Date.UTC(startYear, startMonth - 1, startDay)) / 86400000);
    return diffDays >= 0 && diffDays % (rule.interval_count * 7) === 0;
  }
  if (rule.frequency === "monthly") {
    const monthDiff = (targetYear - startYear) * 12 + targetMonth - startMonth;
    return monthDiff >= 0 && monthDiff % rule.interval_count === 0 &&
      targetDay === (rule.month_day || startDay);
  }
  const month = rule.year_month || startMonth;
  const day = rule.month_day || startDay;
  const yearDiff = targetYear - startYear;
  return yearDiff >= 0 && yearDiff % rule.interval_count === 0 &&
    targetMonth === month && targetDay === day;
}
