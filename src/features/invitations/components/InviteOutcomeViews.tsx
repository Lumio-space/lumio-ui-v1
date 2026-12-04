'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRightIcon,
  ClockIcon,
  LinkIcon,
  CheckCircle2Icon,
  XCircleIcon,
  RefreshCwIcon,
  CopyIcon,
  CheckIcon,
} from 'lucide-react';
import { InviteLayout } from '@/components/invite/InviteLayout';
import { Button } from '@/components/ui/button';
import type { InvitePayload } from '@/components/invite/inviteTypes';
import { cn } from '@/lib/utils';
import { formatInviteDate, type ResolvedInviteOutcome } from './inviteUtils';

export function OutcomeCard({
  icon,
  tone,
  title,
  description,
  children,
}: {
  icon: React.ReactNode;
  tone: 'gold' | 'red' | 'green' | 'slate';
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  const tones = {
    gold: 'bg-gold-50 text-gold-500',
    red: 'bg-red-50 text-red-500',
    green: 'bg-emerald-50 text-emerald-600',
    slate: 'bg-slate-100 text-slate-500',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3 }}
      className="text-center"
      role="alert"
    >
      <div
        className={cn(
          'mx-auto flex h-16 w-16 items-center justify-center rounded-2xl',
          tones[tone]
        )}
      >
        {icon}
      </div>
      <h1 className="mt-5 font-display text-2xl font-extrabold text-slate-900">
        {title}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-500">{description}</p>
      <div className="mt-7 space-y-3">{children}</div>
    </motion.div>
  );
}

export function SchoolContext({
  school,
  inviter,
  email,
}: {
  school: { name: string; initials?: string; location?: string };
  inviter?: { name?: string; title?: string; avatar?: string };
  email?: string;
}) {
  const initials = school.initials || '';
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-soft">
      <div className="flex items-center gap-3">
        {initials ? (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-400 font-display text-sm font-extrabold text-indigo-900">
            {initials}
          </div>
        ) : null}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-800">
            {school.name || 'Your School'}
          </p>
          {school.location ? (
            <p className="truncate text-xs text-slate-400">{school.location}</p>
          ) : null}
        </div>
      </div>
      <div className="mt-3 space-y-1.5 border-t border-slate-50 pt-3 text-xs">
        {inviter?.name ? (
          <p className="flex items-center justify-between gap-3">
            <span className="text-slate-400">Invited by</span>
            <span className="truncate font-semibold text-slate-700">
              {inviter.name}
            </span>
          </p>
        ) : null}
        {email && (
          <p className="flex items-center justify-between gap-3">
            <span className="text-slate-400">Sent to</span>
            <span className="truncate font-semibold text-slate-700">{email}</span>
          </p>
        )}
      </div>
    </div>
  );
}

interface InvitationOutcomeScreenProps {
  outcome: Exclude<ResolvedInviteOutcome, 'valid'> | 'missing';
  invite: InvitePayload;
  onRetry?: () => void;
  onChangeMind?: () => void;
}

