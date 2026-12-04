'use client';

import type { ReactNode } from 'react';
import {
  AlertCircleIcon,
  CalendarOffIcon,
  InfoIcon,
  RefreshCwIcon,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/shared/Badge';
import { EmptyState } from '@/components/shared/EmptyState';
import { cn } from '@/lib/utils';

export type PortalStateVariant = 'loading' | 'error' | 'unavailable' | 'empty';

export interface PortalStateCardProps {
  variant: PortalStateVariant;
  title?: string;
  description?: string;
  badgeLabel?: string;
  icon?: ReactNode;
  errorDetail?: string | null;
  onRetry?: () => void;
  retryLabel?: string;
  action?: ReactNode;
  className?: string;
}

export function PortalStateCard({
  variant,
  title,
  description,
  badgeLabel,
  icon,
  errorDetail,
  onRetry,
  retryLabel = 'Try again',
  action,
  className,
}: PortalStateCardProps) {
  if (variant === 'loading') {
    return (
      <Card
        aria-busy="true"
        aria-label={title || 'Loading content'}
        className={cn('border-slate-100 bg-white', className)}
      >
        <CardContent className="space-y-4 p-6 animate-pulse">
          <div className="h-5 w-48 rounded-lg bg-slate-100" />
          <div className="h-4 w-72 max-w-full rounded-lg bg-slate-100" />
          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
            <div className="h-24 rounded-xl bg-slate-100" />
            <div className="h-24 rounded-xl bg-slate-100" />
            <div className="h-24 rounded-xl bg-slate-100" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (variant === 'error') {
    return (
      <Card
        role="alert"
        className={cn('border-red-200 bg-red-50/40', className)}
      >
        <CardContent className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-100 text-red-600">
            {icon || <AlertCircleIcon className="h-6 w-6" aria-hidden="true" />}
          </div>
          <h3 className="mt-4 font-display text-base font-bold text-red-950">
            {title || 'Unable to load information'}
          </h3>
          {description && (
            <p className="mt-1 max-w-md text-sm text-red-800">{description}</p>
          )}
          {errorDetail && (
            <p className="mt-1 max-w-md text-xs text-red-700">{errorDetail}</p>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {onRetry && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
                leftIcon={<RefreshCwIcon className="h-4 w-4" />}
              >
                {retryLabel}
              </Button>
            )}
            {action}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (variant === 'unavailable') {
    return (
      <Card className={cn('border-dashed border-slate-200 bg-slate-50/60', className)}>
        <CardContent className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
            {icon || <InfoIcon className="h-6 w-6" aria-hidden="true" />}
          </div>
          {badgeLabel && (
            <div className="mt-3">
              <Badge tone="slate">{badgeLabel}</Badge>
            </div>
          )}
          <h3 className="mt-3 font-display text-base font-bold text-slate-900">
            {title || 'Information not available yet'}
          </h3>
          {description && (
            <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">
              {description}
            </p>
          )}
          {action && <div className="mt-5">{action}</div>}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn('border-slate-100 bg-white', className)}>
      <EmptyState
        icon={icon || <CalendarOffIcon className="h-6 w-6" aria-hidden="true" />}
        title={title || 'No records found'}
        description={description}
        action={action}
        className="py-12"
      />
    </Card>
  );
}
