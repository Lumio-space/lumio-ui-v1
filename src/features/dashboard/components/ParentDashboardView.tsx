'use client';

/**
 * ParentDashboardView
 *
 * Primary parent experience dashboard.
 * Uses verified parent-directory data and real school announcements,
 * surfacing explicit loading, error, empty, incomplete-data, and
 * honest unavailable states without fabricated charts or fee records.
 */

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import {
  CalendarCheckIcon,
  ClipboardListIcon,
  AwardIcon,
  ArrowRightIcon,
  MessageSquareIcon,
  ClockIcon,
  CalendarDaysIcon,
  MegaphoneIcon,
  UserCheckIcon,
  GraduationCapIcon,
  AlertCircleIcon,
  PinIcon,
  RefreshCwIcon,
} from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Badge } from '@/components/shared/Badge';
import { Avatar } from '@/components/shared/Avatar';
import { Button } from '@/components/ui/button';
import { ProgressRing } from '@/components/shared/Progress';
import { PortalStateCard } from '@/components/shared/PortalStateCard';
import { useAuthStore } from '@/stores/auth.store';
import { useSchoolStore } from '@/stores/school.store';
import { useParentChildren } from '@/features/parents/hooks';
import { WardSwitcher } from '@/features/parents/components/WardSwitcher';
import { MessageTeacherModal } from '@/features/parents/components/MessageTeacherModal';
import { getApiErrorMessage } from '@/lib/api/error';
import { useAnnouncements } from '@/features/announcements/hooks';
import { AUDIENCE_LABELS, AUDIENCE_TONES } from '@/features/announcements/constants';

