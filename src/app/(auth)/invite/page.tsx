import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AcceptInviteView, AcceptInviteSkeleton } from '@/features/invitations';

export const metadata: Metadata = {
  title: 'Accept Invitation',
};

export default function InvitePage() {
  return (
    <Suspense fallback={<AcceptInviteSkeleton />}>
      <AcceptInviteView />
    </Suspense>
  );
}
