'use client';

/**
 * useParentChildren
 *
 * Hook to retrieve children linked to the currently authenticated parent.
 *
 * Security & API boundaries:
 * - Uses ONLY verified session `user.children` when present on the authenticated
 *   parent account.
 * - Never falls back to administrative/staff endpoints (`/parents`, `/students`,
 *   `/classes`) to guess or reconstruct parent-child relationships (which return
 *   403 Forbidden for parents and risk leaking directory assumptions).
 * - Distinctly separates `studentId` (`students.id`) and `studentUserId` (`users.id`).
 * - Never fabricates attendance percentages, synthetic schedules, admission
 *   numbers, roll numbers, or generated teacher email addresses.
 * - Exposes distinct `loading`, `unavailable`, `unauthorized`, `error`, `empty`,
 *   and `ready` states so consuming views render honest feedback.
 */

import type React from 'react';
import { useState, useMemo, useCallback } from 'react';
import { useAuthStore, type AuthUser } from '@/stores/auth.store';
import { GRADE_LEVEL_LABELS } from '@/features/classes/constants';
import type { EnrichedChildRecord } from '../types';

export type ParentChildrenStatus =
  | 'loading'
  | 'unavailable'
  | 'unauthorized'
  | 'error'
  | 'empty'
  | 'ready';

export interface UseParentChildrenResult {
  children: EnrichedChildRecord[];
  selectedChild: EnrichedChildRecord | null;
  selectedChildId: string;
  setSelectedChildId: React.Dispatch<React.SetStateAction<string>>;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  status: ParentChildrenStatus;
  hasIncompleteChildren: boolean;
  refetch: () => Promise<void>;
}

interface RawSessionScheduleSlot {
  day?: unknown;
  time?: unknown;
  subject?: unknown;
  teacher?: unknown;
  room?: unknown;
}

