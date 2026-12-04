import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils';
import { StudentAttendanceView } from '../components/StudentAttendanceView';
import { useAuthStore } from '@/stores/auth.store';
import { useSchoolStore } from '@/stores/school.store';

describe('StudentAttendanceView', () => {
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

  it('renders personal identity header and honest unavailable state without fabricated metrics', () => {
    renderWithProviders(<StudentAttendanceView />);

    expect(screen.getByRole('heading', { name: 'My Attendance' })).toBeInTheDocument();
    expect(screen.getByText('Daniel Adeyemi')).toBeInTheDocument();
    expect(screen.getByText('Greenfield College')).toBeInTheDocument();
    expect(screen.getByText('N/A')).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(4);
    expect(
      screen.getByText('Personal attendance records are not available yet')
    ).toBeInTheDocument();

    // Must never render fabricated percentage or class roster controls
    expect(screen.queryByText('94%')).not.toBeInTheDocument();
    expect(screen.queryByText('Mark all present')).not.toBeInTheDocument();
  });

  it('renders loading and retryable error states cleanly', () => {
    const onRetry = vi.fn();
    const { rerender } = renderWithProviders(<StudentAttendanceView isLoading />);
    expect(screen.getByLabelText('Loading personal attendance records')).toBeInTheDocument();

    rerender(
      <StudentAttendanceView
        error={new Error('Network timeout')}
        onRetry={onRetry}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Network timeout');
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('renders verified summary metrics and personal attendance records when supplied', () => {
    renderWithProviders(
      <StudentAttendanceView
        summary={{
          attendanceRate: 96,
          presentDays: 24,
          absentDays: 1,
          lateDays: 0,
          excusedDays: 0,
          termLabel: 'Second Term · 2026',
        }}
        records={[
          { date: '2026-05-04', status: 'present' },
          { date: '2026-05-05', status: 'absent', remarks: 'Medical leave' },
        ]}
      />
    );

    expect(screen.getByText('96%')).toBeInTheDocument();
    expect(screen.getByText('24')).toBeInTheDocument();
    expect(screen.getByText('Second Term · 2026')).toBeInTheDocument();
    expect(screen.getByText('2026-05-04')).toBeInTheDocument();
    expect(screen.getByText('Medical leave')).toBeInTheDocument();
  });

  it('distinguishes empty personal attendance records from unavailable state', () => {
    renderWithProviders(<StudentAttendanceView records={[]} />);

    expect(screen.getByText('No personal attendance records yet')).toBeInTheDocument();
    expect(
      screen.queryByText('Personal attendance records are not available yet')
    ).not.toBeInTheDocument();
  });
});