export function InvitationOutcomeScreen({
  outcome,
  invite,
  onRetry,
  onChangeMind,
}: InvitationOutcomeScreenProps) {
  const [showContactHelp, setShowContactHelp] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  async function handleCopyReference() {
    const details = [
      invite.school.name ? `School: ${invite.school.name}` : null,
      invite.invitee.email ? `Email: ${invite.invitee.email}` : null,
      invite.inviter?.name ? `Invited by: ${invite.inviter.name}` : null,
      invite.expiresOn ? `Expired on: ${formatInviteDate(invite.expiresOn)}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(details || 'Expired Lumio invitation');
        setCopiedRef(true);
        setTimeout(() => setCopiedRef(false), 2500);
      }
    } catch {
      // Clipboard write unavailable in restricted browser contexts
    }
  }

  if (outcome === 'missing') {
    return (
      <InviteLayout invite={invite} showContext={false}>
        <OutcomeCard
          icon={<LinkIcon className="h-8 w-8" />}
          tone="red"
          title="Missing Invitation Link"
          description="No invitation token was found in your URL. Please click the full link provided in your invitation email."
        >
          <Link href="/login" className="block">
            <Button
              size="xl"
              className="w-full"
              rightIcon={<ArrowRightIcon className="h-4 w-4" />}
            >
              Go to sign in
            </Button>
          </Link>
        </OutcomeCard>
      </InviteLayout>
    );
  }

  if (outcome === 'networkError') {
    return (
      <InviteLayout invite={invite} showContext={false}>
        <OutcomeCard
          icon={<RefreshCwIcon className="h-8 w-8" />}
          tone="gold"
          title="Unable to verify invitation"
          description="We could not reach the server to verify your invitation. Please check your internet connection and try again."
        >
          {onRetry && (
            <Button
              size="xl"
              className="w-full"
              onClick={onRetry}
              leftIcon={<RefreshCwIcon className="h-4 w-4" />}
            >
              Retry verification
            </Button>
          )}
          <Link href="/login" className="block">
            <Button variant="ghost" size="xl" className="w-full">
              Back to sign in
            </Button>
          </Link>
        </OutcomeCard>
      </InviteLayout>
    );
  }

  if (outcome === 'cancelled') {
    return (
      <InviteLayout invite={invite} showContext={false}>
        <OutcomeCard
          icon={<XCircleIcon className="h-8 w-8" />}
          tone="red"
          title="This invitation is no longer valid"
          description="This invitation is no longer valid. The link may have been revoked or cancelled by an administrator."
        >
          <SchoolContext
            school={invite.school}
            inviter={invite.inviter}
            email={invite.invitee.email}
          />
          <p className="text-sm text-slate-500">
            If you need access to this school, please contact your administrator for a new invitation link.
          </p>
          <Link href="/login" className="block">
            <Button size="xl" className="w-full">
              Go to sign in
            </Button>
          </Link>
        </OutcomeCard>
      </InviteLayout>
    );
  }

  if (outcome === 'expired') {
    return (
      <InviteLayout invite={invite} showContext={false}>
        <OutcomeCard
          icon={<ClockIcon className="h-8 w-8" />}
          tone="gold"
          title="This invitation has expired"
          description={`Invitation links stay valid for 7 days. This one expired${
            invite.expiresOn ? ` on ${formatInviteDate(invite.expiresOn)}` : ''
          }, so it can no longer be used to join.`}
        >
          <SchoolContext
            school={invite.school}
            inviter={invite.inviter}
            email={invite.invitee.email}
          />
          <p className="text-sm text-slate-500">
            Nothing is wrong with your account — you simply need a fresh link.
          </p>
          <Button
            type="button"
            size="xl"
            className="w-full"
            onClick={() => setShowContactHelp((prev) => !prev)}
          >
            Contact school administrator
          </Button>
          {showContactHelp && (
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-4 text-left text-xs text-indigo-950 space-y-2.5">
              <p className="font-semibold">
                Ask {invite.inviter?.name || 'your school administrator'} at{' '}
                {invite.school.name || 'your school'} to send a new invitation
                {invite.invitee.email ? ` to ${invite.invitee.email}` : ''}.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyReference}
                leftIcon={
                  copiedRef ? (
                    <CheckIcon className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <CopyIcon className="h-3.5 w-3.5" />
                  )
                }
              >
                {copiedRef ? 'Copied invitation details' : 'Copy invitation details'}
              </Button>
            </div>
          )}
          <Link href="/login" className="block">
            <Button variant="ghost" size="xl" className="w-full">
              Back to sign in
            </Button>
          </Link>
        </OutcomeCard>
      </InviteLayout>
    );
  }

  if (outcome === 'used') {
    return (
      <InviteLayout invite={invite} showContext={false}>
        <OutcomeCard
          icon={<CheckCircle2Icon className="h-8 w-8" />}
          tone="green"
          title="This invitation has already been used"
          description={`Good news — an account for ${
            invite.invitee.email || 'this email'
          } already exists at ${invite.school.name || 'this school'}. Just sign in to continue.`}
        >
          <SchoolContext school={invite.school} inviter={invite.inviter} />
          <Link href="/login" className="block">
            <Button
              size="xl"
              className="w-full"
              rightIcon={<ArrowRightIcon className="h-4 w-4" />}
            >
              Sign in to Lumio
            </Button>
          </Link>
          <Link href="/forgot-password" className="block">
            <Button variant="ghost" size="xl" className="w-full">
              Forgot your password?
            </Button>
          </Link>
        </OutcomeCard>
      </InviteLayout>
    );
  }

  if (outcome === 'declined') {
    return (
      <InviteLayout invite={invite} showContext={false}>
        <OutcomeCard
          icon={<XCircleIcon className="h-8 w-8" />}
          tone="slate"
          title="Invitation declined"
          description={
            invite.inviter?.name
              ? `We've let ${invite.inviter.name} know that you won't be joining ${invite.school.name} for now. You can still accept while the link is valid.`
              : `You've declined the invitation to join ${invite.school.name || 'this school'}. You can still accept while the link is valid.`
          }
        >
          {onChangeMind && (
            <Button
              size="xl"
              variant="outline"
              className="w-full"
              onClick={onChangeMind}
            >
              Change my mind
            </Button>
          )}
          <Link href="/login" className="block">
            <Button variant="ghost" size="xl" className="w-full">
              Back to sign in
            </Button>
          </Link>
        </OutcomeCard>
      </InviteLayout>
    );
  }

  return (
    <InviteLayout invite={invite} showContext={false}>
      <OutcomeCard
        icon={<LinkIcon className="h-8 w-8" />}
        tone="red"
        title="This invitation link isn't valid"
        description="The link may be incomplete, mistyped, or it may have been revoked. Open the most recent invitation email and tap the link again."
      >
        <div className="rounded-xl bg-slate-50 p-4 text-left text-sm text-slate-500">
          <p className="font-semibold text-slate-700">Things to check</p>
          <ul className="mt-2 space-y-1.5">
            <li>· Copy the full link, including everything after the slash</li>
            <li>· Make sure you opened the newest invitation email</li>
            <li>· Ask your school to reissue the invitation</li>
          </ul>
        </div>
        <Link href="/login" className="block">
          <Button size="xl" className="w-full">
            Go to sign in
          </Button>
        </Link>
      </OutcomeCard>
    </InviteLayout>
  );
}
