import { describe, it, expect } from 'vitest';
import { inviteParentSchema } from '../schemas/invite-parent.schema';

describe('inviteParentSchema', () => {
  it('validates a correct email address and studentId', () => {
    const result = inviteParentSchema.safeParse({
      email: 'parent@example.com',
      studentId: 'student-user-uuid-1',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe('parent@example.com');
      expect(result.data.studentId).toBe('student-user-uuid-1');
    }
  });

  it('trims leading and trailing whitespace from email and studentId', () => {
    const result = inviteParentSchema.safeParse({
      email: '  parent.trim@example.com  ',
      studentId: '  student-user-uuid-2  ',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe('parent.trim@example.com');
      expect(result.data.studentId).toBe('student-user-uuid-2');
    }
  });

  it('fails when studentId is missing', () => {
    const result = inviteParentSchema.safeParse({
      email: 'parent@example.com',
      studentId: '',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/select a linked student/i);
    }
  });

  it('fails when email is empty', () => {
    const result = inviteParentSchema.safeParse({
      email: '',
      studentId: 'student-user-uuid-1',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/parent email address is required/i);
    }
  });

  it('fails when email is invalid format', () => {
    const result = inviteParentSchema.safeParse({
      email: 'not-an-email',
      studentId: 'student-user-uuid-1',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/valid email address/i);
    }
  });

  it('matches InviteParentDto fields (email and studentId)', () => {
    const keys = Object.keys(inviteParentSchema.shape);
    expect(keys).toEqual(['email', 'studentId']);
  });
});
