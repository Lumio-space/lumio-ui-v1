'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/auth.store';
import { useSchoolStore } from '@/stores/school.store';
import { useInvitationsStore } from '@/stores/invitations.store';
import { setAuthCookie, setSchoolCookie } from '@/features/auth/hooks/useAuth';
import { classQueryKeys } from '@/features/classes/constants';
import { teacherQueryKeys } from '@/features/teachers/constants';
import { normalizeRole } from '@/types/auth.types';
import {
  validateInvitationToken,
  acceptNewUserInvitation,
  acceptExistingUserInvitation,
  declineInvitation,
  fetchPendingInvitations,
} from '../api/invitations.api';
import type {
  AcceptInvitationPayload,
  AcceptExistingPayload,
  DeclineInvitationPayload,
  ValidateInvitationResponse,
} from '../types';

/**
 * Hook to validate an invitation token from the URL query params.
 */
export function useValidateInvitation(token: string | null) {
  return useQuery({
    queryKey: ['invitation', 'validate', token],
    queryFn: async () => {
      if (token && useInvitationsStore.getState().isInvitationCancelled(token)) {
        throw new Error(
          'This invitation is no longer valid. The link may have been revoked or cancelled by an administrator.'
        );
      }
      return validateInvitationToken(token!);
    },
    enabled: Boolean(token && token.trim().length > 0),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook for an invited user (teacher, student, parent) to register and accept the invitation.
 * Establishes the role strictly from the backend response without premature navigation so
 * the caller can display InviteSuccess before navigating to /dashboard.
 */
export function useAcceptNewUser() {
  const queryClient = useQueryClient();
  const setAuthenticated = useAuthStore((s) => s.setAuthenticated);
  const setUser = useAuthStore((s) => s.setUser);

  return useMutation({
    mutationFn: (payload: AcceptInvitationPayload) => {
      if (useInvitationsStore.getState().isInvitationCancelled(payload.token)) {
        throw new Error(
          'This invitation is no longer valid. The link may have been revoked or cancelled by an administrator.'
        );
      }
      return acceptNewUserInvitation(payload);
    },
    onSuccess: (data, variables) => {
      const token = data.accessToken || (data as unknown as { token?: string }).token;
      if (token) {
        setAuthCookie(token, true);
        setAuthenticated(true);
      }

      const schoolId = data.schoolId;
      const validatedInvite = variables.token
        ? queryClient.getQueryData<ValidateInvitationResponse>([
            'invitation',
            'validate',
            variables.token,
          ])
        : undefined;
      const resolvedSchoolName = data.schoolName || validatedInvite?.schoolName;

      if (schoolId) {
        setSchoolCookie(schoolId, true);
      }
      useSchoolStore.getState().clearSchool();
      if (resolvedSchoolName) {
        useSchoolStore.getState().setSchoolName(resolvedSchoolName);
      }

      const name =
        data.user.fullName ||
        variables.fullName ||
        (variables.firstName ? `${variables.firstName} ${variables.lastName ?? ''}`.trim() : null) ||
        'User';

      setUser({
        id: data.user.id,
        fullName: data.user.fullName,
        name,
        email: data.user.email,
        role: data.role,
        schoolId,
        classId: data.classId,
        memberships: schoolId
          ? [
              {
                schoolId,
                role: data.role,
                schoolName: resolvedSchoolName || '',
                status: 'active',
                classId: data.classId,
              },
            ]
          : undefined,
      });

      if (data.user.email) {
        const canonicalRole = normalizeRole(data.role);
        useInvitationsStore.getState().markAccepted(data.user.email, {
          teacherId: canonicalRole === 'teacher' ? data.user.id : undefined,
          name,
        });
      }

      queryClient.invalidateQueries({ queryKey: teacherQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: classQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: ['parents'] });
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['invitations'] });
    },
  });
}

/**
 * Hook to fetch pending invitations for the currently authenticated user.
 */
export function usePendingInvitations(enabled: boolean = true) {
  return useQuery({
    queryKey: ['invitations', 'pending'],
    queryFn: fetchPendingInvitations,
    enabled,
    staleTime: 60 * 1000,
  });
}

/**
 * Hook for an existing authenticated user to accept the invitation.
 * Establishes the role strictly from the backend response without premature navigation so
 * the caller can display InviteSuccess (or navigate in modal flows).
 */
export function useAcceptExistingUser() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);

  return useMutation({
    mutationFn: (payload: AcceptExistingPayload) => {
      if (payload.token && useInvitationsStore.getState().isInvitationCancelled(payload.token)) {
        throw new Error(
          'This invitation is no longer valid. The link may have been revoked or cancelled by an administrator.'
        );
      }
      return acceptExistingUserInvitation(payload);
    },
    onSuccess: (data, variables) => {
      const currentUser = useAuthStore.getState().user;
      const validatedInvite = variables.token
        ? queryClient.getQueryData<ValidateInvitationResponse>([
            'invitation',
            'validate',
            variables.token,
          ])
        : undefined;
      const resolvedSchoolName = data.schoolName || validatedInvite?.schoolName;

      if (data.schoolId) {
        setSchoolCookie(data.schoolId, true);
      }
      if (resolvedSchoolName) {
        useSchoolStore.getState().setSchoolName(resolvedSchoolName);
      }

      const resolvedRole = data.role ?? currentUser?.role;
      const nextSchoolId = data.schoolId ?? currentUser?.schoolId;
      const existingMemberships = currentUser?.memberships ?? [];
      const updatedMemberships = nextSchoolId
        ? [
            ...existingMemberships.filter((m) => m.schoolId !== nextSchoolId),
            {
              schoolId: nextSchoolId,
              role: String(resolvedRole || ''),
              schoolName: resolvedSchoolName || '',
              status: 'active',
              classId: data.classId ?? currentUser?.classId,
            },
          ]
        : existingMemberships;

      setUser({
        id: currentUser?.id,
        fullName: currentUser?.fullName,
        name: currentUser?.name ?? 'User',
        email: currentUser?.email ?? '',
        schoolId: nextSchoolId,
        classId: data.classId ?? currentUser?.classId,
        role: resolvedRole,
        memberships: updatedMemberships.length > 0 ? updatedMemberships : undefined,
      });

      if (currentUser?.email) {
        const canonicalRole = normalizeRole(resolvedRole);
        useInvitationsStore.getState().markAccepted(currentUser.email, {
          teacherId: canonicalRole === 'teacher' ? currentUser.id : undefined,
          name: currentUser.name,
        });
      }

      queryClient.invalidateQueries({ queryKey: teacherQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: classQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: ['parents'] });
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['invitations'] });
      queryClient.invalidateQueries({ queryKey: ['invitations', 'pending'] });
    },
  });
}

/**
 * Hook to decline an invitation.
 */
export function useDeclineInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: DeclineInvitationPayload) =>
      declineInvitation(payload),
    onSuccess: (_data, variables) => {
      if (variables.token) {
        useInvitationsStore.getState().markDeclined(variables.token);
      } else if (variables.invitationId) {
        useInvitationsStore.getState().markDeclined(variables.invitationId);
      }
      queryClient.invalidateQueries({ queryKey: teacherQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: ['invitations'] });
      queryClient.invalidateQueries({ queryKey: ['invitations', 'pending'] });
      if (variables.token) {
        queryClient.invalidateQueries({ queryKey: ['invitation', 'validate', variables.token] });
      }
    },
  });
}

// Backward-compatible aliases for existing imports
export const useAcceptNewTeacher = useAcceptNewUser;
export const useAcceptExistingTeacher = useAcceptExistingUser;
