'use client';

/**
 * TimetableView
 *
 * Role-aware read-only weekly timetable interface.
 * - Parent: integrates WardSwitcher via useParentChildren, showing verified
 *   ward schedule data when present or an honest unavailable state.
 * - Student / Teacher / Admin: renders verified session/injected timetable data
 *   when present or an honest unavailable state without inventing endpoints or
 *   fabricating default time slots / subjects.
 */

import { useMemo } from 'react';
import {
  AlertCircleIcon,
  CalendarDaysIcon,
  GraduationCapIcon,
  BookOpenIcon,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar } from '@/components/shared/Avatar';
import { Badge } from '@/components/shared/Badge';
import { PageHeader } from '@/components/shared/PageHeader';
import { PortalStateCard } from '@/components/shared/PortalStateCard';
import { useAuthStore } from '@/stores/auth.store';
import { useSchoolStore } from '@/stores/school.store';
import { useParentChildren } from '@/features/parents/hooks';
import { WardSwitcher } from '@/features/parents/components/WardSwitcher';
import { getApiErrorMessage } from '@/lib/api/error';
import { WeeklyTimetableGrid } from './WeeklyTimetableGrid';
import {
  normalizeTimetableDay,
  type TimetablePeriodEntry,
} from '../types';

export interface TimetableViewProps {
  /** Optional verified timetable entries provided by a parent/caller or tests. */
  entries?: TimetablePeriodEntry[];
  /** Explicit loading override for testing or future API hooks. */
  isLoading?: boolean;
  /** Explicit error override for testing or future API hooks. */
  error?: unknown;
  /** Explicit retry callback for testing or future API hooks. */
  onRetry?: () => void;
}

function toVerifiedEntries(
  rawSchedule?: Array<{
    day?: string;
    time: string;
    subject: string;
    teacher?: string;
    room?: string;
  }>
): TimetablePeriodEntry[] {
  if (!Array.isArray(rawSchedule) || rawSchedule.length === 0) return [];

  const result: TimetablePeriodEntry[] = [];
  rawSchedule.forEach((slot, idx) => {
    const day = normalizeTimetableDay(slot.day);
    if (!day || !slot.time || !slot.subject) return;
    result.push({
      id: `${day}-${slot.time}-${slot.subject}-${idx}`,
      day,
      time: slot.time,
      subject: slot.subject,
      teacher: slot.teacher,
      room: slot.room,
    });
  });

  return result;
}

