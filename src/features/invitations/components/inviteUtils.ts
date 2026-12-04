import { format } from 'date-fns';
import {
  ROLE_META,
  type InvitePayload,
  type InviteRole,
  type InviteState,
} from '@/components/invite/inviteTypes';
import { GRADE_LEVEL_LABELS, composeClassName } from '@/features/classes/constants';
import { useInvitationsStore } from '@/stores/invitations.store';
import type { ValidateInvitationResponse } from '../types';

export type ResolvedInviteOutcome =
  | InviteState
  | 'declined'
  | 'cancelled'
  | 'networkError';

export function deriveSchoolInitials(name?: string): string | undefined {
  if (!name?.trim()) return undefined;
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function formatInviteDate(dateStr?: string): string {
  if (!dateStr) return '7 days';
  try {
    return format(new Date(dateStr), 'd MMMM yyyy');
  } catch {
    return dateStr;
  }
}

export function resolveInviteRole(rawRole?: string): InviteRole {
  const normalized = rawRole?.toLowerCase();
  if (normalized === 'student' || normalized === 'parent' || normalized === 'teacher') {
    return normalized;
  }
  return 'teacher';
}

export function buildInvitePayload(
  token: string,
  inviteData?: ValidateInvitationResponse,
  overrideFirstName?: string,
  overrideLastName?: string,
  state: InviteState = 'valid'
): InvitePayload {
  const inviteRole = resolveInviteRole(inviteData?.role);
  const schoolName = inviteData?.schoolName || '';
  const inviterName = inviteData?.inviterName || undefined;

  return {
    token,
    role: inviteRole,
    state,
    existingAccount: Boolean(inviteData?.isExistingUser),
    invitee: {
      firstName: overrideFirstName || inviteData?.inviteeName || undefined,
      lastName: overrideLastName || '',
      email: inviteData?.email || '',
    },
    school: {
      name: schoolName,
      initials: inviteData?.schoolInitials || deriveSchoolInitials(schoolName),
      location: inviteData?.schoolLocation || undefined,
      logo: inviteData?.schoolLogo,
    },
    inviter: inviterName
      ? {
          name: inviterName,
          title: inviteData?.inviterRole || undefined,
        }
      : undefined,
    message: inviteData?.message,
    sentOn: '',
    expiresOn: inviteData?.expiresAt || '',
  };
}

export function resolveAssignedClassInfo(inviteData?: ValidateInvitationResponse) {
  const targetClass = inviteData?.class;
  const classDepartment =
    targetClass?.department && targetClass.department !== 'Nill'
      ? targetClass.department
      : undefined;
  const assignedClassName = targetClass
    ? composeClassName(
        GRADE_LEVEL_LABELS[targetClass.grade] ?? targetClass.grade,
        classDepartment,
        targetClass.section
      )
    : undefined;

  return { classDepartment, assignedClassName };
}

export function resolveInvitationOutcome(params: {
  token: string;
  inviteData?: ValidateInvitationResponse;
  isError: boolean;
  validateError: unknown;
  localState?: ResolvedInviteOutcome | null;
}): ResolvedInviteOutcome {
  const { token, inviteData, isError, validateError, localState } = params;

  const isCancelledByAdmin =
    useInvitationsStore.getState().isInvitationCancelled(token) ||
    Boolean(
      inviteData?.email &&
        useInvitationsStore.getState().isInvitationCancelled(inviteData.email)
    );

  if (isCancelledByAdmin) {
    return 'cancelled';
  }

  if (localState) {
    return localState;
  }

  if (isError) {
    const errorMsg =
      validateError instanceof Error ? validateError.message.toLowerCase() : '';
    if (
      errorMsg.includes('network') ||
      errorMsg.includes('failed to fetch') ||
      errorMsg.includes('connect')
    ) {
      return 'networkError';
    }
    if (
      errorMsg.includes('revoked') ||
      errorMsg.includes('cancel') ||
      errorMsg.includes('no longer valid')
    ) {
      return 'cancelled';
    }
    if (errorMsg.includes('already') || errorMsg.includes('accepted')) {
      return 'used';
    }
    if (errorMsg.includes('decline')) {
      return 'declined';
    }
    if (errorMsg.includes('expired') && !errorMsg.includes('invalid')) {
      return 'expired';
    }
    return 'invalid';
  }

  if (inviteData) {
    const status = inviteData.status?.toLowerCase();
    if (status === 'revoked' || status === 'cancelled') {
      return 'cancelled';
    }
    if (status === 'expired') {
      return 'expired';
    }
    if (status === 'accepted' || status === 'used') {
      return 'used';
    }
    if (status === 'declined') {
      return 'declined';
    }
  }

  return 'valid';
}

export function getRoleInvitePageTitle(
  inviteRole: InviteRole,
  step: 'details' | 'setup' | 'login' | 'success'
): string {
  const label = ROLE_META[inviteRole]?.label ?? 'Account';
  if (step === 'setup') return `Set Up Account — ${label} Invitation | Lumio`;
  if (step === 'login') return `Sign In to Accept — ${label} Invitation | Lumio`;
  if (step === 'success') return `Welcome to Lumio — ${label} | Lumio`;
  return `${label} Invitation | Lumio`;
}
