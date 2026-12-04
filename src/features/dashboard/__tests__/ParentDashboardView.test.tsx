import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils';
import { ParentDashboardView } from '../components/ParentDashboardView';
import { useAuthStore } from '@/stores/auth.store';
import { useSchoolStore } from '@/stores/school.store';
import * as parentHooks from '@/features/parents/hooks';
import * as announcementHooks from '@/features/announcements/hooks';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/dashboard',
}));

describe('ParentDashboardView', () => {
  const mockChild1 = {
    id: 'student-1',
    studentId: 'student-1',
    name: 'Amelia Bennett',
    admissionNo: 'ADM-2024-001',
    rollNo: 12,
    grade: 'Primary 5',
    section: 'A',
    className: 'Primary 5 · A',
    status: 'Active',
    attendance: 94,
    average: 0,
    avatar: 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=150',
    formTeacher: {
      id: 't-1',
      name: 'Mrs. Angela Vance',
      email: 'angela.vance@school.edu',
    },
    results: undefined,
    schedule: [
      { time: '08:30 - 09:30', subject: 'Mathematics', room: 'Room 101' },
      { time: '09:30 - 10:30', subject: 'English', room: 'Room 101' },
    ],
  };

  const mockChild2 = {
    id: 'student-2',
    studentId: 'student-2',
    name: 'Lucas Bennett',
    admissionNo: 'ADM-2024-002',
    rollNo: 5,
    grade: 'Primary 2',
    section: 'B',
    className: 'Primary 2 · B',
    status: 'Active',
    attendance: 98,
    average: 0,
    avatar: undefined,
    formTeacher: {
      id: 't-2',
      name: 'Mr. David Cole',
      email: 'david.cole@school.edu',
    },
    results: undefined,
    schedule: [
      { time: '08:30 - 09:30', subject: 'Reading', room: 'Room 202' },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      user: {
        id: 'parent-1',
        name: 'Sarah Bennett',
        email: 'sarah.bennett@example.com',
        role: 'PARENT',
        schoolId: 'sch-1',
      },
      isAuthenticated: true,
      role: 'parent',
    });
    useSchoolStore.setState({
      schoolName: 'Greenfield Academy',
      logoDataUrl: null,
    });
    vi.spyOn(announcementHooks, 'useAnnouncements').mockReturnValue({
      data: {
        data: [
          {
            id: 'ann-1',
            title: 'Term Resumption Notice',
            message: 'Classes begin Monday at 8:00 AM.',
            audiences: ['parent'],
            createdAt: '2026-09-01T08:00:00.000Z',
          },
        ],
        meta: {
          total: 1,
          page: 1,
          limit: 3,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      },
      isLoading: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof announcementHooks.useAnnouncements>);
  });

  it('renders welcome banner and ward profile with attendance ring and form teacher info', () => {
    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [mockChild1],
      selectedChild: mockChild1,
      selectedChildId: mockChild1.id,
      setSelectedChildId: vi.fn(),
      isLoading: false,
      isError: false,
      error: null,
      status: 'ready',
      hasIncompleteChildren: false,
      refetch: vi.fn(),
    });

    renderWithProviders(<ParentDashboardView />);

    expect(screen.getByText(/welcome back, sarah/i)).toBeInTheDocument();
    expect(screen.getByText(/parent workspace — greenfield academy/i)).toBeInTheDocument();
    expect(screen.getByText('Amelia Bennett')).toBeInTheDocument();
    expect(screen.getByText(/primary 5 · section a · roll #12 · adm-2024-001/i)).toBeInTheDocument();
    expect(screen.getByText('Mrs. Angela Vance')).toBeInTheDocument();
    expect(screen.getByText('94%')).toBeInTheDocument();
  });

  it('renders honest unavailable state for academic results instead of fabricated scores', () => {
    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [mockChild1],
      selectedChild: mockChild1,
      selectedChildId: mockChild1.id,
      setSelectedChildId: vi.fn(),
      isLoading: false,
      isError: false,
      error: null,
      status: 'ready',
      hasIncompleteChildren: false,
      refetch: vi.fn(),
    });

    renderWithProviders(<ParentDashboardView />);

    expect(screen.getByText('Academic results')).toBeInTheDocument();
    expect(screen.getByText('Parent results viewing is not yet available')).toBeInTheDocument();
    expect(screen.queryByText('92%')).not.toBeInTheDocument();
    expect(screen.queryByText('A+')).not.toBeInTheDocument();
  });

  it('renders today schedule, attendance trend, and real school announcements', () => {
    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [mockChild1],
      selectedChild: mockChild1,
      selectedChildId: mockChild1.id,
      setSelectedChildId: vi.fn(),
      isLoading: false,
      isError: false,
      error: null,
      status: 'ready',
      hasIncompleteChildren: false,
      refetch: vi.fn(),
    });

    renderWithProviders(<ParentDashboardView />);

    expect(screen.getByText(/today['’]s classes/i)).toBeInTheDocument();
    expect(screen.getByText('Attendance trend')).toBeInTheDocument();
    expect(
      screen.getByText('Monthly attendance trend is not yet available')
    ).toBeInTheDocument();
    expect(screen.getByText('Term Resumption Notice')).toBeInTheDocument();
    expect(screen.queryByText('Upcoming Parent-Teacher Meeting')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Term 2 Tuition & Resource Assessment')
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Paid')).not.toBeInTheDocument();
  });

  it('renders genuine announcement API error on parent dashboard without fake notices', () => {
    vi.spyOn(announcementHooks, 'useAnnouncements').mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('syntax error at or near "ANY"'),
    } as unknown as ReturnType<typeof announcementHooks.useAnnouncements>);

    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [mockChild1],
      selectedChild: mockChild1,
      selectedChildId: mockChild1.id,
      setSelectedChildId: vi.fn(),
      isLoading: false,
      isError: false,
      error: null,
      status: 'ready',
      hasIncompleteChildren: false,
      refetch: vi.fn(),
    });

    renderWithProviders(<ParentDashboardView />);

    expect(screen.getByRole('alert')).toHaveTextContent('syntax error at or near "ANY"');
  });

  it('renders child switcher when multiple wards exist and allows switching', () => {
    const setSelectedChildId = vi.fn();
    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [mockChild1, mockChild2],
      selectedChild: mockChild1,
      selectedChildId: mockChild1.id,
      setSelectedChildId,
      isLoading: false,
      isError: false,
      error: null,
      status: 'ready',
      hasIncompleteChildren: false,
      refetch: vi.fn(),
    });

    renderWithProviders(<ParentDashboardView />);

    expect(screen.getByText(/select ward:/i)).toBeInTheDocument();
    expect(screen.getAllByText('Amelia Bennett').length).toBeGreaterThan(0);
    const lucasBtn = screen.getByRole('button', { name: /lucas bennett/i });
    expect(lucasBtn).toBeInTheDocument();

    fireEvent.click(lucasBtn);
    expect(setSelectedChildId).toHaveBeenCalledWith('student-2');
  });

  it('opens MessageTeacherModal when Message teacher button is clicked', () => {
    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [mockChild1],
      selectedChild: mockChild1,
      selectedChildId: mockChild1.id,
      setSelectedChildId: vi.fn(),
      isLoading: false,
      isError: false,
      error: null,
      status: 'ready',
      hasIncompleteChildren: false,
      refetch: vi.fn(),
    });

    renderWithProviders(<ParentDashboardView />);

    const messageBtn = screen.getByRole('button', { name: /message teacher/i });
    fireEvent.click(messageBtn);

    expect(screen.getByText('Contact Mrs. Angela Vance')).toBeInTheDocument();
    expect(
      screen.getByText('Form teacher for Amelia Bennett (Primary 5 · A)')
    ).toBeInTheDocument();
    expect(
      screen.getByText('In-app messaging is not yet available')
    ).toBeInTheDocument();
    expect(screen.getByText('angela.vance@school.edu')).toBeInTheDocument();
  });

  it('renders empty state when no wards are linked', () => {
    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [],
      selectedChild: null,
      selectedChildId: '',
      setSelectedChildId: vi.fn(),
      isLoading: false,
      isError: false,
      error: null,
      status: 'empty',
      hasIncompleteChildren: false,
      refetch: vi.fn(),
    });

    renderWithProviders(<ParentDashboardView />);

    expect(screen.getByText('No Linked Students Found')).toBeInTheDocument();
  });

  it('renders honest unavailable state when parent-ward lookup endpoint is not connected', () => {
    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [],
      selectedChild: null,
      selectedChildId: '',
      setSelectedChildId: vi.fn(),
      isLoading: false,
      isError: false,
      error: null,
      status: 'unavailable',
      hasIncompleteChildren: false,
      refetch: vi.fn(),
    });

    renderWithProviders(<ParentDashboardView />);

    expect(
      screen.getByText('Linked ward lookup is not yet available')
    ).toBeInTheDocument();
  });

  it('renders unauthorized state distinctly from error and empty states', () => {
    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [],
      selectedChild: null,
      selectedChildId: '',
      setSelectedChildId: vi.fn(),
      isLoading: false,
      isError: false,
      error: null,
      status: 'unauthorized',
      hasIncompleteChildren: false,
      refetch: vi.fn(),
    });

    renderWithProviders(<ParentDashboardView />);

    expect(
      screen.getByText('Access restricted for ward records')
    ).toBeInTheDocument();
  });

  it('renders error state with retry when linked ward lookup fails', () => {
    const refetch = vi.fn();
    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [],
      selectedChild: null,
      selectedChildId: '',
      setSelectedChildId: vi.fn(),
      isLoading: false,
      isError: true,
      error: new Error('Directory unavailable'),
      status: 'error',
      hasIncompleteChildren: false,
      refetch,
    });

    renderWithProviders(<ParentDashboardView />);

    expect(screen.getByText('Unable to load linked wards')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(refetch).toHaveBeenCalled();
  });

  it('renders loading skeleton while wards are loading', () => {
    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [],
      selectedChild: null,
      selectedChildId: '',
      setSelectedChildId: vi.fn(),
      isLoading: true,
      isError: false,
      error: null,
      status: 'loading',
      hasIncompleteChildren: false,
      refetch: vi.fn(),
    });

    renderWithProviders(<ParentDashboardView />);

    expect(
      screen.getByLabelText('Loading parent dashboard')
    ).toBeInTheDocument();
  });

  it('shows N/A attendance, incomplete-data note, partial refresh alert, and hides Message teacher when form teacher is unassigned', () => {
    const refetch = vi.fn();
    const partialChild = {
      id: 'student-3',
      studentId: 'student-3',
      name: 'Nora Bennett',
      status: 'Active',
      attendance: undefined,
      formTeacher: undefined,
      schedule: [],
      hasIncompleteDetails: true,
      missingDetails: ['class assignment', 'form teacher'],
    };

    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [partialChild],
      selectedChild: partialChild,
      selectedChildId: partialChild.id,
      setSelectedChildId: vi.fn(),
      isLoading: false,
      isError: true,
      error: new Error('Partial timeout'),
      status: 'ready',
      hasIncompleteChildren: true,
      refetch,
    });

    renderWithProviders(<ParentDashboardView />);

    expect(
      screen.getByText('Unable to refresh all ward details')
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Attendance unavailable')).toHaveTextContent(
      'N/A'
    );
    expect(screen.getByText('Form Teacher: Not assigned yet')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /message teacher/i })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(
      /class assignment, form teacher/i
    );
    expect(
      screen.getByText('No verified class schedule available yet.')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