export function ParentDashboardView() {
  const user = useAuthStore((s) => s.user);
  const schoolName = useSchoolStore((s) => s.schoolName) || 'Your School';
  const firstName = user?.name ? user.name.split(' ')[0] : 'Parent';

  const {
    children,
    selectedChild,
    selectedChildId,
    setSelectedChildId,
    status: childrenStatus,
    isLoading,
    isError: childrenError,
    error: childrenErrorObj,
    refetch: refetchChildren,
  } = useParentChildren();

  const [messageTeacherOpen, setMessageTeacherOpen] = useState(false);

  const {
    data: announcementsResponse,
    isLoading: announcementsLoading,
    isError: announcementsError,
    error: announcementsErrorObj,
  } = useAnnouncements(1, 3);

  const recentAnnouncements = announcementsResponse?.data ?? [];

  const todayDayName = useMemo(() => format(new Date(), 'EEEE'), []);

  const todaySchedule = useMemo(() => {
    if (!selectedChild?.schedule?.length) {
      return [];
    }
    return selectedChild.schedule.filter(
      (slot) =>
        !slot.day || slot.day.toLowerCase() === todayDayName.toLowerCase()
    );
  }, [selectedChild, todayDayName]);

  const hasVerifiedAttendance =
    typeof selectedChild?.attendance === 'number' &&
    !Number.isNaN(selectedChild.attendance);

  const statusTone =
    selectedChild?.status?.toLowerCase() === 'active' ? 'green' : 'slate';

  return (
    <div className="space-y-6">
      {/* Welcome & Role Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-indigo-900 p-6 text-white shadow-xs sm:p-7">
        <p className="text-sm font-medium text-indigo-200">
          Welcome back, {firstName} 👋
        </p>
        <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
          Parent Workspace — {schoolName}
        </h2>
        <p className="mt-1 text-xs text-indigo-300">
          Monitor your ward&rsquo;s verified attendance, class timetable, and school updates.
        </p>
      </div>

      {/* Shared Multi-Ward Switcher */}
      <WardSwitcher
        childrenList={children}
        selectedChildId={selectedChildId}
        onSelect={setSelectedChildId}
      />

      {/* Partial Refresh Error Banner */}
      {childrenError && selectedChild && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="font-semibold">Unable to refresh all ward details</p>
              <p className="text-xs text-amber-800">
                {getApiErrorMessage(childrenErrorObj, 'Some details may be temporarily unavailable.')}
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => refetchChildren()}
            leftIcon={<RefreshCwIcon className="h-3.5 w-3.5" />}
          >
            Retry
          </Button>
        </div>
      )}

      {/* Loading State */}
      {(childrenStatus === 'loading' || (isLoading && !selectedChild)) && (
        <PortalStateCard
          variant="loading"
          title="Loading parent dashboard"
        />
      )}

      {/* Unauthorized State */}
      {childrenStatus === 'unauthorized' && !selectedChild && (
        <PortalStateCard
          variant="error"
          title="Access restricted for ward records"
          description="Your current role does not have permission to access parent-linked ward records."
        />
      )}

      {/* Error State */}
      {!isLoading && childrenStatus !== 'unauthorized' && childrenError && !selectedChild && (
        <PortalStateCard
          variant="error"
          title="Unable to load linked wards"
          description="We could not retrieve your linked student profile from the school directory."
          errorDetail={
            childrenErrorObj
              ? getApiErrorMessage(childrenErrorObj, 'Request failed')
              : undefined
          }
          onRetry={refetchChildren}
        />
      )}

      {/* Unavailable State (backend parent-ward relationship endpoint not yet connected) */}
      {!isLoading && childrenStatus === 'unavailable' && !selectedChild && (
        <PortalStateCard
          variant="unavailable"
          badgeLabel="Unavailable"
          icon={<GraduationCapIcon className="h-6 w-6" aria-hidden="true" />}
          title="Linked ward lookup is not yet available"
          description="Your account session does not include linked student records yet, and the backend parent-student relationship endpoint has not been connected. Please contact your school administrator for assistance."
        />
      )}

      {/* No Linked Children Empty State */}
      {!isLoading &&
        childrenStatus !== 'loading' &&
        childrenStatus !== 'unauthorized' &&
        childrenStatus !== 'unavailable' &&
        !childrenError &&
        !selectedChild && (
        <PortalStateCard
          variant="empty"
          icon={<GraduationCapIcon className="h-6 w-6" aria-hidden="true" />}
          title="No Linked Students Found"
          description="Your parent profile is currently not connected to an enrolled student. Please reach out to your school administration to link your ward."
        />
      )}

      {/* Selected Ward Workspace */}
      {selectedChild && (
        <>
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
                  <Badge tone={statusTone} dot>
                    {selectedChild.status || 'Active'}
                  </Badge>
                  {selectedChild.className && (
                    <Badge tone="indigo">{selectedChild.className}</Badge>
                  )}
                </div>

                <p className="mt-1 text-sm text-slate-500">
                  {[
                    selectedChild.grade,
                    selectedChild.section ? `Section ${selectedChild.section}` : null,
                    selectedChild.rollNo ? `Roll #${selectedChild.rollNo}` : null,
                    selectedChild.admissionNo,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Class assignment pending'}
                </p>

                {/* Form Teacher Pastoral Lead Badge */}
                {selectedChild.formTeacher?.name ? (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="flex items-center gap-1.5 font-medium">
                      <UserCheckIcon className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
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
                      <MessageSquareIcon className="h-3 w-3" aria-hidden="true" />
                      Contact Form Teacher
                    </button>
                  </div>
                ) : (
                  <p className="mt-2.5 text-xs text-slate-400">
                    Form Teacher: Not assigned yet
                  </p>
                )}

                {selectedChild.hasIncompleteDetails &&
                  selectedChild.missingDetails &&
                  selectedChild.missingDetails.length > 0 && (
                    <p
                      role="note"
                      className="mt-2.5 text-xs text-amber-800"
                    >
                      Some class records ({selectedChild.missingDetails.join(', ')}) are not yet available for {selectedChild.name}.
                    </p>
                  )}

                {/* Action Buttons */}
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <Link href="/attendance">
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<CalendarCheckIcon className="h-4 w-4" />}
                    >
                      Attendance
                    </Button>
                  </Link>

                  <Link href="/results">
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<ClipboardListIcon className="h-4 w-4" />}
                    >
                      Results
                    </Button>
                  </Link>

                  <Link href="/timetable">
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<CalendarDaysIcon className="h-4 w-4" />}
                    >
                      Timetable
                    </Button>
                  </Link>

                  {selectedChild.formTeacher?.name && (
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<MessageSquareIcon className="h-4 w-4" />}
                      onClick={() => setMessageTeacherOpen(true)}
                    >
                      Message teacher
                    </Button>
                  )}
                </div>
              </div>

              {/* Verified Attendance Ring */}
              <div className="flex items-center gap-6 sm:flex-col sm:items-end">
                <div className="text-center">
                  {hasVerifiedAttendance ? (
                    <ProgressRing value={selectedChild.attendance as number} size={84}>
                      <div className="text-center">
                        <span className="block font-display text-lg font-extrabold text-slate-900">
                          {selectedChild.attendance}%
                        </span>
                      </div>
                    </ProgressRing>
                  ) : (
                    <div
                      className="flex h-[84px] w-[84px] items-center justify-center rounded-full border-4 border-dashed border-slate-200 bg-slate-50"
                      aria-label="Attendance unavailable"
                    >
                      <span className="font-display text-sm font-bold text-slate-500">
                        N/A
                      </span>
                    </div>
                  )}
                  <p className="mt-1 text-xs font-medium text-slate-400">
                    Attendance
                  </p>
                </div>
              </div>
            </div>
          </Card>

          {/* Row 1: Academic Results & Today's Classes */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Academic Results */}
            <Card className="border-slate-100 bg-white lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <div className="flex items-center gap-2">
                  <AwardIcon className="h-5 w-5 text-gold-500" aria-hidden="true" />
                  <CardTitle>Academic results</CardTitle>
                </div>
                <Link
                  href="/results"
                  className="text-xs font-semibold text-purple-600 hover:text-purple-700"
                >
                  View report card
                </Link>
              </CardHeader>

              <CardContent>
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
                  <AlertCircleIcon className="mb-2 h-6 w-6 text-slate-400" aria-hidden="true" />
                  <p className="text-sm font-semibold text-slate-700">
                    Parent results viewing is not yet available
                  </p>
                  <p className="mt-1 max-w-md text-xs text-slate-500">
                    The backend API does not currently provide a direct parent-facing results endpoint for {selectedChild.name}. Published term results can be accessed by students using a result scratch card.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Today's classes */}
            <Card className="border-slate-100 bg-white">
              <CardHeader>
                <div>
                  <CardTitle>Today&rsquo;s classes</CardTitle>
                  <CardDescription>{todayDayName}</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {todaySchedule.length > 0 ? (
                  todaySchedule.map((slot, i) => (
                    <div
                      key={`${slot.subject}-${slot.time}-${i}`}
                      className="flex items-center justify-between rounded-xl border border-slate-50 bg-slate-50/50 p-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ClockIcon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-800">
                            {slot.subject}
                          </p>
                          <p className="text-[11px] text-slate-400">{slot.time}</p>
                        </div>
                      </div>
                      {slot.room && (
                        <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500 shadow-2xs">
                          {slot.room}
                        </span>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-3 py-5 text-center text-xs text-slate-500">
                    {selectedChild.schedule && selectedChild.schedule.length > 0
                      ? `No classes scheduled for ${todayDayName}. Check the full weekly timetable.`
                      : 'No verified class schedule available yet.'}
                  </p>
                )}

                <Link href="/timetable" className="block pt-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-indigo-700 hover:text-indigo-900"
                    rightIcon={<ArrowRightIcon className="h-4 w-4" />}
                  >
                    Full timetable
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Row 2: Attendance Trend & School Updates */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Monthly Attendance Trend (Honest Unavailable State) */}
            <Card className="border-slate-100 bg-white lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between gap-4">
                <div>
                  <CardTitle>Attendance trend</CardTitle>
                  <CardDescription>
                    Monthly attendance breakdown for {selectedChild.name}
                  </CardDescription>
                </div>
                <Link
                  href="/attendance"
                  className="shrink-0 text-xs font-semibold text-purple-600 hover:text-purple-700"
                >
                  View attendance
                </Link>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-5 py-9 text-center">
                  <CalendarCheckIcon className="mb-2 h-6 w-6 text-indigo-600" aria-hidden="true" />
                  <p className="text-sm font-semibold text-slate-800">
                    Monthly attendance trend is not yet available
                  </p>
                  <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                    {hasVerifiedAttendance
                      ? `Current verified attendance rate for ${selectedChild.name} is ${selectedChild.attendance}%. Historical monthly breakdown is not yet returned by the school API.`
                      : 'Historical monthly attendance records and charts are not yet connected to a parent attendance history endpoint.'}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* School Updates */}
            <Card className="border-slate-100 bg-white">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <MegaphoneIcon className="h-4 w-4 text-purple-600" aria-hidden="true" />
                  <CardTitle>School updates</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {announcementsLoading ? (
                  <div className="space-y-2.5" aria-busy="true">
                    <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
                    <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
                  </div>
                ) : announcementsError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                  >
                    <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {announcementsErrorObj instanceof Error
                        ? announcementsErrorObj.message
                        : 'Unable to load school announcements.'}
                    </span>
                  </div>
                ) : recentAnnouncements.length === 0 ? (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 text-center text-xs text-slate-500">
                    No announcements available yet.
                  </div>
                ) : (
                  recentAnnouncements.map((notice) => {
                    const parsedDate = new Date(notice.createdAt);
                    const formattedDate = Number.isNaN(parsedDate.getTime())
                      ? notice.createdAt
                      : format(parsedDate, 'MMM d, yyyy');

                    return (
                      <div
                        key={notice.id}
                        className="rounded-xl border border-slate-100 p-3 transition-colors hover:border-slate-200"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-xs font-bold text-slate-900">
                            {notice.title}
                          </p>
                          {notice.isPinned && (
                            <Badge tone="gold">
                              <PinIcon className="h-3 w-3" aria-hidden="true" />
                              Pinned
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                          {notice.message}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 text-[10px] text-slate-400">
                          <div className="flex flex-wrap gap-1">
                            {notice.audiences.map((aud) => (
                              <Badge key={aud} tone={AUDIENCE_TONES[aud]}>
                                {AUDIENCE_LABELS[aud]}
                              </Badge>
                            ))}
                          </div>
                          <span>{formattedDate}</span>
                        </div>
                      </div>
                    );
                  })
                )}

                <Link href="/announcements" className="block pt-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-indigo-700 hover:text-indigo-900"
                    rightIcon={<ArrowRightIcon className="h-4 w-4" />}
                  >
                    View all notices
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Pastoral Contact Modal */}
          {selectedChild.formTeacher?.name && (
            <MessageTeacherModal
              open={messageTeacherOpen}
              onClose={() => setMessageTeacherOpen(false)}
              teacherName={selectedChild.formTeacher.name}
              studentName={selectedChild.name}
              className={selectedChild.className}
              teacherEmail={selectedChild.formTeacher.email}
            />
          )}
        </>
      )}
    </div>
  );
}
