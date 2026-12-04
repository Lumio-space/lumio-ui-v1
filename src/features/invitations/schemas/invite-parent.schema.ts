import { z } from 'zod';

export const inviteParentSchema = z.object({
  email: z
    .string({
      error: 'Parent email address is required',
    })
    .trim()
    .min(1, 'Parent email address is required')
    .email('Please enter a valid email address'),
  studentId: z
    .string({
      error: 'Please select a linked student',
    })
    .trim()
    .min(1, 'Please select a linked student'),
});

export type InviteParentFormSchema = z.infer<typeof inviteParentSchema>;
