'use client';

import { cn } from '@/lib/utils';
import type { ProxyContactStatus } from '@/lib/types';

const STATUS_CONFIG: Record<ProxyContactStatus, { label: string; className: string }> = {
  researched: { label: 'Researched', className: 'bg-muted text-muted-foreground' },
  ready:       { label: 'Ready',      className: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
  sent:        { label: 'Sent',       className: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300' },
  engaged:     { label: 'Engaged',    className: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' },
  'call-booked': { label: 'Call Booked', className: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300' },
  decision:    { label: 'Decision',   className: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300' },
  'closed-won': { label: 'Closed Won', className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
  'closed-lost': { label: 'Closed Lost', className: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' },
  archived:    { label: 'Archived',   className: 'bg-muted/50 text-muted-foreground/60' },
};

interface ContactStatusBadgeProps {
  status: ProxyContactStatus;
  className?: string;
}

export function ContactStatusBadge({ status, className }: ContactStatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.researched;
  return (
    <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium', config.className, className)}>
      {config.label}
    </span>
  );
}

export { STATUS_CONFIG };
