import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders, userEvent } from '@/test/utils';
import { Sidebar } from '../Sidebar';
import { useAuthStore } from '@/stores/auth.store';
import { useSchoolStore } from '@/stores/school.store';
import { apiClient } from '@/lib/api/axios';
import '@/lib/api/interceptors';

const mockRefresh = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    refresh: mockRefresh,
  }),
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
}));

describe('Sidebar multi-school workspace switching', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.cookie = 'token=jwt-test-token; path=/';
    document.cookie = 'schoolId=school-1; path=/';
    useAuthStore.setState({
      isAuthenticated: true,
      role: 'teacher',
      user: {
        id: 'user-1',
        name: 'Ngozi Teacher',
        email: 'ngozi@school.edu',
        role: 'TEACHER',
        schoolId: 'school-1',
        classId: 'class-1',
        memberships: [
          {
            schoolId: 'school-1',
            role: 'TEACHER',
            schoolName: 'Alpha High',
            status: 'active',
            classId: 'class-1',
          },
          {
            schoolId: 'school-2',
            role: 'PARENT',
            schoolName: 'Beta Academy',
            status: 'active',
          },
          {
            schoolId: 'school-3',
            role: 'STUDENT',
            schoolName: 'Suspended School',
            status: 'suspended',
          },
        ],
      },
    });
    useSchoolStore.setState({
      schoolName: 'Alpha High',
      logoDataUrl: null,
    });
  });

  it('lists only explicitly active memberships and switches role and school context cleanly', async () => {
    const user = userEvent.setup();
    apiClient.defaults.adapter = async (config) => ({
      data: { data: [] },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }) as never;

    renderWithProviders(<Sidebar mobileOpen={false} onClose={vi.fn()} />);

    const select = screen.getByLabelText('Switch school workspace') as HTMLSelectElement;
    expect(select.value).toBe('school-1');
    expect(screen.getByRole('option', { name: 'Alpha High' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Beta Academy' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Suspended School' })).not.toBeInTheDocument();

    await user.selectOptions(select, 'school-2');

    await waitFor(() => {
      expect(useAuthStore.getState().user?.schoolId).toBe('school-2');
      expect(useAuthStore.getState().role).toBe('parent');
      expect(useAuthStore.getState().user?.classId).toBeUndefined();
      expect(useSchoolStore.getState().schoolName).toBe('Beta Academy');
    });
    expect(mockRefresh).toHaveBeenCalled();
  });

  it('displays error and keeps previous school selected when switch verification fails', async () => {
    const user = userEvent.setup();
    apiClient.defaults.adapter = async (config) => {
      const error = new Error('Membership is suspended') as Error & {
        isAxiosError: boolean;
        config: typeof config;
        response: unknown;
      };
      error.isAxiosError = true;
      error.config = config;
      error.response = {
        status: 403,
        statusText: 'Forbidden',
        data: { message: 'Membership is suspended' },
        headers: {},
        config,
      };
      throw error;
    };

    renderWithProviders(<Sidebar mobileOpen={false} onClose={vi.fn()} />);

    const select = screen.getByLabelText('Switch school workspace') as HTMLSelectElement;
    await user.selectOptions(select, 'school-2');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Membership is suspended');
    });

    expect(select.value).toBe('school-1');
    expect(useAuthStore.getState().user?.schoolId).toBe('school-1');
    expect(useAuthStore.getState().role).toBe('teacher');
    expect(useSchoolStore.getState().schoolName).toBe('Alpha High');
  });
});
