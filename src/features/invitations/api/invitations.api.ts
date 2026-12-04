/**
 * Invitations API
 *
 * Provides endpoints for parent, student, and teacher invitation creation and acceptance.
 * Interacts with backend InvitationsController at /invites.
 */

import { apiClient } from '@/lib/api/axios';
import type {
  InviteParentPayload,
  InviteParentResponse,
  InviteStudentPayload,
  InviteStudentResponse,
  ValidateInvitationResponse,
  AcceptInvitationPayload,
  AcceptInvitationResult,
  AcceptExistingPayload,
  AcceptExistingResult,
  DeclineInvitationPayload,
  DeclineInvitationResponse,
} from '../types';
import type { PendingInvitation } from '@/features/auth/types';

/**
 * Fetches pending invitations for the currently authenticated user via GET /invites/pending
 * Protected endpoint.
 */
export async function fetchPendingInvitations(): Promise<PendingInvitation[]> {
  const response = await apiClient.get<
    PendingInvitation[] | { data?: PendingInvitation[] }
  >('/invites/pending');
  const payload = response.data;
  if (Array.isArray(payload)) {
    return payload;
  }
  return Array.isArray(payload?.data) ? payload.data : [];
}

/**
 * Invites a parent via POST /invites/parents
 * Requires INVITE_PARENT (or admin) permission.
 * Backend DTO requires both email and studentId (the student's users.id).
 */
export async function inviteParent(
  payload: InviteParentPayload
): Promise<InviteParentResponse> {
  const response = await apiClient.post<InviteParentResponse>(
    '/invites/parents',
    {
      email: payload.email.trim(),
      studentId: payload.studentId,
    }
  );
  return response.data;
}

/**
 * Invites a student via POST /invites/students
 * Requires INVITE_STUDENT permission.
 * Form requires email only; classId is passed if context is provided.
 */
export async function inviteStudent(
  payload: InviteStudentPayload
): Promise<InviteStudentResponse> {
  const response = await apiClient.post<InviteStudentResponse>(
    '/invites/students',
    {
      email: payload.email.trim(),
      classId: payload.classId,
    }
  );
  return response.data;
}

/**
 * Validates an invitation token via GET /invites/accept?token=...
 * Public endpoint.
 */
export async function validateInvitationToken(
  token: string
): Promise<ValidateInvitationResponse> {
  const response = await apiClient.get<ValidateInvitationResponse>(
    `/invites/accept?token=${encodeURIComponent(token)}`
  );
  return response.data;
}

/**
 * Registers a new user and accepts an invitation via POST /invites/register
 * Public endpoint. Sets HTTP-only authentication cookies and returns session tokens.
 */
export async function acceptNewUserInvitation(
  payload: AcceptInvitationPayload
): Promise<AcceptInvitationResult> {
  const { token, fullName, phone, password, firstName, lastName } = payload;
  const computedFullName =
    fullName || `${firstName ?? ''} ${lastName ?? ''}`.trim();
  const body: { token: string; fullName: string; password: string; phone?: string } = {
    token,
    fullName: computedFullName,
    password,
  };
  if (phone && phone.trim()) {
    body.phone = phone.trim();
  }
  const response = await apiClient.post<AcceptInvitationResult>(
    '/invites/register',
    body
  );
  return response.data;
}

/**
 * Accepts an invitation for an existing authenticated user via POST /invites/accept-existing
 * Protected endpoint.
 */
export async function acceptExistingUserInvitation(
  payload: AcceptExistingPayload
): Promise<AcceptExistingResult> {
  const response = await apiClient.post<AcceptExistingResult>(
    '/invites/accept-existing',
    payload
  );
  return response.data;
}

/**
 * Declines an invitation token via POST /invites/decline
 * Public endpoint.
 */
export async function declineInvitation(
  payload: DeclineInvitationPayload
): Promise<DeclineInvitationResponse> {
  const response = await apiClient.post<DeclineInvitationResponse>(
    '/invites/decline',
    payload
  );
  return response.data;
}

/**
 * Cancels/revokes an invitation via DELETE /invites/:id
 * Protected endpoint.
 */
export async function cancelInvitation(
  invitationIdOrToken: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const response = await apiClient.delete<{ success?: boolean; message?: string }>(
      `/invites/${encodeURIComponent(invitationIdOrToken)}`
    );
    return { success: true, message: response.data?.message };
  } catch (error) {
    // If backend returns 404 or 405 (endpoint not yet implemented or already removed),
    // still return success false without throwing unhandled rejection.
    return { success: false };
  }
}

