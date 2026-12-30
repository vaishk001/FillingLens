import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Info, ShieldCheck } from 'lucide-react';
import type {
  DataQualityFinding,
  DataQualityReport,
  DataQualityStatus,
} from '../../types/intelligence';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Card } from '../ui/Card';
import { SectionHeading } from '../ui/SectionHeading';

export interface DataQualitySectionProps {
  dataQuality: DataQualityReport;
  onSelectSource: (filingId: string) => void;
}

type FilterStatus = 'all' | DataQualityStatus;

function getStatusMeta(status: DataQualityStatus): {
  label: string;
  badgeVariant: BadgeVariant;
  cardClass: string;
  icon: typeof AlertTriangle;
} {
  switch (status) {
    case 'needs_verification':
      return {
        label: 'Needs verification',
        badgeVariant: 'suspicious',
        cardClass: 'border-amber-200 bg-amber-50/25',
        icon: AlertTriangle,
      };
    case 'resolved':
      return {
        label: 'Resolved',
        badgeVariant: 'resolved',
        cardClass: 'border-sky-200 bg-sky-50/20',
        icon: CheckCircle2,
      };
    case 'informational':
      return {
        label: 'Informational',
        badgeVariant: 'info',
        cardClass: 'border-border-subtle bg-white',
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

function FindingCard({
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
    <Card className={`p-5 ${meta.cardClass}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={meta.badgeVariant}>
            <Icon className="h-3 w-3" aria-hidden="true" />
            {meta.label}
          </Badge>
          {finding.financialYear ? <Badge variant="info">FY {finding.financialYear}</Badge> : null}
          <span className="font-mono text-[10px] text-ink-muted">{finding.code}</span>
        </div>

        {finding.filingIds.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1">
            {finding.filingIds.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectSource(id);
                }}
                className="cursor-pointer rounded border border-brand-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-brand-800 transition-colors hover:bg-brand-50"
              >
                [{id}]
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <h3 className="mt-3 text-base font-semibold tracking-tight text-ink-primary">
        {finding.title}
      </h3>
      <p className="mt-1.5 text-sm leading-6 text-ink-secondary">{finding.explanation}</p>

      <div className="mt-3 rounded-lg border border-border-subtle bg-white/90 px-3.5 py-2.5 text-xs leading-5">
        <p className="flex items-center gap-1.5 font-semibold text-ink-primary">
          <ShieldCheck className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
          How FillingLens handled this
        </p>
        <p className="mt-0.5 text-ink-secondary">{finding.handlingDecision}</p>
      </div>

      {hasDetails ? (
        <details className="group mt-3">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-brand-800 hover:text-brand-950">
            <ChevronDown
              className="h-3.5 w-3.5 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
            View original values &amp; supporting evidence
          </summary>
          <div className="mt-2.5 grid gap-3 rounded-lg border border-border-subtle bg-white p-3.5 text-xs sm:grid-cols-2">
            {originalEntries.length > 0 ? (
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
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
                <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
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
    </Card>
  );
}

export function DataQualitySection({ dataQuality, onSelectSource }: DataQualitySectionProps) {
  const [filter, setFilter] = useState<FilterStatus>('all');
  const { summary, findings } = dataQuality;

  const filteredFindings = useMemo(() => {
    const base =
      filter === 'all' ? findings : findings.filter((finding) => finding.status === filter);
    // Show items requiring verification first for immediate visibility
    const rank: Record<DataQualityStatus, number> = {
      needs_verification: 0,
      resolved: 1,
      informational: 2,
    };
    return [...base].sort((a, b) => rank[a.status] - rank[b.status]);
  }, [findings, filter]);

  return (
    <section id="quality" aria-labelledby="quality-heading" className="scroll-mt-16 space-y-6">
      <SectionHeading
        id="quality-heading"
        eyebrow="Audit & Transparency"
        title="Data Quality & Handling Decisions"
        description="Plain-language review of every data inconsistency, automated normalization, and unresolved anomaly. Uncertain figures are always flagged—never silently rewritten."
      />

      {/* Interactive Status Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => {
            setFilter(filter === 'needs_verification' ? 'all' : 'needs_verification');
          }}
          className={`cursor-pointer rounded-xl border p-4 text-left transition-colors ${
            filter === 'needs_verification'
              ? 'border-amber-400 bg-amber-50'
              : 'border-border-subtle bg-white hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-amber-900 uppercase">
              Needs Verification
            </span>
            <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-semibold text-ink-primary">
            {summary.needsVerificationCount}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Missing years, suspected unit errors, or conflicts
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilter(filter === 'resolved' ? 'all' : 'resolved');
          }}
          className={`cursor-pointer rounded-xl border p-4 text-left transition-colors ${
            filter === 'resolved'
              ? 'border-sky-400 bg-sky-50'
              : 'border-border-subtle bg-white hover:border-sky-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-sky-900 uppercase">
              Resolved
            </span>
            <CheckCircle2 className="h-4 w-4 text-sky-700" aria-hidden="true" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-semibold text-ink-primary">
            {summary.resolvedCount}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Identical duplicates &amp; explicit revisions handled
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilter(filter === 'informational' ? 'all' : 'informational');
          }}
          className={`cursor-pointer rounded-xl border p-4 text-left transition-colors ${
            filter === 'informational'
              ? 'border-brand-300 bg-brand-50'
              : 'border-border-subtle bg-white hover:border-brand-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-ink-secondary uppercase">
              Informational
            </span>
            <Info className="h-4 w-4 text-brand-700" aria-hidden="true" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-semibold text-ink-primary">
            {summary.informationalCount}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Mixed units, date formats &amp; valid net losses
          </p>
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
            className="cursor-pointer font-medium text-brand-700 hover:text-brand-900"
          >
            Show all findings
          </button>
        ) : null}
      </div>

      {/* Findings List */}
      {filteredFindings.length === 0 ? (
        <Card className="p-6 text-sm text-ink-secondary">
          No data-quality findings match the selected filter.
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredFindings.map((finding) => (
            <FindingCard key={finding.id} finding={finding} onSelectSource={onSelectSource} />
          ))}
        </div>
      )}
    </section>
  );
}
