import type { ReactNode } from 'react';

export type BadgeVariant =
  'reported' | 'revised' | 'missing' | 'suspicious' | 'resolved' | 'info' | 'source';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  reported: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  revised: 'bg-brand-50 text-brand-800 border-brand-200',
  missing: 'bg-slate-100 text-slate-700 border-slate-300',
  suspicious: 'bg-amber-50 text-amber-900 border-amber-300',
  resolved: 'bg-sky-50 text-sky-800 border-sky-200',
  info: 'bg-surface-subtle text-ink-secondary border-border-subtle',
  source: 'bg-white text-brand-800 border-brand-200 font-mono',
};

export interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

export function Badge({ variant = 'info', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
