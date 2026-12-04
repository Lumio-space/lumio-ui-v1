import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils';
import { StudentDashboardView } from '../components/StudentDashboardView';
import { TimetableView } from '@/features/timetable';
import { NAV_ITEMS } from '@/config/navigation';
import { useAuthStore } from '@/stores/auth.store';
import { useSchoolStore } from '@/stores/school.store';
import * as announcementHooks from '@/features/announcements/hooks';

describe('StudentDashboardView & Student Portal Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      role: 'student',
      isAuthenticated: true,
      user: {
        id: 'stu-1',
        name: 'Daniel Adeyemi',
        email: 'daniel@greenfield.edu',
        role: 'STUDENT',
        schoolId: 'sch-1',
      },
    });
    useSchoolStore.setState({
      schoolName: 'Greenfield College',
      logoDataUrl: null,
    });
  });

  it('renders verified student context, quick navigation links, and honest unavailable schedule/attendance states', () => {
    vi.spyOn(announcementHooks, 'useAnnouncements').mockReturnValue({
      data: {
        data: [
          {
            id: 'ann-1',
            title: 'Inter-House Sports Day',
            message: 'All students should report to the main field by 8:30 AM.',
            audiences: ['student'],
            createdAt: '2026-09-12T08:00:00.000Z',
          },
          {
            id: 'ann-2',
            title: 'Staff Grading Deadline',
            message: 'Form teachers must submit term drafts by Friday.',
            audiences: ['teacher'],
            createdAt: '2026-09-10T08:00:00.000Z',
          },
          {
            id: 'ann-3',
            title: 'Midterm Break Dates',
            message: 'School closes next Thursday for midterm holiday.',
            audiences: ['student', 'parent', 'teacher'],
            createdAt: '2026-09-09T08:00:00.000Z',
          },
        ],
        meta: {
          total: 3,
          page: 1,
          limit: 5,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof announcementHooks.useAnnouncements>);

    renderWithProviders(<StudentDashboardView />);

    expect(screen.getByText(/welcome back, daniel/i)).toBeInTheDocument();
    expect(screen.getByText('Student portal active')).toBeInTheDocument();
    expect(screen.getByText(/student workspace — greenfield college/i)).toBeInTheDocument();
    expect(screen.getByText('Signed in as daniel@greenfield.edu')).toBeInTheDocument();
    expect(screen.getByText('N/A')).toBeInTheDocument();

    // Quick links point to allowed student routes
    const timetableLinks = screen.getAllByRole('link', { name: /timetable|full week/i });
    expect(timetableLinks[0]).toHaveAttribute('href', '/timetable');
    expect(screen.getByRole('link', { name: /redeem result card/i })).toHaveAttribute(
      'href',
      '/results'
    );
    expect(screen.getByRole('link', { name: /view all announcements/i })).toHaveAttribute(
      'href',
      '/announcements'
    );

    // Honest unavailable states with no fabricated schedule/percentages
    expect(
      screen.getByText('Student enrollment profile is not available yet')
    ).toBeInTheDocument();
    expect(
      screen.getByText("Today's class schedule is not available yet")
    ).toBeInTheDocument();
    expect(
      screen.getByText('Personal attendance summary is not available yet')
    ).toBeInTheDocument();
    expect(screen.queryByText('94%')).not.toBeInTheDocument();

    // Announcements show student and all audiences, filtering out teacher-only notice
    expect(screen.getByText('Inter-House Sports Day')).toBeInTheDocument();
    expect(screen.getByText('Midterm Break Dates')).toBeInTheDocument();
    expect(screen.queryByText('Staff Grading Deadline')).not.toBeInTheDocument();
  });

  it('renders loading, empty, and retryable error states for school announcements', () => {
    const refetch = vi.fn();
    vi.spyOn(announcementHooks, 'useAnnouncements').mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
      refetch,
    } as unknown as ReturnType<typeof announcementHooks.useAnnouncements>);

    const { rerender } = renderWithProviders(<StudentDashboardView />);
    expect(screen.getByLabelText('Loading announcements')).toBeInTheDocument();

    vi.spyOn(announcementHooks, 'useAnnouncements').mockReturnValue({
      data: {
        data: [
          {
            id: 'ann-staff',
            title: 'Teacher Briefing',
            message: 'Teachers only meeting.',
            audiences: ['teacher'],
            createdAt: '2026-09-10T08:00:00.000Z',
          },
        ],
        meta: {
          total: 1,
          page: 1,
          limit: 5,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch,
    } as unknown as ReturnType<typeof announcementHooks.useAnnouncements>);

    rerender(<StudentDashboardView />);
    expect(screen.getByText('No announcements for students yet.')).toBeInTheDocument();

    vi.spyOn(announcementHooks, 'useAnnouncements').mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Announcements service offline'),
      refetch,
    } as unknown as ReturnType<typeof announcementHooks.useAnnouncements>);

    rerender(<StudentDashboardView />);
    expect(screen.getByRole('alert')).toHaveTextContent('Announcements service offline');
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(refetch).toHaveBeenCalled();
  });

  it('displays verified attendance rate and empty today-schedule state when session supplies verified data', () => {
    vi.spyOn(announcementHooks, 'useAnnouncements').mockReturnValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 5, totalPages: 1, hasNextPage: false, hasPreviousPage: false } },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof announcementHooks.useAnnouncements>);

    useAuthStore.setState({
      role: 'student',
      isAuthenticated: true,
      user: {
        id: 'stu-1',
        name: 'Daniel Adeyemi',
        email: 'daniel@greenfield.edu',
        role: 'STUDENT',
        schoolId: 'sch-1',
        attendance: 95,
        schedule: [],
      } as unknown as ReturnType<typeof useAuthStore.getState>['user'],
    });

    renderWithProviders(<StudentDashboardView />);

    expect(screen.getAllByText('95%').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Verified attendance rate: 95%')).toBeInTheDocument();
    expect(screen.getByText(/no classes scheduled for/i)).toBeInTheDocument();
  });

  it('uses shared TimetableView for students without fabricating entries and keeps restricted nav destinations hidden', () => {
    renderWithProviders(<TimetableView />);
    expect(screen.getByText('Read-only')).toBeInTheDocument();
    expect(screen.getByText('Weekly timetable is not available yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add period/i })).not.toBeInTheDocument();

    const studentHrefs = NAV_ITEMS.filter((i) => i.roles.includes('student')).map((i) => i.href);
    expect(studentHrefs).toEqual([
      '/dashboard',
      '/attendance',
      '/results',
      '/timetable',
      '/announcements',
      '/settings',
    ]);
    for (const restricted of [
      '/students',
      '/teachers',
      '/classes',
      '/subjects',
      '/my-classes',
      '/my-subjects',
      '/parents',
      '/roles',
    ]) {
      expect(studentHrefs).not.toContain(restricted);
    }
  });

  it('renders verified student self-profile details cleanly without conflating userId and studentId', () => {
    vi.spyOn(announcementHooks, 'useAnnouncements').mockReturnValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 5, totalPages: 1, hasNextPage: false, hasPreviousPage: false } },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof announcementHooks.useAnnouncements>);

    useAuthStore.setState({
      role: 'student',
      isAuthenticated: true,
      user: {
        id: 'user-account-77',
        name: 'Daniel Adeyemi',
        email: 'daniel@greenfield.edu',
        role: 'STUDENT',
        schoolId: 'sch-1',
        studentProfile: {
          studentId: 'stu-profile-42',
          studentUserId: 'user-account-77',
          fullName: 'Daniel Adeyemi',
          grade: 'JSS2',
          section: 'B',
          classId: 'cls-2',
          status: 'Active',
          formTeacher: { name: 'Mr. Emeka Balogun' },
        },
      } as unknown as ReturnType<typeof useAuthStore.getState>['user'],
    });

    renderWithProviders(<StudentDashboardView />);

    expect(screen.getByText('JSS 2 · B')).toBeInTheDocument();
    expect(screen.getByText('Student ID: stu-profile-42')).toBeInTheDocument();
    expect(screen.queryByText(/user-account-77/)).not.toBeInTheDocument();
    expect(screen.getByText('Mr. Emeka Balogun')).toBeInTheDocument();
  });
});
