import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils';
import { Topbar } from '../Topbar';
import { useAuthStore } from '@/stores/auth.store';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe('Topbar notifications state', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      user: {
        id: 'u-1',
        name: 'Principal Admin',
        email: 'admin@school.edu',
        role: 'SCHOOL_ADMIN',
        schoolId: 'sch-1',
      },
      isAuthenticated: true,
      role: 'admin',
    });
  });

  it('does not render fabricated mock notifications or static unread count and shows honest unavailable state', () => {
    const { container } = renderWithProviders(
      <Topbar onMenuClickAction={vi.fn()} />
    );

    // No pulsing unread indicator dot
    expect(container.querySelector('.animate-ping')).not.toBeInTheDocument();
    expect(screen.queryByText('3 new')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Notifications'));

    expect(
      screen.getByText('Notifications are not available yet')
    ).toBeInTheDocument();
    expect(
      screen.queryByText('New admission request')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Attendance submitted')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Results published')
    ).not.toBeInTheDocument();
  });

  it('hides global search for student/parent, shows Profile and Settings links, and removes Administrator fallback', () => {
    useAuthStore.setState({
      user: null,
      isAuthenticated: true,
      role: 'student',
    });

    const { rerender } = renderWithProviders(<Topbar onMenuClickAction={vi.fn()} />);

    // Student fallback must not say Administrator, and global search must be hidden
    expect(screen.queryByText('Administrator')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Global search')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Search')).not.toBeInTheDocument();

    // Dropdown shows Profile and Settings for student
    fireEvent.click(screen.getAllByText('Student')[1] ?? screen.getAllByText('Student')[0]);
    expect(screen.getByText('My profile')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();

    // Parent also hides search and shows Profile/Settings
    useAuthStore.setState({
      user: { id: 'p-1', name: 'Ngozi Bello', email: 'ngozi@gmail.com', role: 'PARENT' },
      isAuthenticated: true,
      role: 'parent',
    });
    rerender(<Topbar onMenuClickAction={vi.fn()} />);
    expect(screen.queryByLabelText('Global search')).not.toBeInTheDocument();
    expect(screen.getAllByText('Ngozi Bello').length).toBeGreaterThanOrEqual(1);
  });

  it('allows admin and teacher to toggle mobile global search', () => {
    renderWithProviders(<Topbar onMenuClickAction={vi.fn()} />);

    expect(screen.getByLabelText('Global search')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Search'));
    expect(screen.getByLabelText('Mobile global search')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Close search'));
    expect(screen.queryByLabelText('Mobile global search')).not.toBeInTheDocument();
  });
});
