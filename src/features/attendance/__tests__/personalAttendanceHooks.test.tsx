import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAuthStore } from '@/stores/auth.store';
import type { EnrichedChildRecord } from '@/features/parents/types';
import * as attendanceApi from '../api/attendance.api';
import { useStudentAttendance } from '../hooks/useStudentAttendance';
import { useParentChildAttendance } from '../hooks/useParentChildAttendance';

function child(over: Partial<EnrichedChildRecord>): EnrichedChildRecord {
  return {
    id: 'link-1',
    studentId: 'student-profile-1',
    studentUserId: 'user-acct-1',
    name: 'Child One',
    classId: 'class-1',
    status: 'Enrolled',
    ...over,
  };
}

function signIn(role: 'student' | 'parent' | 'teacher') {
  useAuthStore.setState({
    isAuthenticated: true,
    role,
    user: {
      id: 'user-acct-1',
      name: 'Test User',
      email: 't@example.com',
      role: role.toUpperCase(),
      schoolId: 'school-1',
    },
  } as never);
}

describe('personal attendance hooks (no verified backend endpoint)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ user: null, role: null, isAuthenticated: false });
  });

  it('student: reports unavailable and never calls the class-wide attendance API', () => {
    const spy = vi.spyOn(attendanceApi, 'fetchClassAttendance' as never);
    signIn('student');
    const { result } = renderHook(() => useStudentAttendance());
    expect(result.current.status).toBe('unavailable');
    expect(result.current.records).toBeUndefined();
    expect(result.current.summary).toBeNull();
    expect(result.current.dateRangeSupported).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  it('student: non-student role is unauthorized and exposes no data', () => {
    signIn('teacher');
    const { result } = renderHook(() => useStudentAttendance());
    expect(result.current.status).toBe('unauthorized');
    expect(result.current.records).toBeUndefined();
  });

  it('parent: unavailable for a linked child, keyed by students.id not user or class id', () => {
    signIn('parent');
    const { result } = renderHook(() => useParentChildAttendance(child({})));
    expect(result.current.status).toBe('unavailable');
    expect(result.current.studentId).toBe('student-profile-1');
    expect(result.current.studentId).not.toBe('user-acct-1');
    expect(result.current.studentId).not.toBe('class-1');
    expect(result.current.dateRangeSupported).toBe(false);
  });

  it('parent: switching children isolates ids and summaries', () => {
    signIn('parent');
    const a = child({ studentId: 'sp-a', attendance: 91 });
    const b = child({ id: 'link-2', studentId: 'sp-b', name: 'Child Two' });
    const { result, rerender } = renderHook(({ c }) => useParentChildAttendance(c), {
      initialProps: { c: a },
    });
    expect(result.current.studentId).toBe('sp-a');
    expect(result.current.summary).toBeNull();
    rerender({ c: b });
    expect(result.current.studentId).toBe('sp-b');
    expect(result.current.summary).toBeNull();
  });

  it('parent: no selected child is empty; non-parent role is unauthorized', () => {
    signIn('parent');
    expect(renderHook(() => useParentChildAttendance(null)).result.current.status).toBe('empty');
    signIn('student');
    const { result } = renderHook(() => useParentChildAttendance(child({})));
    expect(result.current.status).toBe('unauthorized');
    expect(result.current.studentId).toBeUndefined();
  });
});
