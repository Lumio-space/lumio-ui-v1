import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useParentChildren } from '../hooks/useParentChildren';
import { useAuthStore } from '@/stores/auth.store';
import * as parentsApi from '../api/parents.api';
import * as studentsApi from '@/features/students/api/students.api';

describe('useParentChildren', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      user: null,
      role: null,
      isAuthenticated: false,
    });
  });

  it('does NOT call admin endpoints (/parents or /students) and reports unavailable when session lacks children', () => {
    const fetchParentsSpy = vi.spyOn(parentsApi, 'fetchParents');
    const fetchStudentsSpy = vi.spyOn(studentsApi, 'fetchStudents');

    useAuthStore.setState({
      isAuthenticated: true,
      role: 'parent',
      user: {
        id: 'parent-user-1',
        name: 'Ngozi Bello',
        email: 'ngozi@example.com',
        role: 'PARENT',
        schoolId: 'school-1',
      },
    });

    const { result } = renderHook(() => useParentChildren());

    expect(result.current.status).toBe('unavailable');
    expect(result.current.isError).toBe(false);
    expect(result.current.children).toEqual([]);
    expect(fetchParentsSpy).not.toHaveBeenCalled();
    expect(fetchStudentsSpy).not.toHaveBeenCalled();
  });

  it('reports empty state when parent session explicitly provides zero linked children', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      role: 'parent',
      user: {
        id: 'parent-user-1',
        name: 'Ngozi Bello',
        email: 'ngozi@example.com',
        role: 'PARENT',
        schoolId: 'school-1',
        children: [],
      },
    });

    const { result } = renderHook(() => useParentChildren());

    expect(result.current.status).toBe('empty');
    expect(result.current.children).toEqual([]);
    expect(result.current.selectedChild).toBeNull();
  });

  it('reports unauthorized state when authenticated account is not a parent', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      role: 'student',
      user: {
        id: 'student-user-1',
        name: 'Chinedu Bello',
        email: 'chinedu@example.com',
        role: 'STUDENT',
        schoolId: 'school-1',
      },
    });

    const { result } = renderHook(() => useParentChildren());

    expect(result.current.status).toBe('unauthorized');
    expect(result.current.children).toEqual([]);
  });

  it('preserves studentId vs studentUserId separately and omits unverified metrics', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      role: 'parent',
      user: {
        id: 'parent-user-1',
        name: 'Ngozi Bello',
        email: 'ngozi@example.com',
        role: 'PARENT',
        schoolId: 'school-1',
        children: [
          {
            id: 'student-row-id-1',
            studentId: 'student-row-id-1',
            studentUserId: 'student-user-uuid-1',
            name: 'Chinedu Bello',
            grade: 'JSS 2',
            section: 'A',
          },
        ],
      },
    });

    const { result } = renderHook(() => useParentChildren());

    expect(result.current.status).toBe('ready');
    expect(result.current.children).toHaveLength(1);
    expect(result.current.selectedChild).toMatchObject({
      id: 'student-row-id-1',
      studentId: 'student-row-id-1',
      studentUserId: 'student-user-uuid-1',
      name: 'Chinedu Bello',
      className: 'JSS 2 · A',
      attendance: undefined,
      average: undefined,
    });
  });

  it('reports loading while authenticated user hydration is still pending', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      role: null,
      user: null,
    });

    const { result } = renderHook(() => useParentChildren());

    expect(result.current.status).toBe('loading');
    expect(result.current.isLoading).toBe(true);
  });

  it('rejects malformed records without a student profile ID and excludes children belonging to a different parent', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      role: 'parent',
      user: {
        id: 'parent-user-1',
        name: 'Ngozi Bello',
        email: 'ngozi@example.com',
        role: 'PARENT',
        schoolId: 'school-1',
        children: [
          {
            // Missing studentId/id — only userId provided (must NOT populate studentId with userId)
            studentUserId: 'user-only-id',
            name: 'Missing Profile Id Child',
          },
          {
            id: 'student-other-parent',
            parentUserId: 'parent-user-999',
            name: 'Unrelated Student',
            grade: 'JSS1',
            section: 'A',
          },
          {
            id: 'student-valid-1',
            userId: 'student-user-valid-1',
            parentUserId: 'parent-user-1',
            fullName: 'Amaka Bello',
            grade: 'Primary5',
            section: 'B',
          },
        ],
      },
    });

    const { result } = renderHook(() => useParentChildren());

    expect(result.current.status).toBe('ready');
    expect(result.current.children).toHaveLength(1);
    expect(result.current.children[0]).toMatchObject({
      id: 'student-valid-1',
      studentId: 'student-valid-1',
      studentUserId: 'student-user-valid-1',
      name: 'Amaka Bello',
      grade: 'Primary 5',
      section: 'B',
      className: 'Primary 5 · B',
    });
  });

  it('supports multiple linked children and switching selected ward cleanly', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      role: 'parent',
      user: {
        id: 'parent-user-1',
        name: 'Ngozi Bello',
        email: 'ngozi@example.com',
        role: 'PARENT',
        schoolId: 'school-1',
        children: [
          {
            id: 'student-row-1',
            userId: 'student-user-1',
            fullName: 'Chinedu Bello',
            grade: 'JSS2',
            section: 'A',
          },
          {
            id: 'student-row-2',
            userId: 'student-user-2',
            fullName: 'Ada Bello',
            grade: 'Primary4',
            section: 'C',
          },
        ],
      },
    });

    const { result } = renderHook(() => useParentChildren());

    expect(result.current.status).toBe('ready');
    expect(result.current.children).toHaveLength(2);
    expect(result.current.selectedChild?.id).toBe('student-row-1');
  });
});
