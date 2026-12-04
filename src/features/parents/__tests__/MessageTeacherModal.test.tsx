import { describe, it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils';
import { MessageTeacherModal } from '../components/MessageTeacherModal';

describe('MessageTeacherModal', () => {
  it('renders honest unavailable notice and verified mailto action when teacher email exists', () => {
    const onClose = vi.fn();
    renderWithProviders(
      <MessageTeacherModal
        open={true}
        onClose={onClose}
        teacherName="Mrs. Angela Vance"
        teacherEmail="angela.vance@school.edu"
        studentName="Amelia Bennett"
      />
    );

    expect(screen.getByText('Contact Mrs. Angela Vance')).toBeInTheDocument();
    expect(screen.getByText('Form teacher for Amelia Bennett')).toBeInTheDocument();
    expect(screen.getByText('angela.vance@school.edu')).toBeInTheDocument();
    expect(
      screen.getByText('In-app messaging is not yet available')
    ).toBeInTheDocument();

    const mailtoLink = screen.getByRole('link', { name: /email teacher/i });
    expect(mailtoLink).toHaveAttribute(
      'href',
      'mailto:angela.vance@school.edu?subject=Inquiry%20regarding%20Amelia%20Bennett'
    );

    expect(screen.queryByText('Message Sent Successfully')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /send inquiry/i })
    ).not.toBeInTheDocument();

    const closeButtons = screen.getAllByRole('button', { name: /^close$/i });
    fireEvent.click(closeButtons[0]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('omits mailto action and shows missing email guidance when no verified teacher email exists', () => {
    renderWithProviders(
      <MessageTeacherModal
        open={true}
        onClose={vi.fn()}
        teacherName="Mr. David Cole"
        studentName="Lucas Bennett"
      />
    );

    expect(
      screen.getByText('Verified email address unavailable')
    ).toBeInTheDocument();
    expect(
      screen.getByText(/no verified email address was returned for mr\. david cole/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /email teacher/i })
    ).not.toBeInTheDocument();
  });

  it('treats blank or malformed teacherEmail as unavailable', () => {
    renderWithProviders(
      <MessageTeacherModal
        open={true}
        onClose={vi.fn()}
        teacherName="Ms. Clara Bell"
        teacherEmail="not-an-email"
        studentName="Lucas Bennett"
      />
    );

    expect(
      screen.getByText('Verified email address unavailable')
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /email teacher/i })
    ).not.toBeInTheDocument();
  });
});
