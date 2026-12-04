'use client';

/**
 * ParentAttendanceView
 *
 * Dedicated attendance view for Parents.
 * Protects class student roster privacy while allowing ward switching and
 * honest attendance display from verified parent-child data.
 */

import React, { useState } from 'react';
import {
  CalendarCheckIcon,
  UserCheckIcon,
  MessageSquareIcon,
  GraduationCapIcon,
  AlertCircleIcon,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/shared/Badge';
import { Avatar } from '@/components/shared/Avatar';
import { PortalStateCard } from '@/components/shared/PortalStateCard';
import { useParentChildren } from '@/features/parents/hooks';
import { WardSwitcher } from '@/features/parents/components/WardSwitcher';
import { MessageTeacherModal } from '@/features/parents/components/MessageTeacherModal';
import { getApiErrorMessage } from '@/lib/api/error';
import { useParentChildAttendance } from '../hooks/useParentChildAttendance';
import { PersonalAttendanceList } from './PersonalAttendanceList';

export function ParentAttendanceView() {
  const {
    children,
    selectedChild,
    selectedChildId,
    setSelectedChildId,
    status: childrenStatus,
    isLoading,
    isError,
    error,
    refetch,
  } = useParentChildren();

  const childAttendance = useParentChildAttendance(selectedChild);
  const [messageTeacherOpen, setMessageTeacherOpen] = useState(false);

  if ((childrenStatus === 'loading' || isLoading) && !selectedChild) {
    return (
      <PortalStateCard
        variant="loading"
        title="Loading ward attendance"
      />
    );
  }

  if (childrenStatus === 'unauthorized' && !selectedChild) {
    return (
      <PortalStateCard
        variant="error"
        title="Access restricted for ward attendance"
        description="Your current role does not have permission to access parent-linked ward records."
      />
    );
  }

  if (isError && !selectedChild) {
    return (
      <PortalStateCard
        variant="error"
        title="Unable to load ward attendance"
        description="We could not retrieve linked student records from the school directory."
        errorDetail={error ? getApiErrorMessage(error, 'Request failed') : undefined}
        onRetry={refetch}
      />
    );
  }

  if (childrenStatus === 'unavailable' && !selectedChild) {
    return (
      <PortalStateCard
        variant="unavailable"
        badgeLabel="Unavailable"
        icon={<GraduationCapIcon className="h-6 w-6" aria-hidden="true" />}
        title="Linked ward lookup is not yet available"
        description="Your account session does not include linked student records yet, and the backend parent-student relationship endpoint has not been connected."
      />
    );
  }

  if (!selectedChild) {
    return (
      <PortalStateCard
        variant="empty"
        icon={<GraduationCapIcon className="h-6 w-6" aria-hidden="true" />}
        title="No Linked Ward Found"
        description="Attendance records require a linked student profile. Please contact the school administration."
      />
    );
  }

  const wardSubtitle = [
    selectedChild.grade,
    selectedChild.section ? `Section ${selectedChild.section}` : null,
    selectedChild.rollNo ? `Roll #${selectedChild.rollNo}` : null,
    selectedChild.admissionNo,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="space-y-6">
      {isError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircleIcon className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>
              Some directory details could not be refreshed ({getApiErrorMessage(error, 'Partial load failure')}).
            </span>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            className="shrink-0 font-semibold text-amber-950 underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Child Switcher (when multiple wards are linked) */}
      <WardSwitcher
        childrenList={children}
        selectedChildId={selectedChildId}
        onSelect={setSelectedChildId}
      />

      {/* Ward Header Card */}
      <Card className="border-slate-100 bg-white">
        <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
          <Avatar
            name={selectedChild.name}
            src={selectedChild.avatar}
            size="xl"
            ring
          />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                {selectedChild.name}
              </h2>
              <Badge tone="green" dot>
                {selectedChild.status || 'Enrolled'}
              </Badge>
              {selectedChild.className && (
                <Badge tone="indigo">{selectedChild.className}</Badge>
              )}
            </div>

            <p className="mt-1 text-sm text-slate-500">
              {wardSubtitle || 'Class assignment pending'}
            </p>

            {selectedChild.formTeacher && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="flex items-center gap-1.5 font-medium">
                  <UserCheckIcon className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Form Teacher:</span>
                  <strong className="font-semibold text-slate-900">
                    {selectedChild.formTeacher.name}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => setMessageTeacherOpen(true)}
                  className="inline-flex items-center gap-1 font-semibold text-purple-600 hover:text-purple-700 hover:underline"
                >
                  <MessageSquareIcon className="h-3 w-3" />
                  Contact Form Teacher
                </button>
              </div>
            )}
          </div>

        </div>
      </Card>

      {/* Daily Attendance History & Trends */}
      {childAttendance.isLoading ? (
        <PortalStateCard
          variant="loading"
          title={`Loading attendance logs for ${selectedChild.name}`}
        />
      ) : childAttendance.status === 'unauthorized' ? (
        <PortalStateCard
          variant="error"
          title="Access restricted for ward attendance"
          description="You are not authorized to access attendance records for this ward."
        />
      ) : childAttendance.isError && childAttendance.error ? (
        <PortalStateCard
          variant="error"
          title={`Unable to load attendance logs for ${selectedChild.name}`}
          description="We could not retrieve daily attendance logs for this ward."
          errorDetail={getApiErrorMessage(childAttendance.error, 'Request failed')}
          onRetry={childAttendance.refetch}
        />
      ) : childAttendance.status === 'ready' && childAttendance.records ? (
        <PersonalAttendanceList
          title={`Daily Attendance Log — ${selectedChild.name}`}
          records={childAttendance.records}
        />
      ) : childAttendance.status === 'empty' && Array.isArray(childAttendance.records) ? (
        <PortalStateCard
          variant="empty"
          icon={<CalendarCheckIcon className="h-6 w-6" aria-hidden="true" />}
          title={`No attendance records yet for ${selectedChild.name}`}
          description="No daily attendance entries have been recorded for this ward yet."
        />
      ) : (
        <PortalStateCard
          variant="unavailable"
          badgeLabel="Unavailable"
          icon={<CalendarCheckIcon className="h-6 w-6" aria-hidden="true" />}
          title={`Detailed attendance logs for ${selectedChild.name} are not available yet`}
          description="A parent-facing daily attendance log endpoint (GET /attendance/children/:studentId) and date-range filters are not yet connected. When available, verified daily presence records and trends for your selected ward will appear here."
        />
      )}

      {/* Direct Pastoral Communication Modal */}
      {selectedChild.formTeacher && (
        <MessageTeacherModal
          open={messageTeacherOpen}
          onClose={() => setMessageTeacherOpen(false)}
          teacherName={selectedChild.formTeacher.name || 'Form Teacher'}
          studentName={selectedChild.name}
          className={selectedChild.className}
          teacherEmail={selectedChild.formTeacher.email}
        />
      )}
    </div>
  );
}
