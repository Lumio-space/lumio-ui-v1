'use client';

import { Avatar } from '@/components/shared/Avatar';
import { cn } from '@/lib/utils';
import type { EnrichedChildRecord } from '../types';

export interface WardSwitcherProps {
  childrenList: EnrichedChildRecord[];
  selectedChildId: string;
  onSelect: (childId: string) => void;
  className?: string;
}

/**
 * Shared parent ward selector pill bar reused across Parent Dashboard,
 * Ward Attendance, and Weekly Timetable views.
 */
export function WardSwitcher({
  childrenList,
  selectedChildId,
  onSelect,
  className,
}: WardSwitcherProps) {
  if (childrenList.length <= 1) {
    return null;
  }

  return (
    <div
      className={cn('flex items-center gap-2 overflow-x-auto pb-1', className)}
      role="group"
      aria-label="Select Ward"
    >
      <span className="mr-1 shrink-0 text-xs font-semibold uppercase tracking-wider text-slate-400">
        Select Ward:
      </span>
      {childrenList.map((child) => {
        const isSelected = selectedChildId === child.id;
        const subtitle = child.className || child.grade;

        return (
          <button
            key={child.id}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(child.id)}
            className={cn(
              'flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2 text-xs font-semibold transition-all',
              isSelected
                ? 'bg-indigo-900 text-white shadow-soft ring-1 ring-indigo-900'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            )}
          >
            <Avatar name={child.name} src={child.avatar} size="xs" />
            <span>{child.name}</span>
            {subtitle && (
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-[10px]',
                  isSelected
                    ? 'bg-indigo-800 text-indigo-100'
                    : 'bg-slate-100 text-slate-500'
                )}
              >
                {subtitle}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
