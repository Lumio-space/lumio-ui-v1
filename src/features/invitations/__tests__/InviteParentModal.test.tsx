import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders, userEvent } from '@/test/utils';
import { InviteParentModal } from '../components/InviteParentModal';
import * as invitationsApi from '../api/invitations.api';

const { mockUseStudents } = vi.hoisted(() => ({
  mockUseStudents: vi.fn(),
}));

vi.mock('@/features/students/hooks', () => ({
  useStudents: (...args: unknown[]) => mockUseStudents(...args),
}));

const MOCK_STUDENTS = [
  {
    id: 'student-table-id-1',
    userId: 'student-user-uuid-1',
    name: 'Chinedu Bello',
    fullName: 'Chinedu Bello',
    admissionNo: 'ADM-001',
    grade: 'JSS 2',
    section: 'A',
    className: 'JSS 2 · A',
    rollNo: 1,
    gender: 'Male',
    status: 'Active',
    attendance: 95,
    average: 88,
    parent: '—',
    parentPhone: '—',
    email: 'chinedu@school.ng',
    joined: '2026-01-01',
  },
  {
    id: 'student-table-id-2',
    userId: undefined,
    name: 'Pending Student',
    fullName: 'Pending Student',
    admissionNo: 'ADM-002',
    grade: 'JSS 1',
    section: 'B',
    className: 'JSS 1 · B',
    rollNo: 2,
    gender: 'Female',
    status: 'Inactive',
    attendance: 0,
    average: 0,
    parent: '—',
    parentPhone: '—',
    email: 'pending@school.ng',
    joined: '2026-01-02',
  },
];

describe('InviteParentModal', () => {
  const defaultProps = {
    open: true,
    onClose: vi.fn(),
    onInvitationCreated: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseStudents.mockReturnValue({
      data: { data: MOCK_STUDENTS, total: 2 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it('renders modal with student selector and email field only (excluding personal profile fields)', () => {
    renderWithProviders(<InviteParentModal {...defaultProps} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Invite a parent')).toBeInTheDocument();
    const studentSelect = screen.getByLabelText(/student to link/i);
    expect(studentSelect).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();

    // Only students with an active userId are selectable for InviteParentDto.studentId
    expect(
      screen.getByRole('option', { name: /chinedu bello/i })
    ).toHaveValue('student-user-uuid-1');
    expect(
      screen.queryByRole('option', { name: /pending student/i })
    ).not.toBeInTheDocument();

    // Verify absence of profile fields during invitation creation
    expect(screen.queryByLabelText(/first name/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/last name/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/phone/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/age/i)).not.toBeInTheDocument();
  });

  it('validates that student selection and parent email are required and properly formatted', async () => {
    const user = userEvent.setup();
    renderWithProviders(<InviteParentModal {...defaultProps} />);

    const sendBtn = screen.getByRole('button', { name: /send invitation/i });
    await user.click(sendBtn);

    expect(screen.getByRole('alert')).toHaveTextContent(/please select a student/i);

    await user.selectOptions(
      screen.getByLabelText(/student to link/i),
      'student-user-uuid-1'
    );

    await user.click(sendBtn);
    expect(screen.getByRole('alert')).toHaveTextContent(/parent email address is required/i);

    await user.type(screen.getByLabelText(/email address/i), 'invalid-email');
    await user.click(sendBtn);

    expect(screen.getByRole('alert')).toHaveTextContent(/valid email address/i);
  });

  it('submits email and student userId (not students.id) to POST /invites/parents', async () => {
    const user = userEvent.setup();
    const onInvitationCreated = vi.fn();

    const mockInvite = vi.spyOn(invitationsApi, 'inviteParent').mockResolvedValue({
      id: 'inv-parent-123',
      email: 'parent@example.com',
      role: 'parent',
      status: 'pending',
      token: 'parent-token-xyz',
    });

    renderWithProviders(
      <InviteParentModal
        {...defaultProps}
        onInvitationCreated={onInvitationCreated}
      />
    );

    await user.selectOptions(
      screen.getByLabelText(/student to link/i),
      'student-user-uuid-1'
    );
    await user.type(screen.getByLabelText(/email address/i), 'parent@example.com');
    await user.click(screen.getByRole('button', { name: /send invitation/i }));

    await waitFor(() => {
      expect(mockInvite).toHaveBeenCalledWith({
        email: 'parent@example.com',
        studentId: 'student-user-uuid-1',
      });
    });

    expect(onInvitationCreated).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'parent@example.com',
        role: 'parent',
        status: 'Pending',
      })
    );

    await waitFor(() => {
      expect(screen.getByText('Invitation Sent!')).toBeInTheDocument();
      expect(screen.getByText('parent@example.com')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /done/i })).toBeInTheDocument();
    });
  });

  it('explains honestly when no students have accepted their invitation yet', () => {
    mockUseStudents.mockReturnValue({
      data: { data: [MOCK_STUDENTS[1]], total: 1 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });

    renderWithProviders(<InviteParentModal {...defaultProps} />);

    expect(
      screen.getByText(/no students have accepted their invitation yet/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send invitation/i })).toBeDisabled();
  });

  it('displays backend API error message clearly in the alert banner', async () => {
    const user = userEvent.setup();

    vi.spyOn(invitationsApi, 'inviteParent').mockRejectedValue(
      new Error('parent@example.com is already a member of this school')
    );

    renderWithProviders(<InviteParentModal {...defaultProps} />);

    await user.selectOptions(
      screen.getByLabelText(/student to link/i),
      'student-user-uuid-1'
    );
    await user.type(screen.getByLabelText(/email address/i), 'parent@example.com');
    await user.click(screen.getByRole('button', { name: /send invitation/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'parent@example.com is already a member of this school'
      );
    });
  });
});
