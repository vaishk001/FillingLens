import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Info, ShieldCheck } from 'lucide-react';
import type {
  DataQualityFinding,
  DataQualityReport,
  DataQualityStatus,
} from '../../types/intelligence';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { SectionHeading } from '../ui/SectionHeading';

export interface DataQualitySectionProps {
  dataQuality: DataQualityReport;
  onSelectSource: (filingId: string) => void;
}

type FilterStatus = 'all' | DataQualityStatus;

function getStatusMeta(status: DataQualityStatus): {
  label: string;
  badgeVariant: BadgeVariant;
  accentBorder: string;
  icon: typeof AlertTriangle;
} {
  switch (status) {
    case 'needs_verification':
      return {
        label: 'Needs verification',
        badgeVariant: 'suspicious',
        accentBorder: 'border-l-amber-500',
        icon: AlertTriangle,
      };
    case 'resolved':
      return {
        label: 'Resolved',
        badgeVariant: 'resolved',
        accentBorder: 'border-l-sky-500',
        icon: CheckCircle2,
      };
    case 'informational':
      return {
        label: 'Informational',
        badgeVariant: 'info',
        accentBorder: 'border-l-border-strong',
        icon: Info,
      };
  }
}

function formatEvidenceValue(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

function FindingRow({
  finding,
  onSelectSource,
}: {
  finding: DataQualityFinding;
  onSelectSource: (filingId: string) => void;
}) {
  const meta = getStatusMeta(finding.status);
  const Icon = meta.icon;
  const originalEntries = Object.entries(finding.originalValues);
  const evidenceEntries = Object.entries(finding.evidence);
  const hasDetails = originalEntries.length > 0 || evidenceEntries.length > 0;

  return (
    <div className={`border-l-[3px] py-5 pl-4 sm:pl-5 ${meta.accentBorder}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={meta.badgeVariant}>
            <Icon className="h-3 w-3" aria-hidden="true" />
            {meta.label}
          </Badge>
          {finding.financialYear ? (
            <span className="text-xs font-medium text-ink-secondary">
              FY {finding.financialYear}
            </span>
          ) : null}
          <span className="font-mono text-[10px] text-ink-muted">{finding.code}</span>
        </div>

        {finding.filingIds.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {finding.filingIds.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectSource(id);
                }}
                className="cursor-pointer font-mono text-[11px] font-medium text-brand-700 underline decoration-brand-200 underline-offset-2 transition-colors hover:text-brand-950"
              >
                [{id}]
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <h3 className="mt-2 text-sm font-semibold tracking-tight text-ink-primary sm:text-base">
        {finding.title}
      </h3>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-ink-secondary">{finding.explanation}</p>

      <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-5 text-ink-secondary">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" aria-hidden="true" />
        <span>
          <strong className="font-semibold text-ink-primary">How handled:</strong>{' '}
          {finding.handlingDecision}
        </span>
      </p>

      {hasDetails ? (
        <details className="group mt-2.5">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-950">
            <ChevronDown
              className="h-3.5 w-3.5 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
            Original values &amp; evidence
          </summary>
          <div className="mt-2 grid gap-4 border-t border-border-subtle bg-surface-subtle/50 px-3.5 py-3 text-xs sm:grid-cols-2">
            {originalEntries.length > 0 ? (
              <div>
                <p className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                  Original Values
                </p>
                <dl className="mt-1.5 space-y-1">
                  {originalEntries.map(([key, value]) => (
                    <div key={key} className="flex justify-between gap-3">
                      <dt className="text-ink-secondary">{key}</dt>
                      <dd className="tabular-nums text-right font-mono text-[11px] text-ink-primary">
                        {formatEvidenceValue(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}

            {evidenceEntries.length > 0 ? (
              <div className="min-w-0">
                <p className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                  Supporting Evidence
                </p>
                <dl className="mt-1.5 space-y-1">
                  {evidenceEntries.map(([key, value]) => (
                    <div
                      key={key}
                      className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-3"
                    >
                      <dt className="text-ink-secondary">{key}</dt>
                      <dd
                        className="tabular-nums font-mono text-[11px] break-all text-ink-primary sm:text-right"
                        title={formatEvidenceValue(value)}
                      >
                        {formatEvidenceValue(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </div>
        </details>
      ) : null}
    </div>
  );
}

export function DataQualitySection({ dataQuality, onSelectSource }: DataQualitySectionProps) {
  const [filter, setFilter] = useState<FilterStatus>('all');
  const { summary, findings } = dataQuality;

  const filteredFindings = useMemo(() => {
    const base =
      filter === 'all' ? findings : findings.filter((finding) => finding.status === filter);
    const rank: Record<DataQualityStatus, number> = {
      needs_verification: 0,
      resolved: 1,
      informational: 2,
    };
    return [...base].sort((a, b) => rank[a.status] - rank[b.status]);
  }, [findings, filter]);

  return (
    <section id="quality" aria-labelledby="quality-heading" className="space-y-6">
      <SectionHeading
        id="quality-heading"
        eyebrow="Audit & Transparency"
        title="Data Quality & Handling Decisions"
        description="Every data inconsistency, automated normalization, and unresolved anomaly. Uncertain figures are always flagged—never silently rewritten."
      />

      {/* Glass Status Filter Tiles */}
      <div className="grid gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => {
            setFilter(filter === 'needs_verification' ? 'all' : 'needs_verification');
          }}
          className={`glass-tile relative cursor-pointer overflow-hidden rounded-2xl p-5 text-left ${filter === 'needs_verification' ? 'ring-2 ring-amber-400' : ''
            }`}
        >
          <span
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-500 to-orange-500"
            aria-hidden="true"
          />
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-amber-900 uppercase">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
            Needs Verification
          </span>
          <p className="tabular-nums mt-1.5 text-3xl font-bold text-ink-primary">
            {summary.needsVerificationCount}
          </p>
          <p className="mt-0.5 text-xs text-ink-muted">Gaps, unit anomalies, or conflicts</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilter(filter === 'resolved' ? 'all' : 'resolved');
          }}
          className={`glass-tile relative cursor-pointer overflow-hidden rounded-2xl p-5 text-left ${filter === 'resolved' ? 'ring-2 ring-sky-400' : ''
            }`}
        >
          <span
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-500 to-blue-500"
            aria-hidden="true"
          />
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-sky-900 uppercase">
            <CheckCircle2 className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
            Resolved
          </span>
          <p className="tabular-nums mt-1.5 text-3xl font-bold text-ink-primary">
            {summary.resolvedCount}
          </p>
          <p className="mt-0.5 text-xs text-ink-muted">Duplicates &amp; revisions handled</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilter(filter === 'informational' ? 'all' : 'informational');
          }}
          className={`glass-tile relative cursor-pointer overflow-hidden rounded-2xl p-5 text-left ${filter === 'informational' ? 'ring-2 ring-brand-400' : ''
            }`}
        >
          <span
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-600 to-indigo-500"
            aria-hidden="true"
          />
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-ink-secondary uppercase">
            <Info className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
            Informational
          </span>
          <p className="tabular-nums mt-1.5 text-3xl font-bold text-ink-primary">
            {summary.informationalCount}
          </p>
          <p className="mt-0.5 text-xs text-ink-muted">Formats, units &amp; valid losses</p>
        </button>
      </div>

      {/* Filter Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
        <span>
          Showing{' '}
          <strong className="font-semibold text-ink-primary">{filteredFindings.length}</strong> of{' '}
          {summary.totalFindings} finding(s)
          {filter !== 'all' ? ` · filtered by ${filter.replace('_', ' ')}` : ''}
        </span>
        {filter !== 'all' ? (
          <button
            type="button"
            onClick={() => {
              setFilter('all');
            }}
            className="cursor-pointer font-medium text-brand-700 hover:text-brand-950"
          >
            Show all findings
          </button>
        ) : null}
      </div>

      {/* Frosted Ledger Finding Rows */}
      {filteredFindings.length === 0 ? (
        <p className="glass-panel rounded-2xl p-6 text-sm text-ink-secondary">
          No data-quality findings match the selected filter.
        </p>
      ) : (
        <div className="glass-panel divide-y divide-border-subtle/70 overflow-hidden rounded-2xl">
          {filteredFindings.map((finding) => (
            <FindingRow key={finding.id} finding={finding} onSelectSource={onSelectSource} />
          ))}
        </div>
      )}
    </section>
  );
}
