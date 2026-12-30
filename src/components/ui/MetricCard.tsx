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
}

/**
 * Clean flat KPI cell designed to sit inside a hairline-divided ledger strip
 * rather than as an isolated floating box.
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
}: MetricCardProps) {
  return (
    <div className="flex h-full min-w-0 flex-col justify-between py-4 sm:px-5 sm:first:pl-0 sm:last:pr-0">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
            {label}
          </span>
          {icon ? (
            <span className="text-brand-700/80" aria-hidden="true">
              {icon}
            </span>
          ) : null}
        </div>
        <p className="tabular-nums mt-2 text-2xl font-semibold tracking-tight text-ink-primary sm:text-[26px]">
          {value}
        </p>
        {subtext ? <p className="mt-1 text-xs leading-5 text-ink-secondary">{subtext}</p> : null}
      </div>

      {statusLabel || sourceId ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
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
