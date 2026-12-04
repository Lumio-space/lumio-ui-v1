'use client';

import {
  InfoIcon,
  MailIcon,
  MailQuestionIcon,
  UserCheckIcon,
} from 'lucide-react';
import { Modal } from '@/components/shared/Modal';
import { Button } from '@/components/ui/button';

export interface MessageTeacherModalProps {
  open: boolean;
  onClose: () => void;
  teacherName: string;
  teacherEmail?: string;
  studentName: string;
  className?: string;
}

function getVerifiedEmail(email?: string): string | null {
  const trimmed = email?.trim();
  if (!trimmed || !trimmed.includes('@')) {
    return null;
  }
  return trimmed;
}

export function MessageTeacherModal({
  open,
  onClose,
  teacherName,
  teacherEmail,
  studentName,
  className,
}: MessageTeacherModalProps) {
  const verifiedEmail = getVerifiedEmail(teacherEmail);
  const mailtoSubject = encodeURIComponent(`Inquiry regarding ${studentName}`);
  const mailtoHref = verifiedEmail
    ? `mailto:${verifiedEmail}?subject=${mailtoSubject}`
    : null;
  const description = className
    ? `Form teacher for ${studentName} (${className})`
    : `Form teacher for ${studentName}`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Contact ${teacherName}`}
      description={description}
      size="md"
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onClose}>
            Close
          </Button>
          {mailtoHref && (
            <a
              href={mailtoHref}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-900 to-indigo-700 px-4 text-sm font-semibold text-white shadow-soft transition-all hover:opacity-95"
            >
              <MailIcon className="h-4 w-4" aria-hidden="true" />
              Email teacher
            </a>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
            <UserCheckIcon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900">{teacherName}</p>
            <p className="truncate text-xs text-slate-500">
              {verifiedEmail || 'Verified email address unavailable'}
            </p>
          </div>
        </div>

        <div
          role="note"
          className="flex items-start gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4"
        >
          <InfoIcon
            className="mt-0.5 h-5 w-5 shrink-0 text-indigo-700"
            aria-hidden="true"
          />
          <div className="space-y-1 text-xs leading-relaxed text-slate-600">
            <p className="font-semibold text-slate-900">
              In-app messaging is not yet available
            </p>
            <p>
              Direct parent-to-teacher messaging inside Lumio is not connected
              to a school messaging endpoint yet, so notes cannot be sent or
              tracked from this modal.
            </p>
          </div>
        </div>

        {!mailtoHref && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs text-amber-900">
            <MailQuestionIcon
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <p>
              No verified email address was returned for {teacherName}. Please
              contact the school office if you need to reach them directly.
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}