interface RawSessionChild {
  id?: unknown;
  studentId?: unknown;
  studentUserId?: unknown;
  userId?: unknown;
  parentId?: unknown;
  parentUserId?: unknown;
  name?: unknown;
  studentName?: unknown;
  fullName?: unknown;
  admissionNo?: unknown;
  admissionNumber?: unknown;
  rollNo?: unknown;
  grade?: unknown;
  section?: unknown;
  classId?: unknown;
  className?: unknown;
  status?: unknown;
  attendance?: unknown;
  average?: unknown;
  avatar?: unknown;
  relationship?: unknown;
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
): EnrichedChildRecord['schedule'] {
  if (!Array.isArray(rawSchedule)) return undefined;

  const normalized = rawSchedule
    .map((slot): NonNullable<EnrichedChildRecord['schedule']>[number] | null => {
      if (!slot || typeof slot !== 'object') return null;
      const candidate = slot as RawSessionScheduleSlot;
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

  return normalized.length > 0 ? normalized : undefined;
}

function computeMissingDetails(record: {
  grade?: string;
  classId?: string | null;
  className?: string;
  subjects?: string[];
}): string[] {
  const missing: string[] = [];
  if (!record.classId && !record.className && !record.grade) {
    missing.push('class assignment');
  }
  if (!record.subjects || record.subjects.length === 0) {
    missing.push('subjects');
  }
  return missing;
}

function normalizeSessionChild(
  raw: unknown,
  currentParentUserId?: string
): EnrichedChildRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const ac = raw as RawSessionChild;

  const recordParentId =
    asOptionalString(ac.parentUserId) || asOptionalString(ac.parentId);
  if (
    recordParentId &&
    currentParentUserId &&
    recordParentId !== currentParentUserId
  ) {
    return null;
  }

  // Student profile ID (`students.id`) must come strictly from studentId/id — never from users.id
  const studentId = asOptionalString(ac.studentId) || asOptionalString(ac.id);
  const rawStudentUserId =
    asOptionalString(ac.studentUserId) || asOptionalString(ac.userId);
  const studentUserId =
    rawStudentUserId && rawStudentUserId !== studentId
      ? rawStudentUserId
      : undefined;
  const name =
    asOptionalString(ac.name) ||
    asOptionalString(ac.studentName) ||
    asOptionalString(ac.fullName);

  if (!studentId || !name) {
    return null;
  }

  const rawGrade = asOptionalString(ac.grade);
  const grade = rawGrade ? GRADE_LEVEL_LABELS[rawGrade] ?? rawGrade : undefined;
  const section = asOptionalString(ac.section);
  const classId = asOptionalString(ac.classId) ?? null;
  const className =
    asOptionalString(ac.className) ||
    (grade ? `${grade}${section ? ` · ${section}` : ''}` : undefined);
  const subjects = Array.isArray(ac.subjects)
    ? ac.subjects.filter(
        (sub): sub is string => typeof sub === 'string' && sub.trim().length > 0
      )
    : undefined;
  const schedule = extractVerifiedSchedule(ac.schedule);

  const teacherObj =
    ac.formTeacher && typeof ac.formTeacher === 'object'
      ? ac.formTeacher
      : undefined;
  const teacherName =
    asOptionalString(teacherObj?.name) || asOptionalString(ac.formTeacherName);
  const teacherId =
    asOptionalString(teacherObj?.id) || asOptionalString(ac.formTeacherId);
  const teacherEmail =
    asOptionalString(teacherObj?.email) || asOptionalString(ac.formTeacherEmail);
  const formTeacher =
    teacherName || teacherId || teacherEmail
      ? { id: teacherId, name: teacherName || teacherId, email: teacherEmail }
      : undefined;

  const missingDetails = computeMissingDetails({
    grade,
    classId,
    className,
    subjects,
  });

  return {
    id: studentId,
    studentId,
    ...(studentUserId ? { studentUserId } : {}),
    name,
    admissionNo:
      asOptionalString(ac.admissionNo) || asOptionalString(ac.admissionNumber),
    rollNo: asOptionalNumber(ac.rollNo),
    grade,
    section,
    classId,
    className,
    status: asOptionalString(ac.status) || 'Active',
    attendance: asOptionalNumber(ac.attendance),
    average: asOptionalNumber(ac.average),
    avatar: asOptionalString(ac.avatar),
    relationship: asOptionalString(ac.relationship),
    hasIncompleteDetails: missingDetails.length > 0,
    missingDetails,
    formTeacher,
    subjects,
    results: undefined,
    schedule,
  };
}

function hasSessionChildrenArray(user: AuthUser | null): boolean {
  return Boolean(user && Array.isArray(user.children));
}

export function useParentChildren(): UseParentChildrenResult {
  const user = useAuthStore((s) => s.user);
  const role = useAuthStore((s) => s.role);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const sessionHasChildrenField = hasSessionChildrenArray(user);

  const children: EnrichedChildRecord[] = useMemo(() => {
    if (!user || !Array.isArray(user.children)) return [];

    return user.children
      .map((raw) => normalizeSessionChild(raw, user.id))
      .filter((entry): entry is EnrichedChildRecord => entry !== null);
  }, [user]);

  const [selectedChildIdState, setSelectedChildId] = useState<string>('');

  const selectedChild = useMemo(() => {
    if (!children.length) return null;
    if (selectedChildIdState) {
      const matched = children.find((c) => c.id === selectedChildIdState);
      if (matched) return matched;
    }
    return children[0];
  }, [children, selectedChildIdState]);

  const selectedChildId = selectedChild?.id ?? '';

  const isLoading: boolean = !user && isAuthenticated;
  const isUnauthorized: boolean = Boolean(user && role && role !== 'parent');
  // Backend currently lacks a parent-scoped endpoint returning linked children (GET /parents is admin-only)
  const isUnavailable: boolean = Boolean(
    user && !isUnauthorized && !sessionHasChildrenField
  );
  const isError: boolean = false;
  const directoryError: Error | null = null;

  const hasIncompleteChildren = useMemo(
    () => children.some((child) => Boolean(child.hasIncompleteDetails)),
    [children]
  );

  const status: ParentChildrenStatus = isLoading
    ? 'loading'
    : isUnauthorized
    ? 'unauthorized'
    : isUnavailable
    ? 'unavailable'
    : children.length === 0
    ? 'empty'
    : 'ready';

  const refetch = useCallback(async () => {
    // Session-backed until backend exposes a parent-scoped linked-wards endpoint
  }, []);

  return {
    children,
    selectedChild,
    selectedChildId,
    setSelectedChildId,
    isLoading,
    isError,
    error: directoryError,
    status,
    hasIncompleteChildren,
    refetch,
  };
}
