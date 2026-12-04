'use client';

/**
 * useStudentProfile
 *
 * Hook to retrieve the authenticated student's self-profile and class context.
 *
 * Security & API boundaries:
 * - Backend (`lumio-api-v1-main`) does NOT currently expose `GET /students/me`
 *   and `GET /students` requires `Permission.STUDENT_READ` (admin/teacher-only).
 * - Never falls back to `GET /students`, `GET /students/:id`, or `GET /classes/`
 *   for student accounts.
 * - Distinctly separates `userId` (`users.id`) from `studentId` (`students.id`) —
 *   never populates `studentId` using `users.id`.
 * - Rejects mismatched student profile payloads whose `userId`/`studentUserId`
 *   does not match the authenticated user's ID.
 * - Exposes distinct `loading`, `unavailable`, `unauthorized`, `error`, `empty`,
 *   and `ready` states so UI views render honest feedback without fabricated data.
 */

import { useMemo, useCallback } from 'react';
import { useAuthStore, type AuthUser } from '@/stores/auth.store';
import { GRADE_LEVEL_LABELS } from '@/features/classes/constants';
import type { StudentSelfProfile } from '../types';

export type StudentProfileStatus =
  | 'loading'
  | 'unavailable'
  | 'unauthorized'
  | 'error'
  | 'empty'
  | 'ready';

export interface UseStudentProfileResult {
  profile: StudentSelfProfile | null;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  status: StudentProfileStatus;
  refetch: () => Promise<void>;
}

interface RawSessionStudentProfile {
  studentId?: unknown;
  id?: unknown;
  studentUserId?: unknown;
  userId?: unknown;
  name?: unknown;
  fullName?: unknown;
  email?: unknown;
  schoolId?: unknown;
  classId?: unknown;
  className?: unknown;
  grade?: unknown;
  section?: unknown;
  class?: {
    id?: unknown;
    grade?: unknown;
    section?: unknown;
  };
  status?: unknown;
  admissionNo?: unknown;
  admissionNumber?: unknown;
  rollNo?: unknown;
  attendance?: unknown;
  formTeacherId?: unknown;
  formTeacherName?: unknown;
  formTeacherEmail?: unknown;
  formTeacher?: {
    id?: unknown;
    name?: unknown;
    email?: unknown;
  };
  subjects?: unknown;
  schedule?: unknown;
}

