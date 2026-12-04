'use client';

import { Badge } from '@/components/shared/Badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { AttendanceStatus, PersonalAttendanceRecord } from '../types';

export const PERSONAL_ATTENDANCE_BADGES: Record<
  AttendanceStatus,
  { label: string; tone: 'green' | 'red' | 'gold' | 'indigo' }
> = {
  present: { label: 'Present', tone: 'green' },
  absent: { label: 'Absent', tone: 'red' },
  late: { label: 'Late', tone: 'gold' },
  excused: { label: 'Excused', tone: 'indigo' },
};

export interface PersonalAttendanceListProps {
  title: string;
  records: PersonalAttendanceRecord[];
}

export function PersonalAttendanceList({
  title,
  records,
}: PersonalAttendanceListProps) {
  return (
    <Card className="border-slate-100 bg-white">
      <CardContent className="p-6">
        <h3 className="font-display text-base font-bold text-slate-900">
          {title}
        </h3>
        <div className="mt-4 divide-y divide-slate-100">
          {records.map((entry) => {
            const statusMeta = PERSONAL_ATTENDANCE_BADGES[entry.status];
            return (
              <div
                key={`${entry.date}-${entry.status}`}
                className={cn(
                  'flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0'
                )}
              >
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {entry.date}
                  </p>
                  {entry.remarks && (
                    <p className="text-xs text-slate-500">{entry.remarks}</p>
                  )}
                </div>
                <Badge tone={statusMeta.tone} dot>
                  {statusMeta.label}
                </Badge>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
