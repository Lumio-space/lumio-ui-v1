'use client';

import { useState, useMemo } from 'react';
import { CalendarDaysIcon, MapPinIcon, UserIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/shared/Badge';
import { PortalStateCard } from '@/components/shared/PortalStateCard';
import { cn } from '@/lib/utils';
import {
  TIMETABLE_DAYS,
  type TimetableDay,
  type TimetablePeriodEntry,
  type TimetableTone,
} from '../types';

const TONE_BG: Record<TimetableTone, string> = {
  indigo: 'border-indigo-200 bg-indigo-50 text-indigo-900',
  purple: 'border-purple-200 bg-purple-50 text-purple-900',
  gold: 'border-gold-200 bg-gold-50 text-amber-900',
  green: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  blue: 'border-sky-200 bg-sky-50 text-sky-900',
};

const TONE_BAR: Record<TimetableTone, string> = {
  indigo: 'bg-indigo-700',
  purple: 'bg-purple-500',
  gold: 'bg-gold-400',
  green: 'bg-emerald-500',
  blue: 'bg-sky-500',
};

const TONE_ORDER: TimetableTone[] = ['indigo', 'purple', 'blue', 'gold', 'green'];

export interface WeeklyTimetableGridProps {
  entries: TimetablePeriodEntry[];
  emptyTitle?: string;
  emptyDescription?: string;
  emptyVariant?: 'empty' | 'unavailable';
  emptyBadgeLabel?: string;
  readOnly?: boolean;
}

/**
 * Responsive read-only Monday-to-Friday weekly timetable grid.
 * Renders only verified time slots and period entries. When no schedule
 * entries exist, preserves the Monday–Friday weekly frame with a clear
 * empty or unavailable state rather than synthesizing fake slots.
 */
export function WeeklyTimetableGrid({
  entries,
  emptyTitle = 'No timetable periods available',
  emptyDescription = 'No scheduled periods are currently available to display.',
  emptyVariant = 'unavailable',
  emptyBadgeLabel = 'Unavailable',
  readOnly = true,
}: WeeklyTimetableGridProps) {
  const [selectedDay, setSelectedDay] = useState<TimetableDay>('Monday');

  const timeSlots = useMemo(() => {
    const seen = new Set<string>();
    const slots: string[] = [];
    for (const entry of entries) {
      if (entry.time && !seen.has(entry.time)) {
        seen.add(entry.time);
        slots.push(entry.time);
      }
    }
    return slots.sort((a, b) => a.localeCompare(b));
  }, [entries]);

  const entryLookup = useMemo(() => {
    const map = new Map<string, TimetablePeriodEntry[]>();
    for (const entry of entries) {
      const key = `${entry.day}::${entry.time}`;
      const existing = map.get(key);
      if (existing) {
        existing.push(entry);
      } else {
        map.set(key, [entry]);
      }
    }
    return map;
  }, [entries]);

  const mobileDayEntries = useMemo(
    () =>
      entries
        .filter((entry) => entry.day === selectedDay)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [entries, selectedDay]
  );

  if (entries.length === 0) {
    return (
      <Card className="overflow-hidden border-slate-100 bg-white">
        {/* Monday–Friday weekly header structure */}
        <div
          className="grid grid-cols-5 border-b border-slate-100 bg-slate-50/70"
          aria-label="Monday to Friday weekly timetable days"
        >
          {TIMETABLE_DAYS.map((day) => (
            <div
              key={day}
              className="border-r border-slate-100 px-2 py-3 text-center text-xs font-bold text-slate-600 last:border-r-0 sm:text-sm"
            >
              <span className="hidden sm:inline">{day}</span>
              <span className="sm:hidden">{day.slice(0, 3)}</span>
            </div>
          ))}
        </div>

        <div className="p-6">
          <PortalStateCard
            variant={emptyVariant}
            badgeLabel={emptyVariant === 'unavailable' ? emptyBadgeLabel : undefined}
            icon={<CalendarDaysIcon className="h-6 w-6" aria-hidden="true" />}
            title={emptyTitle}
            description={emptyDescription}
            className="shadow-none"
          />
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {readOnly && (
        <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-2 text-xs text-slate-600">
          <span>Read-only weekly schedule (Monday – Friday)</span>
          <Badge tone="slate">Read-only</Badge>
        </div>
      )}

      {/* Mobile Day Selector & Vertical Schedule */}
      <div className="space-y-3 md:hidden">
        <div
          className="grid grid-cols-5 gap-1.5 rounded-xl border border-slate-200 bg-white p-1"
          role="tablist"
          aria-label="Select weekday"
        >
          {TIMETABLE_DAYS.map((day) => {
            const active = day === selectedDay;
            return (
              <button
                key={day}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={day}
                onClick={() => setSelectedDay(day)}
                className={cn(
                  'rounded-lg py-2 text-xs font-bold transition-colors',
                  active
                    ? 'bg-indigo-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-50'
                )}
              >
                {day.slice(0, 3)}
              </button>
            );
          })}
        </div>

        <Card className="border-slate-100 bg-white p-4">
          {mobileDayEntries.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No periods scheduled for {selectedDay}.
            </p>
          ) : (
            <div className="space-y-2.5">
              {mobileDayEntries.map((entry, idx) => {
                const tone = entry.tone || TONE_ORDER[idx % TONE_ORDER.length];
                return (
                  <div
                    key={entry.id}
                    className={cn(
                      'relative overflow-hidden rounded-xl border p-3 pl-4',
                      TONE_BG[tone]
                    )}
                  >
                    <span
                      className={cn(
                        'absolute inset-y-0 left-0 w-1',
                        TONE_BAR[tone]
                      )}
                    />
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold">{entry.subject}</p>
                      <span className="shrink-0 text-xs font-semibold opacity-80">
                        {entry.time}
                      </span>
                    </div>
                    {entry.teacher && (
                      <p className="mt-1 flex items-center gap-1 text-xs opacity-80">
                        <UserIcon className="h-3 w-3 shrink-0" />
                        <span>{entry.teacher}</span>
                      </p>
                    )}
                    {entry.room && (
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] opacity-75">
                        <MapPinIcon className="h-3 w-3 shrink-0" />
                        <span>{entry.room}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Desktop Monday–Friday Weekly Grid */}
      <Card className="hidden overflow-x-auto border-slate-100 bg-white p-0 md:block">
        <div className="min-w-[760px]">
          <div
            className="grid border-b border-slate-100 bg-slate-50/70"
            style={{ gridTemplateColumns: '104px repeat(5, minmax(0, 1fr))' }}
          >
            <div className="border-r border-slate-100 p-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-400">
              Time
            </div>
            {TIMETABLE_DAYS.map((day) => (
              <div
                key={day}
                className="border-r border-slate-100 p-3 text-center text-sm font-bold text-slate-700 last:border-r-0"
              >
                {day}
              </div>
            ))}
          </div>

          {timeSlots.map((time) => (
            <div
              key={time}
              className="grid border-b border-slate-100 last:border-b-0"
              style={{ gridTemplateColumns: '104px repeat(5, minmax(0, 1fr))' }}
            >
              <div className="flex items-center justify-center border-r border-slate-100 p-2 text-center text-xs font-semibold text-slate-500">
                {time}
              </div>

              {TIMETABLE_DAYS.map((day) => {
                const cellEntries = entryLookup.get(`${day}::${time}`) || [];
                return (
                  <div
                    key={`${day}-${time}`}
                    className="min-h-[82px] border-r border-slate-50 p-1.5 last:border-r-0"
                  >
                    {cellEntries.length > 0 ? (
                      <div className="space-y-1.5">
                        {cellEntries.map((entry, idx) => {
                          const tone =
                            entry.tone || TONE_ORDER[idx % TONE_ORDER.length];
                          return (
                            <div
                              key={entry.id}
                              className={cn(
                                'relative flex flex-col justify-center overflow-hidden rounded-xl border p-2.5 pl-3.5',
                                TONE_BG[tone]
                              )}
                            >
                              <span
                                className={cn(
                                  'absolute inset-y-0 left-0 w-1',
                                  TONE_BAR[tone]
                                )}
                              />
                              <p className="text-sm font-bold leading-tight">
                                {entry.subject}
                              </p>
                              {entry.teacher && (
                                <p className="mt-0.5 text-xs opacity-80">
                                  {entry.teacher}
                                </p>
                              )}
                              {entry.room && (
                                <p className="mt-0.5 flex items-center gap-0.5 text-[11px] opacity-75">
                                  <MapPinIcon className="h-3 w-3 shrink-0" />
                                  <span>{entry.room}</span>
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex h-full min-h-[68px] items-center justify-center rounded-xl border border-dashed border-slate-100 text-[11px] text-slate-300">
                        —
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
