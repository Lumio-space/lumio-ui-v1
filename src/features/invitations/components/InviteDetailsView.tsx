'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowRightIcon,
  MailIcon,
  CalendarIcon,
  ShieldCheckIcon,
  UserCheckIcon,
  LogInIcon,
  QuoteIcon,
  CalendarDaysIcon,
  ClipboardListIcon,
  MessageSquareIcon,
  MegaphoneIcon,
  TrendingUpIcon,
  SchoolIcon,
} from 'lucide-react';

import { InviteLayout } from '@/components/invite/InviteLayout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/shared/Badge';
import { Avatar } from '@/components/shared/Avatar';
import { Modal } from '@/components/shared/Modal';
import { ROLE_META } from '@/components/invite/inviteTypes';
import { DEPARTMENT_TONES } from '@/features/classes/constants';
import { useValidateInvitation, useDeclineInvitation } from '../hooks/useAcceptInvitation';
import { AcceptInviteSkeleton } from './AcceptInviteSkeleton';
import { InvitationOutcomeScreen } from './InviteOutcomeViews';
import {
  buildInvitePayload,
  formatInviteDate,
  getRoleInvitePageTitle,
  resolveAssignedClassInfo,
  resolveInvitationOutcome,
  type ResolvedInviteOutcome,
} from './inviteUtils';

const HIGHLIGHT_ICONS = {
  calendar: CalendarDaysIcon,
  results: ClipboardListIcon,
  chat: MessageSquareIcon,
  megaphone: MegaphoneIcon,
  chart: TrendingUpIcon,
};

interface InviteDetailsViewProps {
  token?: string;
  onAccept?: (isExistingAccount: boolean) => void;
  onDecline?: () => void;
}

