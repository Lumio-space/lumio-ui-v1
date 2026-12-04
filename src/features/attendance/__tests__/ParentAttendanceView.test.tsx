import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils';
import { ParentAttendanceView } from '../components/ParentAttendanceView';
import * as parentHooks from '@/features/parents/hooks';
import * as attendanceHooks from '../hooks/useAttendance';

describe('ParentAttendanceView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading, empty, and retryable error states cleanly', () => {
    const refetch = vi.fn();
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
      refetch,
    });

    const { rerender } = renderWithProviders(<ParentAttendanceView />);
    expect(screen.getByLabelText('Loading ward attendance')).toBeInTheDocument();

    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [],
      selectedChild: null,
      selectedChildId: '',
      setSelectedChildId: vi.fn(),
      isLoading: false,
      isError: true,
      error: new Error('Request failed'),
      status: 'error',
      hasIncompleteChildren: false,
      refetch,
    });
    rerender(<ParentAttendanceView />);
    expect(screen.getByText('Unable to load ward attendance')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(refetch).toHaveBeenCalled();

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
      refetch,
    });
    rerender(<ParentAttendanceView />);
    expect(screen.getByText('No Linked Ward Found')).toBeInTheDocument();
  });

  it('renders ward switcher and honest unavailable attendance history without fabricated counts', () => {
    const setSelectedChildId = vi.fn();
    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [
        {
          id: 'stu-1',
          studentId: 'stu-1',
          name: 'Amara Obi',
          className: 'JSS 1 · A',
          status: 'Active',
        },
        {
          id: 'stu-2',
          studentId: 'stu-2',
          name: 'Tunde Obi',
          className: 'Primary 4 · B',
          status: 'Active',
        },
      ],
      selectedChild: {
        id: 'stu-1',
        studentId: 'stu-1',
        name: 'Amara Obi',
        className: 'JSS 1 · A',
        status: 'Active',
      },
      selectedChildId: 'stu-1',
      setSelectedChildId,
      isLoading: false,
      isError: false,
      error: null,
      status: 'ready',
      hasIncompleteChildren: false,
      refetch: vi.fn(),
    });

    renderWithProviders(<ParentAttendanceView />);

    expect(screen.getByLabelText('Select Ward')).toBeInTheDocument();
    expect(screen.queryByText('N/A')).not.toBeInTheDocument();
    expect(screen.queryByText('Present Rate')).not.toBeInTheDocument();
    expect(
      screen.getByText('Detailed attendance logs for Amara Obi are not available yet')
    ).toBeInTheDocument();
    expect(screen.queryByText('94%')).not.toBeInTheDocument();
    expect(screen.queryByText('19')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /tunde obi/i }));
    expect(setSelectedChildId).toHaveBeenCalledWith('stu-2');
  });

  it('does not display the unverified child.attendance value and does not invoke class-wide attendance hooks', () => {
    const classAttendanceSpy = vi.spyOn(attendanceHooks, 'useClassAttendance');
    vi.spyOn(parentHooks, 'useParentChildren').mockReturnValue({
      children: [
        {
          id: 'stu-1',
          studentId: 'stu-1',
          name: 'Amara Obi',
          className: 'JSS 1 · A',
          status: 'Active',
          attendance: 96,
          formTeacher: {
            id: 't-1',
            name: 'Mrs. Angela Vance',
            email: 'angela.vance@school.edu',
          },
        },
      ],
      selectedChild: {
        id: 'stu-1',
        studentId: 'stu-1',
        name: 'Amara Obi',
        className: 'JSS 1 · A',
        status: 'Active',
        attendance: 96,
        formTeacher: {
          id: 't-1',
          name: 'Mrs. Angela Vance',
          email: 'angela.vance@school.edu',
        },
      },
      selectedChildId: 'stu-1',
      setSelectedChildId: vi.fn(),
      isLoading: false,
      isError: false,
      error: null,
      status: 'ready',
      hasIncompleteChildren: false,
      refetch: vi.fn(),
    });

    renderWithProviders(<ParentAttendanceView />);

    expect(screen.queryByText('96%')).not.toBeInTheDocument();
    expect(screen.queryByText('Present Rate')).not.toBeInTheDocument();
    expect(classAttendanceSpy).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole('button', { name: /contact form teacher/i })
    );
    expect(screen.getByText('Contact Mrs. Angela Vance')).toBeInTheDocument();
    expect(
      screen.getByText('Form teacher for Amara Obi (JSS 1 · A)')
    ).toBeInTheDocument();
  });
});
