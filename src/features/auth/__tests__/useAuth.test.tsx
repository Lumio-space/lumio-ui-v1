import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useLogin, useLogout, useSwitchSchool } from '../hooks/useAuth';
import * as authApi from '../services/auth.api';
import { apiClient } from '@/lib/api/axios';
import '@/lib/api/interceptors';
import { useAuthStore } from '@/stores/auth.store';
import { useSchoolStore } from '@/stores/school.store';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return React.createElement(QueryClientProvider, { client }, children);
}

describe('useAuth membership and school-context integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.cookie = 'token=; path=/; max-age=0';
    document.cookie = 'schoolId=; path=/; max-age=0';
    useAuthStore.setState({ user: null, role: null, isAuthenticated: false });
    useSchoolStore.setState({ schoolName: null, logoDataUrl: null });
  });

  it('ignores non-active memberships and clears stale school branding when no active membership exists', async () => {
    useSchoolStore.setState({ schoolName: 'Stale Previous School', logoDataUrl: 'data:stale' });
    const onPendingInvitation = vi.fn();

    vi.spyOn(authApi, 'loginUser').mockResolvedValue({
      accessToken: 'jwt-1',
      user: { id: 'u-1', email: 'user@example.com', fullName: 'Pending User' },
      memberships: [
        {
          schoolId: 'school-suspended',
          role: 'PARENT',
          schoolName: 'Old School',
          status: 'suspended',
        },
      ],
      pendingInvitations: [
        {
          id: 'inv-1',
          schoolId: 'school-new',
          schoolName: 'Greenfield Academy',
          role: 'parent',
        },
      ],
    });

    const { result } = renderHook(
      () => useLogin({ onPendingInvitation }),
      { wrapper }
    );

    await act(async () => {
      await result.current.mutateAsync({
        email: 'user@example.com',
        password: 'Password1!',
        rememberMe: false,
      });
    });

    const authState = useAuthStore.getState();
    expect(authState.role).toBeNull();
    expect(authState.user?.schoolId).toBeUndefined();
    expect(authState.user?.memberships).toEqual([]);
    expect(useSchoolStore.getState().schoolName).toBeNull();
    expect(onPendingInvitation).toHaveBeenCalledTimes(1);
  });

  it('sets active membership, schoolId, role, and schoolName from backend login memberships', async () => {
    vi.spyOn(authApi, 'loginUser').mockResolvedValue({
      accessToken: 'jwt-parent',
      user: { id: 'u-parent', email: 'parent@example.com', fullName: 'Ngozi Bello' },
      memberships: [
        {
          schoolId: 'school-123',
          role: 'PARENT',
          schoolName: 'Greenfield College',
          status: 'active',
        },
      ],
      pendingInvitations: [],
    });

    const { result } = renderHook(() => useLogin({ onSuccess: vi.fn() }), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        email: 'parent@example.com',
        password: 'Password1!',
        rememberMe: false,
      });
    });

    const authState = useAuthStore.getState();
    expect(authState.role).toBe('parent');
    expect(authState.user?.schoolId).toBe('school-123');
    expect(authState.user?.memberships).toHaveLength(1);
    expect(useSchoolStore.getState().schoolName).toBe('Greenfield College');
    expect(document.cookie).toContain('schoolId=school-123');
  });

  it('clears school store alongside auth store and cookies on logout', async () => {
    vi.spyOn(authApi, 'logoutUser').mockResolvedValue(undefined);
    useAuthStore.setState({
      isAuthenticated: true,
      role: 'student',
      user: { id: 'u-stu', name: 'Student', email: 'stu@example.com', schoolId: 'sch-1' },
    });
    useSchoolStore.setState({ schoolName: 'Greenfield College', logoDataUrl: null });

    const { result } = renderHook(() => useLogout(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(useAuthStore.getState().user).toBeNull();
    expect(useSchoolStore.getState().schoolName).toBeNull();
  });

  it('rejects missing or unknown membership statuses during login', async () => {
    vi.spyOn(authApi, 'loginUser').mockResolvedValue({
      accessToken: 'jwt-unknown',
      user: { id: 'u-2', email: 'u2@example.com', fullName: 'Unknown Status' },
      memberships: [
        {
          schoolId: 'school-missing-status',
          role: 'TEACHER',
          schoolName: 'Missing Status School',
          status: undefined as unknown as string,
        },
        {
          schoolId: 'school-unknown-status',
          role: 'PARENT',
          schoolName: 'Pending Approval School',
          status: 'pending_review',
        },
      ],
      pendingInvitations: [],
    });

    const { result } = renderHook(() => useLogin({ onSuccess: vi.fn() }), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        email: 'u2@example.com',
        password: 'Password1!',
        rememberMe: false,
      });
    });

    const authState = useAuthStore.getState();
    expect(authState.user?.memberships).toEqual([]);
    expect(authState.user?.schoolId).toBeUndefined();
    expect(authState.role).toBeNull();
  });

  it('verifies school switch, clears previous React Query cache, applies role/classId, and sends updated x-school-id', async () => {
    document.cookie = 'token=jwt-multi; path=/';
    document.cookie = 'schoolId=school-a; path=/';

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    queryClient.setQueryData(['students', 'list'], [{ id: 'school-a-student' }]);

    useAuthStore.setState({
      isAuthenticated: true,
      role: 'teacher',
      user: {
        id: 'u-multi',
        name: 'Multi User',
        email: 'multi@example.com',
        role: 'TEACHER',
        schoolId: 'school-a',
        classId: 'class-a',
        memberships: [
          {
            schoolId: 'school-a',
            role: 'TEACHER',
            schoolName: 'School A',
            status: 'active',
            classId: 'class-a',
          },
          {
            schoolId: 'school-b',
            role: 'PARENT',
            schoolName: 'School B',
            status: 'active',
          },
        ],
      },
    });
    useSchoolStore.setState({ schoolName: 'School A', logoDataUrl: 'data:school-a-logo' });

    const seenSchoolHeaders: Array<string | undefined> = [];
    apiClient.defaults.adapter = async (config) => {
      seenSchoolHeaders.push(config.headers['x-school-id'] as string | undefined);
      return {
        data: { data: [] },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      } as never;
    };

    const customWrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client: queryClient }, children);

    const { result } = renderHook(() => useSwitchSchool(), { wrapper: customWrapper });

    await act(async () => {
      await result.current.mutateAsync('school-b');
    });

    // Previous school's cached data & branding must be cleared, and new role/class/school applied
    expect(queryClient.getQueryData(['students', 'list'])).toBeUndefined();
    expect(useAuthStore.getState().user?.schoolId).toBe('school-b');
    expect(useAuthStore.getState().role).toBe('parent');
    expect(useAuthStore.getState().user?.classId).toBeUndefined();
    expect(useSchoolStore.getState().schoolName).toBe('School B');
    expect(useSchoolStore.getState().logoDataUrl).toBeNull();
    expect(document.cookie).toContain('schoolId=school-b');

    // Subsequent API request uses switched school's x-school-id
    await apiClient.get('/announcements');
    expect(seenSchoolHeaders).toEqual(['school-b', 'school-b']);
  });

  it('preserves previous school context without granting access when school switch is rejected', async () => {
    document.cookie = 'token=jwt-multi; path=/';
    document.cookie = 'schoolId=school-a; path=/';

    useAuthStore.setState({
      isAuthenticated: true,
      role: 'teacher',
      user: {
        id: 'u-multi',
        name: 'Multi User',
        email: 'multi@example.com',
        role: 'TEACHER',
        schoolId: 'school-a',
        classId: 'class-a',
        memberships: [
          {
            schoolId: 'school-a',
            role: 'TEACHER',
            schoolName: 'School A',
            status: 'active',
            classId: 'class-a',
          },
          {
            schoolId: 'school-b',
            role: 'PARENT',
            schoolName: 'School B',
            status: 'active',
          },
        ],
      },
    });
    useSchoolStore.setState({ schoolName: 'School A', logoDataUrl: null });

    apiClient.defaults.adapter = async (config) => {
      const error = new Error('No membership found for this user in the selected school') as Error & {
        isAxiosError: boolean;
        config: typeof config;
        response: unknown;
      };
      error.isAxiosError = true;
      error.config = config;
      error.response = {
        status: 403,
        statusText: 'Forbidden',
        data: { message: 'No membership found for this user in the selected school' },
        headers: {},
        config,
      };
      throw error;
    };

    const { result } = renderHook(() => useSwitchSchool(), { wrapper });

    await expect(
      act(async () => {
        await result.current.mutateAsync('school-b');
      })
    ).rejects.toThrow('No membership found for this user in the selected school');

    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().user?.schoolId).toBe('school-a');
    expect(useAuthStore.getState().role).toBe('teacher');
    expect(useAuthStore.getState().user?.classId).toBe('class-a');
    expect(useSchoolStore.getState().schoolName).toBe('School A');
    expect(document.cookie).toContain('schoolId=school-a');
  });
});
