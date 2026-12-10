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
