import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useStudentProfile } from '../hooks/useStudentProfile';
import { useAuthStore } from '@/stores/auth.store';
import * as studentsApi from '../api/students.api';

describe('useStudentProfile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      user: null,
      role: null,
      isAuthenticated: false,
    });
  });

  it('never calls admin GET /students or GET /students/:id and reports unavailable when session lacks enrollment context', () => {
    const fetchStudentsSpy = vi.spyOn(studentsApi, 'fetchStudents');
    const fetchStudentByIdSpy = vi.spyOn(studentsApi, 'fetchStudentById');

    useAuthStore.setState({
      isAuthenticated: true,
      role: 'student',
      user: {
        id: 'user-account-uuid-1',
        name: 'Daniel Adeyemi',
        email: 'daniel@greenfield.edu',
        role: 'STUDENT',
        schoolId: 'school-1',
      },
    });

    const { result } = renderHook(() => useStudentProfile());

    expect(result.current.status).toBe('unavailable');
    expect(result.current.isError).toBe(false);
    expect(result.current.profile?.userId).toBe('user-account-uuid-1');
    expect(result.current.profile?.studentId).toBeUndefined();
    expect(fetchStudentsSpy).not.toHaveBeenCalled();
    expect(fetchStudentByIdSpy).not.toHaveBeenCalled();
  });

  it('returns verified self-profile with studentId strictly distinct from userId', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      role: 'student',
      user: {
        id: 'user-account-uuid-1',
        name: 'Daniel Adeyemi',
        email: 'daniel@greenfield.edu',
        role: 'STUDENT',
        schoolId: 'school-1',
        studentProfile: {
          studentId: 'student-profile-uuid-1',
          studentUserId: 'user-account-uuid-1',
          fullName: 'Daniel Adeyemi',
          grade: 'JSS2',
          section: 'A',
          classId: 'class-uuid-1',
          status: 'Active',
          formTeacher: {
            id: 'teacher-1',
            name: 'Mrs. Angela Vance',
          },
        },
      } as unknown as ReturnType<typeof useAuthStore.getState>['user'],
    });

    const { result } = renderHook(() => useStudentProfile());

    expect(result.current.status).toBe('ready');
    expect(result.current.profile).toMatchObject({
      userId: 'user-account-uuid-1',
      studentId: 'student-profile-uuid-1',
      name: 'Daniel Adeyemi',
      classId: 'class-uuid-1',
      className: 'JSS 2 · A',
      status: 'Active',
      formTeacher: { id: 'teacher-1', name: 'Mrs. Angela Vance' },
    });
  });

  it('rejects mismatched userId inside studentProfile as unauthorized', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      role: 'student',
      user: {
        id: 'user-account-uuid-1',
        name: 'Daniel Adeyemi',
        email: 'daniel@greenfield.edu',
        role: 'STUDENT',
        schoolId: 'school-1',
        studentProfile: {
          studentId: 'other-student-id',
          studentUserId: 'user-account-uuid-999',
          fullName: 'Other Student',
          grade: 'JSS3',
          section: 'B',
        },
      } as unknown as ReturnType<typeof useAuthStore.getState>['user'],
    });

    const { result } = renderHook(() => useStudentProfile());

    expect(result.current.status).toBe('unauthorized');
    expect(result.current.profile).toBeNull();
  });

  it('reports unauthorized for non-student role, empty when studentProfile is null, and loading while hydrating', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      role: null,
      user: null,
    });
    expect(renderHook(() => useStudentProfile()).result.current.status).toBe('loading');

    useAuthStore.setState({
      isAuthenticated: true,
      role: 'parent',
      user: {
        id: 'parent-1',
        name: 'Parent',
        email: 'parent@example.com',
        role: 'PARENT',
        schoolId: 'school-1',
      },
    });
    expect(renderHook(() => useStudentProfile()).result.current.status).toBe('unauthorized');

    useAuthStore.setState({
      isAuthenticated: true,
      role: 'student',
      user: {
        id: 'user-1',
        name: 'Student',
        email: 'student@example.com',
        role: 'STUDENT',
        schoolId: 'school-1',
        studentProfile: null,
      } as unknown as ReturnType<typeof useAuthStore.getState>['user'],
    });
    expect(renderHook(() => useStudentProfile()).result.current.status).toBe('empty');
  });
});
