'use client';

/**
 * useStudentAttendance
 *
 * Student self-attendance hook scoped strictly to the authenticated student.
 *
 * Security & API boundaries:
 * - Backend (`lumio-api-v1-main`) does NOT expose `GET /attendance/me`, and
 *   `GET /attendance/:classId` requires `Permission.VIEW_ATTENDANCE`
 *   (admin/teacher-only).
 * - Never calls `GET /attendance/:classId`, `GET /students`, or `GET /classes`.
 * - Never infers student attendance from class-wide rosters or calculates
 *   overall attendance rates from partial/unbounded records.
 * - Exposes distinct `loading`, `ready`, `empty`, `unavailable`, `unauthorized`,
 *   and `error` states.
 */

import { useMemo, useCallback } from 'react';
import { useAuthStore } from '@/stores/auth.store';
import { useStudentProfile } from '@/features/students/hooks';
import type {
  AttendanceStatus,
  PersonalAttendanceRecord,
  PersonalAttendanceState,
  PersonalAttendanceSummary,
} from '../types';

export interface UseStudentAttendanceResult {
  status: PersonalAttendanceState;
  summary: PersonalAttendanceSummary | null;
  records: PersonalAttendanceRecord[] | undefined;
  studentId?: string;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  dateRangeSupported: boolean;
  refetch: () => Promise<void>;
}

const VALID_STATUSES = new Set<AttendanceStatus>([
  'present',
  'absent',
  'late',
  'excused',
]);

function normalizePersonalRecords(
  raw: unknown
): PersonalAttendanceRecord[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .map((entry): PersonalAttendanceRecord | null => {
      if (!entry || typeof entry !== 'object') return null;
      const item = entry as { date?: unknown; status?: unknown; remarks?: unknown };
      const date = typeof item.date === 'string' ? item.date.trim() : '';
      const rawStatus =
        typeof item.status === 'string' ? item.status.trim().toLowerCase() : '';
      if (!date || !VALID_STATUSES.has(rawStatus as AttendanceStatus)) {
        return null;
      }
      return {
        date,
        status: rawStatus as AttendanceStatus,
        ...(typeof item.remarks === 'string' && item.remarks.trim()
          ? { remarks: item.remarks.trim() }
          : {}),
      };
    })
    .filter((entry): entry is PersonalAttendanceRecord => entry !== null);
}

export function useStudentAttendance(): UseStudentAttendanceResult {
  const user = useAuthStore((s) => s.user);
  const role = useAuthStore((s) => s.role);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { profile, status: profileStatus } = useStudentProfile();

  const isLoading = (!user && isAuthenticated) || profileStatus === 'loading';
  const isUnauthorized = Boolean(
    (user && role && role !== 'student') || profileStatus === 'unauthorized'
  );

  const sessionRecord = user as
    | ({
        attendance?: unknown;
        attendanceSummary?: unknown;
        attendanceRecords?: unknown;
      } | null);

  const sessionAttendance = sessionRecord?.attendance;
  const sessionAttendanceSummary = sessionRecord?.attendanceSummary;
  const sessionAttendanceRecords = sessionRecord?.attendanceRecords;
  const profileAttendance = profile?.attendance;

  const summary: PersonalAttendanceSummary | null = useMemo(() => {
    if (isUnauthorized) return null;

    const rawSummary = sessionAttendanceSummary as
      | Partial<PersonalAttendanceSummary>
      | undefined;
    const rate =
      typeof rawSummary?.attendanceRate === 'number' &&
      Number.isFinite(rawSummary.attendanceRate)
        ? rawSummary.attendanceRate
        : typeof profileAttendance === 'number' &&
          Number.isFinite(profileAttendance)
        ? profileAttendance
        : typeof sessionAttendance === 'number' &&
          Number.isFinite(sessionAttendance)
        ? sessionAttendance
        : undefined;

    if (
      rate === undefined &&
      !rawSummary?.presentDays &&
      !rawSummary?.absentDays &&
      !rawSummary?.lateDays &&
      !rawSummary?.excusedDays
    ) {
      return null;
    }

    return {
      ...(rate !== undefined ? { attendanceRate: rate } : {}),
      ...(typeof rawSummary?.presentDays === 'number'
        ? { presentDays: rawSummary.presentDays }
        : {}),
      ...(typeof rawSummary?.absentDays === 'number'
        ? { absentDays: rawSummary.absentDays }
        : {}),
      ...(typeof rawSummary?.lateDays === 'number'
        ? { lateDays: rawSummary.lateDays }
        : {}),
      ...(typeof rawSummary?.excusedDays === 'number'
        ? { excusedDays: rawSummary.excusedDays }
        : {}),
      ...(typeof rawSummary?.totalDays === 'number'
        ? { totalDays: rawSummary.totalDays }
        : {}),
      ...(typeof rawSummary?.termLabel === 'string' && rawSummary.termLabel.trim()
        ? { termLabel: rawSummary.termLabel.trim() }
        : {}),
    };
  }, [isUnauthorized, profileAttendance, sessionAttendance, sessionAttendanceSummary]);

  const records: PersonalAttendanceRecord[] | undefined = useMemo(() => {
    if (isUnauthorized) return undefined;
    return normalizePersonalRecords(sessionAttendanceRecords);
  }, [isUnauthorized, sessionAttendanceRecords]);

  // Backend currently exposes neither GET /attendance/me nor student permissions for attendance
  const status: PersonalAttendanceState = isLoading
    ? 'loading'
    : isUnauthorized
    ? 'unauthorized'
    : Array.isArray(records)
    ? records.length === 0
      ? 'empty'
      : 'ready'
    : 'unavailable';

  const refetch = useCallback(async () => {
    // Session-backed until backend exposes GET /attendance/me with STUDENT permissions
  }, []);

  return {
    status,
    summary,
    records,
    studentId: profile?.studentId,
    isLoading,
    isError: false,
    error: null,
    dateRangeSupported: false,
    refetch,
  };
}
