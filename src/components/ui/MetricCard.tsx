import type { ReactNode } from 'react';
import { Badge, type BadgeVariant } from './Badge';

export interface MetricCardProps {
  label: string;
  value: string;
  subtext?: string;
  statusLabel?: string;
  statusVariant?: BadgeVariant;
  sourceId?: string | null;
  onSelectSource?: (filingId: string) => void;
  icon?: ReactNode;
  accentClass?: string;
  animationClass?: string;
}

/**
 * Elevated glassmorphic KPI tile with crisp top accent line and micro-lift hover.
 */
export function MetricCard({
  label,
  value,
  subtext,
  statusLabel,
  statusVariant = 'reported',
  sourceId,
  onSelectSource,
  icon,
  accentClass = 'from-brand-600 to-indigo-500',
  animationClass = '',
}: MetricCardProps) {
  return (
    <div
      className={`glass-tile relative flex h-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl p-5 ${animationClass}`}
    >
      <div
        className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accentClass}`}
        aria-hidden="true"
      />

      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
            {label}
          </span>
          {icon ? (
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700"
              aria-hidden="true"
            >
              {icon}
            </span>
          ) : null}
        </div>
        <p className="tabular-nums mt-2.5 text-2xl font-bold tracking-tight text-ink-primary sm:text-[28px]">
          {value}
        </p>
        {subtext ? (
          <p className="mt-1 text-xs leading-5 font-medium text-ink-secondary">{subtext}</p>
        ) : null}
      </div>

      {statusLabel || sourceId ? (
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-border-subtle/60 pt-3">
          {statusLabel ? (
            <Badge variant={statusVariant} className="text-[11px]">
              {statusLabel}
            </Badge>
          ) : null}
          {sourceId ? (
            onSelectSource ? (
              <button
                type="button"
                onClick={() => {
                  onSelectSource(sourceId);
                }}
                className="cursor-pointer font-mono text-[11px] font-medium text-brand-700 underline decoration-brand-200 underline-offset-2 transition-colors hover:text-brand-950"
              >
                [{sourceId}]
              </button>
            ) : (
              <Badge variant="source">[{sourceId}]</Badge>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