function asOptionalString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function asOptionalNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function extractVerifiedSchedule(
  rawSchedule: unknown
): StudentSelfProfile['schedule'] {
  if (!Array.isArray(rawSchedule)) return undefined;
  const normalized = rawSchedule
    .map((slot): NonNullable<StudentSelfProfile['schedule']>[number] | null => {
      if (!slot || typeof slot !== 'object') return null;
      const candidate = slot as {
        day?: unknown;
        time?: unknown;
        subject?: unknown;
        teacher?: unknown;
        room?: unknown;
      };
      const time = asOptionalString(candidate.time);
      const subject = asOptionalString(candidate.subject);
      if (!time || !subject) return null;
      return {
        day: asOptionalString(candidate.day),
        time,
        subject,
        teacher: asOptionalString(candidate.teacher),
        room: asOptionalString(candidate.room),
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  return normalized;
}

function hasExplicitEnrollmentContext(raw: RawSessionStudentProfile): boolean {
  return Boolean(
    asOptionalString(raw.studentId) ||
      asOptionalString(raw.classId) ||
      asOptionalString(raw.className) ||
      asOptionalString(raw.grade) ||
      asOptionalString(raw.class?.id) ||
      asOptionalString(raw.class?.grade) ||
      asOptionalString(raw.admissionNo) ||
      asOptionalString(raw.admissionNumber)
  );
}

export function useStudentProfile(): UseStudentProfileResult {
  const user = useAuthStore((s) => s.user);
  const role = useAuthStore((s) => s.role);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const extendedUser = user as
    | (AuthUser & RawSessionStudentProfile & { studentProfile?: RawSessionStudentProfile | null })
    | null;

  const isLoading: boolean = !user && isAuthenticated;
  const hasExplicitEmptyProfile: boolean = Boolean(
    user && extendedUser && extendedUser.studentProfile === null
  );

  const nestedProfile =
    extendedUser?.studentProfile && typeof extendedUser.studentProfile === 'object'
      ? extendedUser.studentProfile
      : undefined;

  const payloadUserId = nestedProfile
    ? asOptionalString(nestedProfile.studentUserId) || asOptionalString(nestedProfile.userId)
    : asOptionalString(extendedUser?.studentUserId) || asOptionalString(extendedUser?.userId);

  const hasMismatchedUser = Boolean(
    user?.id && payloadUserId && payloadUserId !== user.id
  );

  const isUnauthorized: boolean = Boolean(
    (user && role && role !== 'student') || hasMismatchedUser
  );

  const source: RawSessionStudentProfile | undefined = useMemo(() => {
    if (!user || isUnauthorized || hasExplicitEmptyProfile) return undefined;
    return nestedProfile ?? (extendedUser as RawSessionStudentProfile);
  }, [user, isUnauthorized, hasExplicitEmptyProfile, nestedProfile, extendedUser]);

  const hasVerifiedEnrollment = Boolean(source && hasExplicitEnrollmentContext(source));

  const profile: StudentSelfProfile | null = useMemo(() => {
    if (!user || !source || isUnauthorized || hasExplicitEmptyProfile) {
      return null;
    }

    const accountUserId = asOptionalString(user.id);
    const rawStudentId = asOptionalString(source.studentId) || (nestedProfile ? asOptionalString(nestedProfile.id) : undefined);
    // Strict separation: never assign users.id into studentId
    const studentId =
      rawStudentId && rawStudentId !== accountUserId ? rawStudentId : undefined;

    const rawGrade = asOptionalString(source.grade) || asOptionalString(source.class?.grade);
    const grade = rawGrade ? GRADE_LEVEL_LABELS[rawGrade] ?? rawGrade : undefined;
    const section = asOptionalString(source.section) || asOptionalString(source.class?.section);
    const classId = asOptionalString(source.classId) || asOptionalString(source.class?.id) || null;
    const className =
      asOptionalString(source.className) ||
      (grade ? `${grade}${section ? ` · ${section}` : ''}` : undefined);

    const teacherObj =
      source.formTeacher && typeof source.formTeacher === 'object'
        ? source.formTeacher
        : undefined;
    const teacherName =
      asOptionalString(teacherObj?.name) || asOptionalString(source.formTeacherName);
    const teacherId =
      asOptionalString(teacherObj?.id) || asOptionalString(source.formTeacherId);
    const teacherEmail =
      asOptionalString(teacherObj?.email) || asOptionalString(source.formTeacherEmail);
    const formTeacher =
      teacherName || teacherId || teacherEmail
        ? { id: teacherId, name: teacherName || teacherId, email: teacherEmail }
        : undefined;

    const subjects = Array.isArray(source.subjects)
      ? source.subjects.filter(
          (s): s is string => typeof s === 'string' && s.trim().length > 0
        )
      : undefined;

    return {
      userId: accountUserId,
      ...(studentId ? { studentId } : {}),
      name:
        asOptionalString(source.fullName) ||
        asOptionalString(source.name) ||
        asOptionalString(user.fullName) ||
        asOptionalString(user.name) ||
        'Student',
      email: asOptionalString(source.email) || asOptionalString(user.email) || '',
      schoolId: asOptionalString(source.schoolId) || asOptionalString(user.schoolId),
      classId,
      className,
      grade,
      section,
      status: asOptionalString(source.status),
      admissionNo:
        asOptionalString(source.admissionNo) || asOptionalString(source.admissionNumber),
      rollNo: asOptionalNumber(source.rollNo),
      attendance: asOptionalNumber(source.attendance),
      formTeacher,
      subjects,
      schedule: extractVerifiedSchedule(source.schedule),
    };
  }, [user, source, nestedProfile, isUnauthorized, hasExplicitEmptyProfile]);

  const status: StudentProfileStatus = isLoading
    ? 'loading'
    : isUnauthorized
    ? 'unauthorized'
    : hasExplicitEmptyProfile
    ? 'empty'
    : !hasVerifiedEnrollment
    ? 'unavailable'
    : 'ready';

  const refetch = useCallback(async () => {
    // Session-backed until backend exposes a student self-profile endpoint (GET /students/me)
  }, []);

  return {
    profile,
    isLoading,
    isError: false,
    error: null,
    status,
    refetch,
  };
}
