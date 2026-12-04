'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { InviteDetailsView } from './InviteDetailsView';
import { InviteSetupView } from './InviteSetupView';
import { InviteLoginView } from './InviteLoginView';

export type InviteStep = 'details' | 'setup' | 'login';

export interface AcceptInviteViewProps {
  initialStep?: InviteStep;
}

function normalizeStep(value: string | null): InviteStep | null {
  if (value === 'details' || value === 'setup' || value === 'login') {
    return value;
  }
  return null;
}

export function AcceptInviteView({ initialStep }: AcceptInviteViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const queryStep = normalizeStep(searchParams.get('step'));

  const [step, setStep] = useState<InviteStep>(
    queryStep ?? initialStep ?? 'details'
  );

  // Sync step with URL ?step= query parameter for browser Back/Forward navigation
  useEffect(() => {
    if (queryStep) {
      setStep(queryStep);
    } else if (!initialStep) {
      setStep('details');
    }
  }, [queryStep, initialStep]);

  function navigateToStep(nextStep: InviteStep) {
    setStep(nextStep);

    const params = new URLSearchParams(searchParams.toString());
    if (token && !params.has('token')) {
      params.set('token', token);
    }
    if (nextStep === 'details') {
      params.delete('step');
    } else {
      params.set('step', nextStep);
    }

    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  }

  if (step === 'setup') {
    return (
      <InviteSetupView
        token={token}
        onBack={() => navigateToStep('details')}
      />
    );
  }

  if (step === 'login') {
    return (
      <InviteLoginView
        token={token}
        onBack={() => navigateToStep('details')}
      />
    );
  }

  return (
    <InviteDetailsView
      token={token}
      onAccept={(isExisting) => {
        navigateToStep(isExisting ? 'login' : 'setup');
      }}
    />
  );
}
