import type { ReactNode } from 'react';
import { Badge, type BadgeVariant } from './Badge';
import { Card } from './Card';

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
    <Card className="flex h-full flex-col justify-between p-5">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-medium tracking-wide text-ink-secondary uppercase">
            {label}
          </span>
          {icon ? (
            <span className="text-brand-700" aria-hidden="true">
              {icon}
            </span>
          ) : null}
        </div>
        <p className="tabular-nums mt-2.5 text-2xl font-semibold tracking-tight text-ink-primary">
          {value}
        </p>
        {subtext ? <p className="mt-1 text-xs leading-5 text-ink-secondary">{subtext}</p> : null}
      </div>

      {statusLabel || sourceId ? (
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-border-subtle pt-3">
          {statusLabel ? <Badge variant={statusVariant}>{statusLabel}</Badge> : null}
          {sourceId ? (
            onSelectSource ? (
              <button
                type="button"
                onClick={() => {
                  onSelectSource(sourceId);
                }}
                className="cursor-pointer rounded-md border border-brand-200 bg-white px-2 py-0.5 font-mono text-xs font-medium text-brand-800 transition-colors hover:bg-brand-50"
              >
                [{sourceId}]
              </button>
            ) : (
              <Badge variant="source">[{sourceId}]</Badge>
            )
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
