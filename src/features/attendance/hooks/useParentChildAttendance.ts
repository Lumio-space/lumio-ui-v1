'use client';

/**
 * useParentChildAttendance
 *
 * Parent-scoped attendance hook for a single verified ward (`students.id`).
 *
 * Security & API boundaries:
 * - Backend (`lumio-api-v1-main`) does NOT expose `GET /attendance/children/:studentId`,
 *   parents lack `Permission.VIEW_ATTENDANCE`, and `AttendanceService` performs
 *   no `parent_student_links` ownership checks.
 * - Never calls class-wide `GET /attendance/:classId` or admin directory endpoints.
 * - Keys and derives data strictly per `child.studentId` (`students.id`), never
 *   using `studentUserId` or `classId` as student identity, preventing any record
 *   leakage across children.
 * - Keeps dateRangeSupported = false until backend provides verified date filters.
 */

import { useMemo, useCallback } from 'react';
import { useAuthStore } from '@/stores/auth.store';
import type { EnrichedChildRecord } from '@/features/parents/types';
import type {
  AttendanceStatus,
  PersonalAttendanceRecord,
  PersonalAttendanceState,
  PersonalAttendanceSummary,
} from '../types';

export interface UseParentChildAttendanceResult {
  studentId?: string;
  status: PersonalAttendanceState;
  summary: PersonalAttendanceSummary | null;
  records: PersonalAttendanceRecord[] | undefined;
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

export function useParentChildAttendance(
  child: EnrichedChildRecord | null
): UseParentChildAttendanceResult {
  const user = useAuthStore((s) => s.user);
  const role = useAuthStore((s) => s.role);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const isLoading = !user && isAuthenticated;
  const isUnauthorized = Boolean(user && role && role !== 'parent');

  const studentId = !isUnauthorized && child?.studentId ? child.studentId : undefined;

  // `child.attendance` comes from an unverified session field with no backend
  // contract (meaning/period unknown), so it is deliberately never surfaced.
  const summary: PersonalAttendanceSummary | null = null;

  const records: PersonalAttendanceRecord[] | undefined = useMemo(() => {
    if (isUnauthorized || !child || !studentId) return undefined;
    const rawRecords = (child as EnrichedChildRecord & { attendanceRecords?: unknown })
      .attendanceRecords;
    if (!Array.isArray(rawRecords)) return undefined;

    return rawRecords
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
  }, [isUnauthorized, child, studentId]);

  // Backend currently lacks GET /attendance/children/:studentId and parent ownership enforcement
  const status: PersonalAttendanceState = isLoading
    ? 'loading'
    : isUnauthorized
    ? 'unauthorized'
    : !child || !studentId
    ? 'empty'
    : Array.isArray(records)
    ? records.length === 0
      ? 'empty'
      : 'ready'
    : 'unavailable';

  const refetch = useCallback(async () => {
    // Awaits backend GET /attendance/children/:studentId endpoint
  }, []);

  return {
    studentId,
    status,
    summary,
    records,
    isLoading,
    isError: false,
    error: null,
    dateRangeSupported: false,
    refetch,
  };
}
