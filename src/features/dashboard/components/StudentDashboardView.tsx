'use client';

/**
 * StudentDashboardView
 *
 * Primary student experience dashboard.
 * Uses only verified student auth/session context, verified school announcements
 * filtered to student/all audiences, and Phase 2 unavailable/empty states where
 * student timetable or attendance contracts do not yet exist.
 */

import { useMemo } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import {
  AlertCircleIcon,
  ArrowRightIcon,
  AwardIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  ClipboardListIcon,
  ClockIcon,
  GraduationCapIcon,
  KeyRoundIcon,
  MapPinIcon,
  MegaphoneIcon,
  RefreshCwIcon,
  UserCheckIcon,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/shared/Badge';
import { ProgressRing } from '@/components/shared/Progress';
import { PortalStateCard } from '@/components/shared/PortalStateCard';
import { useAuthStore } from '@/stores/auth.store';
import { useSchoolStore } from '@/stores/school.store';
import { useStudentProfile } from '@/features/students/hooks';
import { useAnnouncements } from '@/features/announcements/hooks';
import { AUDIENCE_LABELS, AUDIENCE_TONES } from '@/features/announcements/constants';
import { getApiErrorMessage } from '@/lib/api/error';
import { normalizeTimetableDay } from '@/features/timetable';

interface VerifiedStudentScheduleItem {
  day?: string;
  time: string;
  subject: string;
  teacher?: string;
  room?: string;
}

export function StudentDashboardView() {
  const user = useAuthStore((s) => s.user);
  const schoolName = useSchoolStore((s) => s.schoolName) || 'Your School';
  const {
    profile,
    status: profileStatus,
    isLoading: profileLoading,
    isError: profileError,
    error: profileErrorObj,
    refetch: refetchProfile,
  } = useStudentProfile();

  const displayName = profile?.name || user?.name || user?.fullName || 'Student';
  const firstName = displayName.split(' ')[0] || 'Student';

  const {
    data: announcementsResponse,
    isLoading: announcementsLoading,
    isError: announcementsError,
    error: announcementsErrorObj,
    refetch: refetchAnnouncements,
  } = useAnnouncements(1, 5);

  const studentAnnouncements = useMemo(() => {
    const items = announcementsResponse?.data ?? [];
    return items
      .filter(
        (notice) =>
          notice.audiences.includes('student') ||
          notice.audiences.length === 0
      )
      .slice(0, 3);
  }, [announcementsResponse]);

  const todayDayName = useMemo(() => format(new Date(), 'EEEE'), []);

  const verifiedScheduleState = useMemo(() => {
    const rawSchedule =
      profile?.schedule ?? (user as { schedule?: unknown } | null)?.schedule;
    if (!Array.isArray(rawSchedule)) {
      return { available: false as const, todaySlots: [] as VerifiedStudentScheduleItem[] };
    }
    const todaySlots = rawSchedule.filter((slot): slot is VerifiedStudentScheduleItem => {
      if (!slot || typeof slot !== 'object') return false;
      const item = slot as Partial<VerifiedStudentScheduleItem>;
      if (!item.time || !item.subject) return false;
      const normalizedDay = normalizeTimetableDay(item.day);
      return normalizedDay === todayDayName;
    });
    return { available: true as const, todaySlots };
  }, [profile, user, todayDayName]);

  const rawAttendanceRate =
    profile?.attendance ?? (user as { attendance?: unknown } | null)?.attendance;
  const verifiedAttendanceRate =
    typeof rawAttendanceRate === 'number' && Number.isFinite(rawAttendanceRate)
      ? rawAttendanceRate
      : null;

  return (
    <div className="space-y-6">
      {/* Welcome & Student Context Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-indigo-900 p-6 text-white shadow-xs sm:p-7">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, white 1px, transparent 0)',
            backgroundSize: '24px 24px',
          }}
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium text-indigo-200">
                Welcome back, {firstName}
              </p>
              <Badge tone="green" dot>
                Student portal active
              </Badge>
            </div>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
              Student Workspace — {schoolName}
            </h2>
            <p className="mt-1 text-xs text-indigo-300">
              {user?.email
                ? `Signed in as ${user.email}`
                : 'Access your timetable, personal attendance, term results, and school notices.'}
            </p>
          </div>

          <div className="flex items-center gap-5">
            <div className="text-center">
              {verifiedAttendanceRate !== null ? (
                <ProgressRing value={verifiedAttendanceRate} size={72} stroke={8}>
                  <span className="font-display text-sm font-extrabold text-white">
                    {verifiedAttendanceRate}%
                  </span>
                </ProgressRing>
              ) : (
                <div className="flex h-[72px] w-[72px] items-center justify-center rounded-full border-4 border-indigo-700/80 bg-indigo-800/60">
                  <span className="font-display text-xs font-bold text-indigo-200">
                    N/A
                  </span>
                </div>
              )}
              <p className="mt-1 text-xs text-indigo-300">Attendance</p>
            </div>
          </div>
        </div>
      </div>

      {/* Student Self-Profile & Enrollment Context */}
      {(profileStatus === 'loading' || profileLoading) && (
        <PortalStateCard
          variant="loading"
          title="Loading student profile"
        />
      )}

      {profileStatus === 'unauthorized' && (
        <PortalStateCard
          variant="error"
          title="Access restricted for student profile"
          description="Your current account does not have permission to access student enrollment details."
        />
      )}

      {profileStatus === 'error' && profileError && (
        <PortalStateCard
          variant="error"
          title="Unable to load student profile"
          description="We could not retrieve your student enrollment record."
          errorDetail={
            profileErrorObj
              ? getApiErrorMessage(profileErrorObj, 'Request failed')
              : undefined
          }
          onRetry={refetchProfile}
        />
      )}

      {profileStatus === 'empty' && (
        <PortalStateCard
          variant="empty"
          icon={<GraduationCapIcon className="h-6 w-6" aria-hidden="true" />}
          title="No Student Profile Found"
          description="Your account does not currently have an active student enrollment profile in this school."
        />
      )}

      {profileStatus === 'unavailable' && (
        <PortalStateCard
          variant="unavailable"
          badgeLabel="Unavailable"
          icon={<GraduationCapIcon className="h-6 w-6" aria-hidden="true" />}
          title="Student enrollment profile is not available yet"
          description="A student self-profile endpoint (GET /students/me) is not yet connected, so class placement and student profile records cannot be loaded yet."
        />
      )}

      {profileStatus === 'ready' && profile && (
        <Card className="border-slate-100 bg-white">
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-display text-base font-extrabold text-slate-900">
                  {profile.name}
                </p>
                {profile.status && (
                  <Badge tone={profile.status.toLowerCase() === 'active' ? 'green' : 'slate'} dot>
                    {profile.status}
                  </Badge>
                )}
                {profile.className ? (
                  <Badge tone="indigo">{profile.className}</Badge>
                ) : (
                  <Badge tone="slate">Class placement pending</Badge>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {[
                  profile.studentId ? `Student ID: ${profile.studentId}` : null,
                  profile.admissionNo,
                  profile.rollNo ? `Roll #${profile.rollNo}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Enrollment details verified'}
              </p>
            </div>
            {profile.formTeacher?.name && (
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <UserCheckIcon className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                <span>Form Teacher:</span>
                <strong className="font-semibold text-slate-900">
                  {profile.formTeacher.name}
                </strong>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/timetable">
          <Card className="border-slate-100 bg-white transition-shadow hover:shadow-card">
            <CardContent className="flex items-center justify-between p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-50 text-gold-600">
                  <CalendarDaysIcon className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-slate-800">
                    Timetable
                  </p>
                  <p className="text-xs text-slate-400">Mon–Fri schedule</p>
                </div>
              </div>
              <ArrowRightIcon className="h-4 w-4 text-slate-400" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/attendance">
          <Card className="border-slate-100 bg-white transition-shadow hover:shadow-card">
            <CardContent className="flex items-center justify-between p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
                  <CalendarCheckIcon className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-slate-800">
                    Attendance
                  </p>
                  <p className="text-xs text-slate-400">Personal logs</p>
                </div>
              </div>
              <ArrowRightIcon className="h-4 w-4 text-slate-400" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/results">
          <Card className="border-slate-100 bg-white transition-shadow hover:shadow-card">
            <CardContent className="flex items-center justify-between p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                  <ClipboardListIcon className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-slate-800">
                    My Results
                  </p>
                  <p className="text-xs text-slate-400">Scratch-card access</p>
                </div>
              </div>
              <ArrowRightIcon className="h-4 w-4 text-slate-400" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/announcements">
          <Card className="border-slate-100 bg-white transition-shadow hover:shadow-card">
            <CardContent className="flex items-center justify-between p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <MegaphoneIcon className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-slate-800">
                    Announcements
                  </p>
                  <p className="text-xs text-slate-400">School notices</p>
                </div>
              </div>
              <ArrowRightIcon className="h-4 w-4 text-slate-400" />
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Row 1: Today's Schedule & Scratch-Card Results Access */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="border-slate-100 bg-white lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Today&rsquo;s classes</CardTitle>
              <CardDescription>{todayDayName} schedule</CardDescription>
            </div>
            <Link href="/timetable">
              <Button
                variant="ghost"
                size="sm"
                rightIcon={<ArrowRightIcon className="h-4 w-4" />}
              >
                Full week
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {verifiedScheduleState.available ? (
              verifiedScheduleState.todaySlots.length > 0 ? (
                <div className="space-y-2.5">
                  {verifiedScheduleState.todaySlots.map((slot, index) => (
                    <div
                      key={`${slot.time}-${slot.subject}-${index}`}
                      className="flex items-center gap-4 rounded-xl border border-slate-100 p-3"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <ClockIcon className="h-3.5 w-3.5 text-slate-400" />
                        <span>{slot.time}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {slot.subject}
                        </p>
                        {(slot.room || slot.teacher) && (
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                            {slot.room && <MapPinIcon className="h-3 w-3 shrink-0" />}
                            <span>
                              {[slot.room, slot.teacher].filter(Boolean).join(' · ')}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <PortalStateCard
                  variant="empty"
                  title={`No classes scheduled for ${todayDayName}`}
                  description="Your verified timetable does not list any sessions for today."
                />
              )
            ) : (
              <PortalStateCard
                variant="unavailable"
                badgeLabel="Unavailable"
                icon={<CalendarDaysIcon className="h-6 w-6" aria-hidden="true" />}
                title="Today's class schedule is not available yet"
                description="A student timetable endpoint is not yet connected. Open the timetable workspace to view your weekly schedule once published."
                action={
                  <Link href="/timetable">
                    <Button variant="outline" size="sm">
                      Open weekly timetable
                    </Button>
                  </Link>
                }
              />
            )}
          </CardContent>
        </Card>

        {/* Student Results (Scratch Card Verification) */}
        <Card className="border-slate-100 bg-white">
          <CardHeader>
            <div className="flex items-center gap-2">
              <AwardIcon className="h-5 w-5 text-gold-500" />
              <CardTitle>My results</CardTitle>
            </div>
            <CardDescription>Scratch-card protected term grades</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
              <div className="flex items-start gap-3">
                <KeyRoundIcon
                  className="mt-0.5 h-5 w-5 shrink-0 text-indigo-700"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-indigo-950">
                    Scratch-card verification required
                  </p>
                  <p className="text-xs leading-relaxed text-indigo-800/80">
                    Enter your school-issued result scratch-card serial number and PIN to unlock and review your published term results.
                  </p>
                </div>
              </div>
            </div>

            <Link href="/results" className="block">
              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                leftIcon={<ClipboardListIcon className="h-4 w-4" />}
              >
                Redeem result card
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Personal Attendance Status & Verified School Announcements */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="border-slate-100 bg-white lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Personal attendance</CardTitle>
              <CardDescription>Your individual presence summary</CardDescription>
            </div>
            <Link href="/attendance">
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<CalendarCheckIcon className="h-4 w-4" />}
              >
                Details
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {verifiedAttendanceRate !== null ? (
              <div className="flex items-center gap-5 rounded-xl border border-slate-100 bg-slate-50/60 p-5">
                <ProgressRing value={verifiedAttendanceRate} size={76}>
                  <span className="font-display text-base font-extrabold text-slate-900">
                    {verifiedAttendanceRate}%
                  </span>
                </ProgressRing>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Verified attendance rate: {verifiedAttendanceRate}%
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Detailed daily attendance history can be viewed on your personal attendance page.
                  </p>
                </div>
              </div>
            ) : (
              <PortalStateCard
                variant="unavailable"
                badgeLabel="Unavailable"
                icon={<CalendarCheckIcon className="h-6 w-6" aria-hidden="true" />}
                title="Personal attendance summary is not available yet"
                description="A student-specific attendance history endpoint is not yet connected, so attendance rates and daily logs cannot be loaded here."
                action={
                  <Link href="/attendance">
                    <Button variant="outline" size="sm">
                      Open personal attendance
                    </Button>
                  </Link>
                }
              />
            )}
          </CardContent>
        </Card>

        {/* Verified School Announcements */}
        <Card className="border-slate-100 bg-white">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Announcements</CardTitle>
              <CardDescription>Notices for students &amp; school</CardDescription>
            </div>
            <MegaphoneIcon className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-3">
            {announcementsLoading ? (
              <div className="space-y-2.5" aria-busy="true" aria-label="Loading announcements">
                <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
                <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
              </div>
            ) : announcementsError ? (
              <div
                role="alert"
                className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
              >
                <div className="flex items-start gap-2">
                  <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {getApiErrorMessage(
                      announcementsErrorObj,
                      'Unable to load school announcements.'
                    )}
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void refetchAnnouncements()}
                  leftIcon={<RefreshCwIcon className="h-3.5 w-3.5" />}
                >
                  Try again
                </Button>
              </div>
            ) : studentAnnouncements.length === 0 ? (
              <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 text-center text-xs text-slate-500">
                No announcements for students yet.
              </div>
            ) : (
              studentAnnouncements.map((notice) => {
                const parsedDate = new Date(notice.createdAt);
                const formattedDate = Number.isNaN(parsedDate.getTime())
                  ? notice.createdAt
                  : format(parsedDate, 'MMM d, yyyy');

                return (
                  <div
                    key={notice.id}
                    className="rounded-xl border border-slate-100 p-3 transition-colors hover:border-slate-200"
                  >
                    <p className="text-xs font-bold text-slate-900">{notice.title}</p>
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
                View all announcements
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