function ParentTimetableContent({
  entriesOverride,
  isLoadingOverride,
  errorOverride,
  onRetryOverride,
}: {
  entriesOverride?: TimetablePeriodEntry[];
  isLoadingOverride?: boolean;
  errorOverride?: unknown;
  onRetryOverride?: () => void;
}) {
  const {
    children,
    selectedChild,
    selectedChildId,
    setSelectedChildId,
    isLoading: childrenLoading,
    isError: childrenError,
    error: childrenErrorObj,
    refetch: refetchChildren,
  } = useParentChildren();

  const isLoading = Boolean(isLoadingOverride) || (childrenLoading && !selectedChild);
  const resolvedError = errorOverride ?? (childrenError && !selectedChild ? childrenErrorObj : null);
  const handleRetry = onRetryOverride || refetchChildren;

  const wardEntries = useMemo(() => {
    if (entriesOverride) return entriesOverride;
    return toVerifiedEntries(selectedChild?.schedule);
  }, [entriesOverride, selectedChild?.schedule]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timetable"
        description="Read-only Monday to Friday weekly class schedule for your linked ward."
        actions={<Badge tone="indigo">Read-only</Badge>}
      />

      {isLoading ? (
        <PortalStateCard variant="loading" title="Loading ward timetable" />
      ) : resolvedError ? (
        <PortalStateCard
          variant="error"
          title="Unable to load ward timetable"
          description="We could not retrieve linked student records from the school directory."
          errorDetail={getApiErrorMessage(resolvedError, 'Request failed')}
          onRetry={handleRetry}
        />
      ) : !selectedChild ? (
        <PortalStateCard
          variant="empty"
          icon={<GraduationCapIcon className="h-6 w-6" aria-hidden="true" />}
          title="No Linked Ward Found"
          description="Timetable details require a linked student profile. Please contact your school administration."
        />
      ) : (
        <>
          {childrenError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircleIcon className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                <span>
                  Some class directory details could not be refreshed ({getApiErrorMessage(childrenErrorObj, 'Partial error')}).
                </span>
              </div>
              <button
                type="button"
                onClick={() => void refetchChildren()}
                className="shrink-0 font-semibold text-amber-950 underline hover:no-underline"
              >
                Retry
              </button>
            </div>
          )}

          <WardSwitcher
            childrenList={children}
            selectedChildId={selectedChildId}
            onSelect={setSelectedChildId}
          />

          {/* Selected Ward Summary */}
          <Card className="border-slate-100 bg-white">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="flex items-center gap-3.5">
                <Avatar name={selectedChild.name} src={selectedChild.avatar} size="md" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-base font-bold text-slate-900">
                      {selectedChild.name}
                    </p>
                    {selectedChild.className && (
                      <Badge tone="indigo">{selectedChild.className}</Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {selectedChild.hasIncompleteDetails
                      ? 'Class or timetable details are still incomplete for this ward.'
                      : 'Monday–Friday schedule overview'}
                  </p>
                </div>
              </div>

              {selectedChild.subjects && selectedChild.subjects.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                    <BookOpenIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    Registered subjects:
                  </span>
                  {selectedChild.subjects.map((subject) => (
                    <Badge key={subject} tone="slate">
                      {subject}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <WeeklyTimetableGrid
            entries={wardEntries}
            emptyVariant="unavailable"
            emptyTitle={`Weekly timetable for ${selectedChild.name} is not available yet`}
            emptyDescription="A school timetable endpoint is not yet connected, so weekly period times, subject slots, and room assignments cannot be loaded."
          />
        </>
      )}
    </div>
  );
}

export function TimetableView({
  entries,
  isLoading = false,
  error = null,
  onRetry,
}: TimetableViewProps) {
  const role = useAuthStore((s) => s.role);
  const user = useAuthStore((s) => s.user);
  const schoolName = useSchoolStore((s) => s.schoolName);

  const sessionEntries = useMemo(() => {
    if (entries) return entries;
    const raw = (user as { schedule?: unknown } | null)?.schedule;
    return Array.isArray(raw) ? toVerifiedEntries(raw) : [];
  }, [entries, user]);

  if (role === 'parent') {
    return (
      <ParentTimetableContent
        entriesOverride={entries}
        isLoadingOverride={isLoading}
        errorOverride={error}
        onRetryOverride={onRetry}
      />
    );
  }

  const description =
    role === 'student'
      ? 'Your read-only Monday to Friday class schedule.'
      : role === 'teacher'
      ? 'View your Monday to Friday teaching schedule.'
      : 'View weekly class schedules across Monday to Friday.';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timetable"
        description={description}
        actions={<Badge tone="indigo">Read-only</Badge>}
      />

      {schoolName && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <CalendarDaysIcon className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span className="font-semibold text-slate-700">{schoolName}</span>
          <span>·</span>
          <span>Monday – Friday weekly schedule</span>
        </div>
      )}

      {isLoading ? (
        <PortalStateCard variant="loading" title="Loading weekly timetable" />
      ) : error ? (
        <PortalStateCard
          variant="error"
          title="Unable to load timetable"
          description="We could not retrieve your weekly class schedule."
          errorDetail={getApiErrorMessage(error, 'Request failed')}
          onRetry={onRetry}
        />
      ) : (
        <WeeklyTimetableGrid
          entries={sessionEntries}
          emptyVariant="unavailable"
          emptyTitle="Weekly timetable is not available yet"
          emptyDescription="A school timetable API service is not yet supported by the backend. Verified Monday–Friday periods, teachers, and room assignments will appear here once published."
        />
      )}
    </div>
  );
}