export function InviteDetailsView({
  token: propToken,
  onAccept,
  onDecline,
}: InviteDetailsViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const token = propToken ?? searchParams.get('token') ?? '';

  const {
    data: inviteData,
    isLoading,
    isError,
    error: validateError,
    refetch,
  } = useValidateInvitation(token);

  const declineMutation = useDeclineInvitation();

  const [localState, setLocalState] = useState<ResolvedInviteOutcome | null>(null);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [declineError, setDeclineError] = useState<string | null>(null);

  const basePath = pathname.startsWith('/accept-invite') ? '/accept-invite' : '/invite';

  const invite = buildInvitePayload(token, inviteData);
  const role = ROLE_META[invite.role] || ROLE_META.teacher;
  const { classDepartment, assignedClassName } = resolveAssignedClassInfo(inviteData);

  const outcome = resolveInvitationOutcome({
    token,
    inviteData,
    isError,
    validateError,
    localState,
  });

  useEffect(() => {
    if (inviteData?.role) {
      document.title = getRoleInvitePageTitle(invite.role, 'details');
    }
  }, [inviteData?.role, invite.role]);

  function handleAccept() {
    if (outcome !== 'valid') {
      return;
    }
    setAccepting(true);
    if (onAccept) {
      onAccept(invite.existingAccount);
      return;
    }
    const target = invite.existingAccount
      ? `${basePath}/login?token=${encodeURIComponent(token)}`
      : `${basePath}/setup?token=${encodeURIComponent(token)}`;
    router.push(target);
  }

  async function handleConfirmDecline() {
    if (token) {
      try {
        setDeclineError(null);
        await declineMutation.mutateAsync({ token });
        setDeclineOpen(false);
        setLocalState('declined');
        onDecline?.();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to decline invitation';
        setDeclineError(msg);
      }
    } else {
      setDeclineOpen(false);
      setLocalState('declined');
      onDecline?.();
    }
  }

  if (!token) {
    return <InvitationOutcomeScreen outcome="missing" invite={invite} />;
  }

  if (isLoading) {
    return <AcceptInviteSkeleton />;
  }

  if (outcome !== 'valid') {
    return (
      <InvitationOutcomeScreen
        outcome={outcome}
        invite={invite}
        onRetry={() => refetch()}
        onChangeMind={outcome === 'declined' ? () => setLocalState('valid') : undefined}
      />
    );
  }

  return (
    <InviteLayout invite={invite}>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        <Badge tone={role.tone} dot>
          {role.label} invitation
        </Badge>
        <h1 className="mt-3 font-display text-2xl font-extrabold leading-tight text-slate-900">
          {invite.invitee.firstName
            ? `Hi ${invite.invitee.firstName}, you’ve been invited to ${invite.school.name}`
            : invite.inviter?.name
            ? `You’ve been invited by ${invite.inviter.name} to join ${invite.school.name}`
            : `You’ve been invited to join ${invite.school.name}`}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Join Lumio as a{' '}
          <span className="font-semibold text-slate-700">
            {role.label.toLowerCase()}
          </span>{' '}
          at {invite.school.name}. {role.blurb}
        </p>

        {/* Existing account notice */}
        {invite.existingAccount && (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-indigo-100 bg-indigo-50 p-4">
            <UserCheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <div>
              <p className="text-sm font-semibold text-indigo-900">
                You already have a Lumio account
              </p>
              <p className="mt-0.5 text-sm text-indigo-700">
                No need to create another one. Sign in and {invite.school.name} will
                be added to your account.
              </p>
            </div>
          </div>
        )}

        {/* Inviter — visible on mobile where the brand panel is hidden */}
        {invite.inviter?.name ? (
          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-soft lg:hidden">
            <Avatar
              name={invite.inviter.name}
              src={invite.inviter.avatar}
              size="md"
            />
            <div className="min-w-0">
              <p className="text-xs text-slate-400">Invited by</p>
              <p className="truncate text-sm font-semibold text-slate-800">
                {invite.inviter.name}
              </p>
              {invite.inviter.title ? (
                <p className="truncate text-xs text-slate-400">
                  {invite.inviter.title}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Invitation message */}
        {invite.message && (
          <blockquote className="mt-5 flex gap-3 rounded-2xl bg-slate-50 p-4">
            <QuoteIcon className="h-4 w-4 shrink-0 text-slate-300" />
            <p className="text-sm italic leading-relaxed text-slate-600">
              {invite.message}
            </p>
          </blockquote>
        )}

        {/* Role Highlights */}
        <ul className="mt-5 space-y-2">
          {role.highlights.map((h) => {
            const Icon = HIGHLIGHT_ICONS[h.icon as keyof typeof HIGHLIGHT_ICONS];
            return (
              <li key={h.label} className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-600">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-sm font-medium text-slate-700">
                  {h.label}
                </span>
              </li>
            );
          })}
        </ul>

        {/* Class Assignment / Placement Card */}
        {assignedClassName && invite.role !== 'parent' && (
          <div className="mt-5 rounded-2xl bg-indigo-50 border border-indigo-100 p-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                <SchoolIcon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-indigo-600">
                  {invite.role === 'teacher' ? 'Assigned Role & Class' : 'Class Placement'}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-bold text-indigo-950 truncate">
                    {invite.role === 'teacher'
                      ? `Form Teacher · ${assignedClassName}`
                      : assignedClassName}
                  </p>
                  {classDepartment && (
                    <Badge
                      tone={
                        DEPARTMENT_TONES[classDepartment as keyof typeof DEPARTMENT_TONES] ||
                        'purple'
                      }
                    >
                      {classDepartment}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Invitation details */}
        <dl className="mt-5 divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-white shadow-soft">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-sm text-slate-500">School</dt>
            <dd className="text-sm font-semibold text-slate-800">
              {invite.school.name}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-sm text-slate-500">Role</dt>
            <dd>
              <Badge tone={role.tone}>{role.label}</Badge>
            </dd>
          </div>
          {assignedClassName && invite.role !== 'parent' && (
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <dt className="text-sm text-slate-500">
                {invite.role === 'teacher' ? 'Assigned Class' : 'Class Placement'}
              </dt>
              <dd className="flex items-center gap-2 font-semibold text-slate-800">
                <span>{assignedClassName}</span>
                {classDepartment && (
                  <Badge
                    tone={
                      DEPARTMENT_TONES[classDepartment as keyof typeof DEPARTMENT_TONES] ||
                      'purple'
                    }
                  >
                    {classDepartment}
                  </Badge>
                )}
              </dd>
            </div>
          )}
          {invite.inviter?.name ? (
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <dt className="text-sm text-slate-500">Invited by</dt>
              <dd className="truncate text-sm font-semibold text-slate-800">
                {invite.inviter.name}
              </dd>
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="flex items-center gap-1.5 text-sm text-slate-500">
              <MailIcon className="h-4 w-4 text-slate-400" />
              Email
            </dt>
            <dd className="truncate text-sm font-semibold text-slate-800">
              {invite.invitee.email}
            </dd>
          </div>
        </dl>

        {/* Expiry notice */}
        {invite.expiresOn && (
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-gold-50 px-4 py-3 text-sm text-gold-700">
            <CalendarIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              This invitation expires on{' '}
              <span className="font-bold">{formatInviteDate(invite.expiresOn)}</span>.
            </span>
          </div>
        )}

        {/* Actions */}
        <div className="mt-6 space-y-3">
          <Button
            size="xl"
            className="w-full"
            loading={accepting}
            onClick={handleAccept}
            leftIcon={
              !accepting && invite.existingAccount ? (
                <LogInIcon className="h-4 w-4" />
              ) : undefined
            }
            rightIcon={
              accepting || invite.existingAccount ? undefined : (
                <ArrowRightIcon className="h-4 w-4" />
              )
            }
          >
            {accepting
              ? 'Just a moment…'
              : invite.existingAccount
              ? 'Sign in to accept'
              : 'Accept invitation'}
          </Button>
          <Button
            variant="outline"
            size="xl"
            className="w-full"
            onClick={() => setDeclineOpen(true)}
          >
            Decline
          </Button>
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-xs text-slate-400">
          <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0" />
          By accepting you agree to Lumio&rsquo;s Terms and Privacy Policy.
        </p>
      </motion.div>

      {/* Decline confirmation modal */}
      <Modal
        open={declineOpen}
        onClose={() => {
          setDeclineOpen(false);
          setDeclineError(null);
        }}
        title="Decline this invitation?"
        description={
          invite.inviter?.name
            ? `${invite.inviter.name} will be notified that you declined. You can still accept it later while the link is valid.`
            : 'Your school administrator will be notified that you declined. You can still accept it later while the link is valid.'
        }
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setDeclineOpen(false);
                setDeclineError(null);
              }}
            >
              Keep invitation
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDecline}
              loading={declineMutation.isPending}
            >
              Decline invitation
            </Button>
          </>
        }
      >
        {declineError && (
          <div
            role="alert"
            className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {declineError}
          </div>
        )}
        <p className="text-sm text-slate-500">
          You were invited to join{' '}
          <span className="font-semibold text-slate-700">
            {invite.school.name}
          </span>{' '}
          as a {role.label.toLowerCase()}.
        </p>
      </Modal>
    </InviteLayout>
  );
}
