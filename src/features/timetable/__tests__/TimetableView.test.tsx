import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils';
import { TimetableView } from '../components/TimetableView';
import { WeeklyTimetableGrid } from '../components/WeeklyTimetableGrid';
import { useAuthStore } from '@/stores/auth.store';
import { useSchoolStore } from '@/stores/school.store';
import * as parentHooks from '@/features/parents/hooks';
import type { TimetablePeriodEntry } from '../types';

const SAMPLE_ENTRIES: TimetablePeriodEntry[] = [
  {
    id: 'p-1',
    day: 'Monday',
    time: '08:30 - 09:30',
    subject: 'Mathematics',
    teacher: 'Mr. Adewale',
    room: 'Room 101',
    tone: 'indigo',
  },
  {
    id: 'p-2',
    day: 'Wednesday',
    time: '10:00 - 11:00',
    subject: 'Biology',
    teacher: 'Mrs. Yusuf',
    room: 'Lab 2',
    tone: 'green',
  },
];

describe('TimetableView & WeeklyTimetableGrid', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      role: 'student',
      isAuthenticated: true,
      user: {
        id: 'stu-1',
        name: 'Daniel Adeyemi',
        email: 'daniel@school.edu',
        role: 'STUDENT',
        schoolId: 'sch-1',
      },
    });
    useSchoolStore.setState({
      schoolName: 'Greenfield College',
      logoDataUrl: null,
    });
  });

  it('renders Monday-to-Friday structure and honest unavailable state when no timetable data exists', () => {
    renderWithProviders(<TimetableView />);

    expect(screen.getByRole('heading', { name: 'Timetable' })).toBeInTheDocument();
    expect(screen.getByText('Read-only')).toBeInTheDocument();
    expect(screen.getByLabelText('Monday to Friday weekly timetable days')).toBeInTheDocument();
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']) {
      expect(screen.getByText(day)).toBeInTheDocument();
    }
    expect(screen.getByText('Weekly timetable is not available yet')).toBeInTheDocument();

    // Must not expose edit controls or fabricated sample classes
    expect(screen.queryByRole('button', { name: /add period/i })).not.toBeInTheDocument();
    expect(screen.queryByText('08:30 - 09:30')).not.toBeInTheDocument();
  });

  it('renders loading and retryable error states', () => {
    const onRetry = vi.fn();
    const { rerender } = renderWithProviders(<TimetableView isLoading />);
    expect(screen.getByLabelText('Loading weekly timetable')).toBeInTheDocument();

    rerender(
      <TimetableView error={new Error('Timetable service offline')} onRetry={onRetry} />
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Timetable service offline');
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('renders structured weekly grid with verified entries and supports mobile day switching read-only', () => {
    const { container } = renderWithProviders(
      <WeeklyTimetableGrid entries={SAMPLE_ENTRIES} readOnly />
    );

    expect(screen.getByText('Read-only weekly schedule (Monday – Friday)')).toBeInTheDocument();
    expect(screen.getAllByText('Mathematics').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Mr. Adewale').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('10:00 - 11:00')).toBeInTheDocument();

    // Verify no draggable items in read-only mode
    expect(container.querySelector('[draggable="true"]')).toBeNull();

    // Mobile weekday tab switching
    fireEvent.click(screen.getByRole('tab', { name: 'Wednesday' }));
    expect(screen.getAllByText('Biology').length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('tab', { name: 'Tuesday' }));
    expect(screen.getByText('No periods scheduled for Tuesday.')).toBeInTheDocument();
  });

  it('supports parent ward switching and renders ward-scoped timetable or unavailable state', () => {
    const setSelectedChildId = vi.fn();
    useAuthStore.setState({
      role: 'parent',
      isAuthenticated: true,
      user: {
        id: 'par-1',
        name: 'Ngozi Bello',
        email: 'ngozi@gmail.com',
        role: 'PARENT',
      },
    });

    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [
        {
          id: 'w-1',
          studentId: 'w-1',
          name: 'Chinedu Bello',
          className: 'JSS 2 · A',
          status: 'Active',
          subjects: ['Mathematics', 'Basic Science'],
        },
        {
          id: 'w-2',
          studentId: 'w-2',
          name: 'Kemi Bello',
          className: 'Primary 5 · B',
          status: 'Active',
        },
      ],
      selectedChild: {
        id: 'w-1',
        studentId: 'w-1',
        name: 'Chinedu Bello',
        className: 'JSS 2 · A',
        status: 'Active',
        subjects: ['Mathematics', 'Basic Science'],
      },
      selectedChildId: 'w-1',
      setSelectedChildId,
      isLoading: false,
      isError: false,
      error: null,
      status: 'ready',
      hasIncompleteChildren: false,
      refetch: vi.fn(),
    });

    renderWithProviders(<TimetableView />);

    expect(screen.getByLabelText('Select Ward')).toBeInTheDocument();
    expect(screen.getAllByText('Chinedu Bello').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Registered subjects:')).toBeInTheDocument();
    expect(
      screen.getByText('Weekly timetable for Chinedu Bello is not available yet')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /kemi bello/i }));
    expect(setSelectedChildId).toHaveBeenCalledWith('w-2');
  });
});
