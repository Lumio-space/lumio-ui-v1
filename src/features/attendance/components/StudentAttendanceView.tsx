'use client';

/**
 * StudentAttendanceView
 *
 * Dedicated personal attendance workspace for signed-in students.
 * - Strictly isolates student accounts from admin/teacher class registers
 *   (never invokes useClasses or useClassAttendance).
 * - Uses only verified student identity/session data and optional verified props.
 * - Shows an honest unavailable state when personal attendance records are not
 *   yet supported by a frontend API contract.
 */

import {
  CalendarCheckIcon,
  CheckCircle2Icon,
  ClockIcon,
  ShieldCheckIcon,
  XCircleIcon,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Avatar } from '@/components/shared/Avatar';
import { Badge } from '@/components/shared/Badge';
import { PageHeader } from '@/components/shared/PageHeader';
import { ProgressRing } from '@/components/shared/Progress';
import { PortalStateCard } from '@/components/shared/PortalStateCard';
import { getApiErrorMessage } from '@/lib/api/error';
import { useAuthStore } from '@/stores/auth.store';
import { useSchoolStore } from '@/stores/school.store';
import { useStudentProfile } from '@/features/students/hooks';
import { useStudentAttendance } from '../hooks/useStudentAttendance';
import { PersonalAttendanceList } from './PersonalAttendanceList';
import type {
  PersonalAttendanceRecord,
  PersonalAttendanceSummary,
} from '../types';

export type StudentAttendanceSummary = PersonalAttendanceSummary;
export type StudentAttendanceRecord = PersonalAttendanceRecord;

export interface StudentAttendanceViewProps {
  summary?: StudentAttendanceSummary | null;
  records?: StudentAttendanceRecord[];
  isLoading?: boolean;
  error?: unknown;
  isUnauthorized?: boolean;
  onRetry?: () => void;
}

export function StudentAttendanceView({
  summary: propSummary,
  records: propRecords,
  isLoading: propIsLoading,
  error: propError,
  isUnauthorized: propIsUnauthorized,
  onRetry: propOnRetry,
}: StudentAttendanceViewProps) {
  const user = useAuthStore((s) => s.user);
  const schoolName = useSchoolStore((s) => s.schoolName);
  const { profile } = useStudentProfile();
  const hookAttendance = useStudentAttendance();

  const summary =
    propSummary !== undefined ? propSummary : hookAttendance.summary;
  const records =
    propRecords !== undefined ? propRecords : hookAttendance.records;
  const isLoading =
    propIsLoading !== undefined ? propIsLoading : hookAttendance.isLoading;
  const error = propError !== undefined ? propError : hookAttendance.error;
  const isUnauthorized =
    propIsUnauthorized !== undefined
      ? propIsUnauthorized
      : hookAttendance.status === 'unauthorized';
  const onRetry = propOnRetry ?? hookAttendance.refetch;

  const studentName = profile?.name || user?.name || user?.fullName || 'Student';
  const hasVerifiedRate =
    typeof summary?.attendanceRate === 'number' &&
    Number.isFinite(summary.attendanceRate);
  const hasRecordArray = Array.isArray(records);
  const hasVerifiedRecords = hasRecordArray && records.length > 0;

  if (isUnauthorized) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My Attendance"
          description="Review your personal daily presence and term attendance summary."
        />
        <PortalStateCard
          variant="error"
          title="Access restricted for personal attendance"
          description="Your current account role does not have permission to view student attendance records."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Attendance"
        description="Review your personal daily presence and term attendance summary."
      />

      {/* Personal Student Identity Header */}
      <Card className="border-slate-100 bg-white">
        <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
          <Avatar name={studentName} size="xl" ring />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                {studentName}
              </h2>
              <Badge tone="indigo">Student</Badge>
              {profile?.className && (
                <Badge tone="purple">{profile.className}</Badge>
              )}
              {schoolName && <Badge tone="slate">{schoolName}</Badge>}
            </div>

            {user?.email && (
              <p className="mt-1 text-sm text-slate-500">{user.email}</p>
            )}

            {profile?.studentId && (
              <p className="mt-1 text-xs font-medium text-slate-400">
                Student ID: {profile.studentId}
              </p>
            )}

            {summary?.termLabel && (
              <p className="mt-1 text-xs font-medium text-slate-400">
                {summary.termLabel}
              </p>
            )}
          </div>

          <div className="flex items-center gap-4 sm:flex-col sm:items-end">
            <div className="text-center">
              {hasVerifiedRate ? (
                <ProgressRing value={summary.attendanceRate!} size={84}>
                  <div className="text-center">
                    <span className="block font-display text-lg font-extrabold text-slate-900">
                      {summary.attendanceRate}%
                    </span>
                  </div>
                </ProgressRing>
              ) : (
                <div className="flex h-[84px] w-[84px] items-center justify-center rounded-full border-4 border-slate-100 bg-slate-50">
                  <span className="font-display text-sm font-bold text-slate-400">
                    N/A
                  </span>
                </div>
              )}
              <p className="mt-1 text-xs font-medium text-slate-400">
                Attendance Rate
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="border-slate-100 bg-white p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2Icon className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-xl font-extrabold text-slate-900">
                {typeof summary?.presentDays === 'number' ? summary.presentDays : '—'}
              </p>
              <p className="text-xs text-slate-400">Days Present</p>
            </div>
          </div>
        </Card>

        <Card className="border-slate-100 bg-white p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-500">
              <XCircleIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-xl font-extrabold text-slate-900">
                {typeof summary?.absentDays === 'number' ? summary.absentDays : '—'}
              </p>
              <p className="text-xs text-slate-400">Days Absent</p>
            </div>
          </div>
        </Card>

        <Card className="border-slate-100 bg-white p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-50 text-gold-600">
              <ClockIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-xl font-extrabold text-slate-900">
                {typeof summary?.lateDays === 'number' ? summary.lateDays : '—'}
              </p>
              <p className="text-xs text-slate-400">Late Arrivals</p>
            </div>
          </div>
        </Card>

        <Card className="border-slate-100 bg-white p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <ShieldCheckIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-xl font-extrabold text-slate-900">
                {typeof summary?.excusedDays === 'number' ? summary.excusedDays : '—'}
              </p>
              <p className="text-xs text-slate-400">Excused Days</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Body States */}
      {isLoading ? (
        <PortalStateCard
          variant="loading"
          title="Loading personal attendance records"
        />
      ) : error ? (
        <PortalStateCard
          variant="error"
          title="Unable to load your attendance"
          description="We could not retrieve your personal attendance records."
          errorDetail={getApiErrorMessage(error, 'Request failed')}
          onRetry={onRetry}
        />
      ) : hasVerifiedRecords ? (
        <PersonalAttendanceList
          title="Personal Attendance Log"
          records={records}
        />
      ) : hasRecordArray ? (
        <PortalStateCard
          variant="empty"
          icon={<CalendarCheckIcon className="h-6 w-6" aria-hidden="true" />}
          title="No personal attendance records yet"
          description="Your daily attendance has not been recorded for any school days yet."
        />
      ) : (
        <PortalStateCard
          variant="unavailable"
          badgeLabel="Unavailable"
          icon={<CalendarCheckIcon className="h-6 w-6" aria-hidden="true" />}
          title="Personal attendance records are not available yet"
          description="A student-specific attendance endpoint is not yet supported by the backend service. Your daily logs and term attendance rate will appear here once connected."
        />
      )}
    </div>
  );
}
