export type EisenhowerQuadrant = "do" | "schedule" | "delegate" | "eliminate";

export interface PrioritizableTask {
  is_important: boolean;
  is_urgent: boolean;
  deadline_date: string | null;
  priority: "low" | "normal" | "high" | "critical";
}

export const eisenhowerQuadrants: Record<EisenhowerQuadrant, {
  numeral: string;
  title: string;
  description: string;
}> = {
  do: {
    numeral: "I",
    title: "Сделать сейчас",
    description: "Срочные и важные задачи",
  },
  schedule: {
    numeral: "II",
    title: "Запланировать",
    description: "Важные, но несрочные задачи",
  },
  delegate: {
    numeral: "III",
    title: "Делегировать",
    description: "Срочные, но менее важные задачи",
  },
  eliminate: {
    numeral: "IV",
    title: "Исключить",
    description: "Несрочные и неважные задачи",
  },
};

export function getEisenhowerQuadrant(task: Pick<PrioritizableTask, "is_important" | "is_urgent">): EisenhowerQuadrant {
  if (task.is_important) return task.is_urgent ? "do" : "schedule";
  return task.is_urgent ? "delegate" : "eliminate";
}

export function getUrgencyFromDeadline(deadline: string | null, today: string, thresholdDays: number): boolean {
  if (!deadline) return false;
  const deadlineTime = Date.parse(`${deadline}T00:00:00Z`);
  const todayTime = Date.parse(`${today}T00:00:00Z`);
  return Number.isFinite(deadlineTime) &&
    Number.isFinite(todayTime) &&
    deadlineTime - todayTime <= Math.max(0, thresholdDays) * 86400000;
}

export function compareTaskImportance(a: PrioritizableTask, b: PrioritizableTask): number {
  const quadrantOrder: Record<EisenhowerQuadrant, number> = {
    do: 0,
    schedule: 1,
    delegate: 2,
    eliminate: 3,
  };
  const quadrantDiff = quadrantOrder[getEisenhowerQuadrant(a)] - quadrantOrder[getEisenhowerQuadrant(b)];
  if (quadrantDiff) return quadrantDiff;
  const priorityOrder = { critical: 0, high: 1, normal: 2, low: 3 };
  return priorityOrder[a.priority] - priorityOrder[b.priority];
}
