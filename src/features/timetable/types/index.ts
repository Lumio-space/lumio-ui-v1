export const TIMETABLE_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
] as const;

export type TimetableDay = (typeof TIMETABLE_DAYS)[number];

export type TimetableTone = 'indigo' | 'purple' | 'gold' | 'green' | 'blue';

export interface TimetablePeriodEntry {
  id: string;
  day: TimetableDay;
  time: string;
  subject: string;
  teacher?: string;
  room?: string;
  className?: string;
  tone?: TimetableTone;
}

export function normalizeTimetableDay(raw?: string): TimetableDay | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  const match = TIMETABLE_DAYS.find(
    (day) =>
      day.toLowerCase() === cleaned ||
      day.slice(0, 3).toLowerCase() === cleaned
  );
  return match ?? null;
}
