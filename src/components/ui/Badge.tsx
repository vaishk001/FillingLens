import type { ReactNode } from 'react';

export type BadgeVariant =
  'reported' | 'revised' | 'missing' | 'suspicious' | 'resolved' | 'info' | 'source';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  reported: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  revised: 'bg-violet-500/15 text-violet-300 border-violet-400/30',
  missing: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
  suspicious: 'bg-amber-500/15 text-amber-200 border-amber-400/35',
  resolved: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  info: 'bg-white/8 text-ink-secondary border-white/15',
  source: 'bg-slate-900/75 text-cyan-300 border-cyan-400/30 font-mono',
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
