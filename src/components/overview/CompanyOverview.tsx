import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  Percent,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { ProcessedDatasetResult } from '../../types/normalization';
import type { YearlyFinancialPoint } from '../../types/analytics';
import { formatInrCompact, formatSignedPct } from '../../utils';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { MetricCard } from '../ui/MetricCard';

export interface CompanyOverviewProps {
  dataset: ProcessedDatasetResult;
  onSelectSource: (filingId: string) => void;
}

function getYearSegmentMeta(point: YearlyFinancialPoint): {
  barClass: string;
  label: string;
  badgeVariant: BadgeVariant;
} {
  if (point.status === 'missing') {
    return { barClass: 'bg-slate-300', label: 'Missing', badgeVariant: 'missing' };
  }
  if (point.status === 'unresolved') {
    return { barClass: 'bg-amber-500', label: 'Unresolved', badgeVariant: 'suspicious' };
  }
  if (point.hasAnomalyWarning) {
    return { barClass: 'bg-amber-500', label: 'Review', badgeVariant: 'suspicious' };
  }
  if (point.source?.wasRevised) {
    return { barClass: 'bg-brand-600', label: 'Revised', badgeVariant: 'revised' };
  }
  return { barClass: 'bg-emerald-600', label: 'Reported', badgeVariant: 'reported' };
}

export function CompanyOverview({ dataset, onSelectSource }: CompanyOverviewProps) {
  const { analytics, dataQuality, story, activeRecords } = dataset;
  const { latest, coverage, profitability } = analytics;

  const incorporation = activeRecords.find((record) => record.form === 'Incorporation');
  const needsVerificationCount = dataQuality.summary.needsVerificationCount;

  const reportingPeriodLabel =
    coverage.firstFinancialYear && coverage.lastFinancialYear
      ? `FY ${coverage.firstFinancialYear} – FY ${coverage.lastFinancialYear}`
      : 'No Accounts reported';

  const latestStatusVariant: BadgeVariant = latest?.hasAnomalyWarning
    ? 'suspicious'
    : latest?.source?.wasRevised
      ? 'revised'
      : 'reported';

  const latestStatusLabel = latest?.hasAnomalyWarning
    ? 'Flagged for review'
    : latest?.source?.wasRevised
      ? 'Revised filing'
      : `FY ${latest?.financialYear ?? '—'} Reported`;

  const coverageSubtextParts: string[] = [
    `${String(coverage.reportedYears)} of ${String(coverage.expectedYears)} years reported`,
  ];
  if (coverage.missingYears > 0) {
    coverageSubtextParts.push(`${String(coverage.missingYears)} missing`);
  }
  if (coverage.unresolvedYears > 0) {
    coverageSubtextParts.push(`${String(coverage.unresolvedYears)} unresolved`);
  }

  return (
    <section id="overview" aria-labelledby="overview-heading" className="scroll-mt-16 space-y-8">
      {/* Subtle left-accent disclaimer strip (no heavy box) */}
      {dataset.note ? (
        <div
          role="note"
          className="flex items-start gap-2.5 border-l-2 border-brand-600 bg-brand-50/60 py-2 pr-4 pl-3.5 text-xs leading-5 text-brand-950"
        >
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" aria-hidden="true" />
          <p>
            <strong className="font-semibold">Dataset note:</strong> {dataset.note}
          </p>
        </div>
      ) : null}

      {/* Editorial Company Title Header */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold tracking-wider text-brand-700 uppercase">
            Company Brief
          </span>
          {incorporation?.filingId ? (
            <button
              type="button"
              onClick={() => {
                onSelectSource(incorporation.filingId ?? '');
              }}
              className="cursor-pointer font-mono text-[11px] font-medium text-brand-700 underline decoration-brand-200 underline-offset-2 transition-colors hover:text-brand-950"
            >
              [{incorporation.filingId}]
            </button>
          ) : null}
          <span className="text-border-strong">·</span>
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-secondary">
            <CalendarRange className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            {reportingPeriodLabel}
          </span>
        </div>

        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <h2
            id="overview-heading"
            className="text-2xl font-semibold tracking-tight text-ink-primary sm:text-4xl"
          >
            {dataset.company ?? 'Unnamed Company'}
          </h2>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <Badge variant="reported">{profitability.profitableYears} profitable</Badge>
            <Badge variant={profitability.lossYears > 0 ? 'suspicious' : 'info'}>
              {profitability.lossYears} loss
            </Badge>
            {coverage.missingYears > 0 ? (
              <Badge variant="missing">{coverage.missingYears} missing</Badge>
            ) : null}
          </div>
        </div>

        {/* Inline Fact Meta Row */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            <strong className="font-semibold text-ink-primary">
              {dataset.summary.activeRecordCount}
            </strong>{' '}
            active / {dataset.summary.totalRecords} source filings
          </span>

          {incorporation ? (
            <>
              <span className="tabular-nums">
                Incorporated:{' '}
                <strong className="font-medium text-ink-primary">
                  {incorporation.filedDate?.iso ?? incorporation.rawFiled ?? 'Unavailable'}
                </strong>
              </span>
              <span className="tabular-nums">
                Capital:{' '}
                <strong className="font-medium text-ink-primary">
                  {incorporation.monetary.capitalInr
                    ? formatInrCompact(incorporation.monetary.capitalInr.valueInr)
                    : 'Unavailable'}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                <span>
                  Founders:{' '}
                  <strong className="font-medium text-ink-primary">
                    {incorporation.details.directors?.join(', ') ?? 'Unavailable'}
                  </strong>
                </span>
              </span>
            </>
          ) : null}

          {needsVerificationCount > 0 ? (
            <a
              href="#quality"
              className="inline-flex items-center gap-1.5 font-semibold text-amber-900 underline decoration-amber-300 underline-offset-2 hover:text-amber-950"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
              {needsVerificationCount} item(s) need verification
            </a>
          ) : null}
        </div>
      </div>

      {/* Unified Hairline KPI Strip (Zero floating card boxes!) */}
      <div className="grid grid-cols-1 divide-y divide-border-subtle border-y border-border-subtle sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        <MetricCard
          label="Latest Revenue"
          value={
            latest?.revenueInr !== null && latest?.revenueInr !== undefined
              ? formatInrCompact(latest.revenueInr)
              : 'Unavailable'
          }
          subtext={
            latest?.yoyRevenueGrowthPct !== null && latest?.yoyRevenueGrowthPct !== undefined
              ? `YoY: ${formatSignedPct(latest.yoyRevenueGrowthPct)}`
              : latest
                ? '1-yr YoY unavailable'
                : 'No resolved Accounts'
          }
          statusLabel={latest ? latestStatusLabel : 'Missing'}
          statusVariant={latest ? latestStatusVariant : 'missing'}
          sourceId={latest?.source?.filingId ?? null}
          onSelectSource={onSelectSource}
          icon={<TrendingUp className="h-4 w-4" />}
        />

        <MetricCard
          label="Latest Net Profit"
          value={
            latest?.profitInr !== null && latest?.profitInr !== undefined
              ? formatInrCompact(latest.profitInr)
              : 'Unavailable'
          }
          subtext={
            latest?.yoyProfitGrowthPct !== null && latest?.yoyProfitGrowthPct !== undefined
              ? `YoY: ${formatSignedPct(latest.yoyProfitGrowthPct)}`
              : latest
                ? `Trend: ${latest.yoyProfitTrend.replace(/_/g, ' ')}`
                : 'No resolved Accounts'
          }
          statusLabel={
            latest?.profitInr !== null && latest?.profitInr !== undefined && latest.profitInr < 0
              ? 'Net loss'
              : latest
                ? latestStatusLabel
                : 'Missing'
          }
          statusVariant={
            latest?.profitInr !== null && latest?.profitInr !== undefined && latest.profitInr < 0
              ? 'suspicious'
              : latest
                ? latestStatusVariant
                : 'missing'
          }
          sourceId={latest?.source?.filingId ?? null}
          onSelectSource={onSelectSource}
        />

        <MetricCard
          label="Latest Profit Margin"
          value={
            latest?.profitMarginPct !== null && latest?.profitMarginPct !== undefined
              ? `${latest.profitMarginPct.toFixed(2)}%`
              : 'Unavailable'
          }
          subtext="Share of as-reported revenue"
          statusLabel={latest ? `FY ${latest.financialYear}` : 'Unavailable'}
          statusVariant={latest ? 'info' : 'missing'}
          sourceId={latest?.source?.filingId ?? null}
          onSelectSource={onSelectSource}
          icon={<Percent className="h-4 w-4" />}
        />

        <MetricCard
          label="Financial Coverage"
          value={
            coverage.completenessPct !== null ? `${coverage.completenessPct.toFixed(1)}%` : '—'
          }
          subtext={coverageSubtextParts.join(' · ')}
          statusLabel={
            coverage.missingYears > 0 || coverage.unresolvedYears > 0
              ? 'Gaps present'
              : coverage.expectedYears > 0
                ? 'Complete'
                : 'Empty'
          }
          statusVariant={
            coverage.missingYears > 0 || coverage.unresolvedYears > 0
              ? 'suspicious'
              : coverage.expectedYears > 0
                ? 'reported'
                : 'missing'
          }
        />
      </div>

      {/* Flat Editorial 60-Second Brief */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold tracking-tight text-ink-primary">
            60-Second Summary
          </h3>
          {story.overview60s.hasUncertainty ? (
            <Badge variant="suspicious">Includes items needing verification</Badge>
          ) : (
            <Badge variant="reported">No unresolved anomalies</Badge>
          )}
        </div>
        <p className="max-w-3xl text-sm leading-7 text-ink-secondary">
          {story.overview60s.summary}
        </p>
        {story.overview60s.bullets.length > 0 ? (
          <ul className="grid gap-x-8 gap-y-2 pt-1 text-xs leading-5 text-ink-secondary sm:grid-cols-2">
            {story.overview60s.bullets.map((bullet) => (
              <li
                key={bullet}
                className="flex items-start gap-2.5 border-b border-border-subtle/70 py-1.5"
              >
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                  aria-hidden="true"
                />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* Clean Flush Reporting Coverage Ribbon */}
      {analytics.timeline.length > 0 ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold tracking-tight text-ink-primary">
                Annual Accounts Coverage
              </h3>
              <p className="text-xs text-ink-muted">
                Reported, revised, missing, and flagged filings across the observed span.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
                Reported
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-brand-600" aria-hidden="true" />
                Revised
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-slate-300" aria-hidden="true" />
                Missing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                Review
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-y divide-border-subtle border-y border-border-subtle sm:grid-cols-5 lg:grid-cols-9 lg:divide-y-0">
            {analytics.timeline.map((point) => {
              const seg = getYearSegmentMeta(point);
              return (
                <div
                  key={point.financialYear}
                  className="min-w-0 px-3 py-3 first:pl-0 last:pr-0 lg:px-2.5"
                >
                  <div
                    className={`mb-2 h-1 w-full rounded-full ${seg.barClass}`}
                    aria-hidden="true"
                  />
                  <p className="tabular-nums text-xs font-semibold text-ink-primary">
                    {point.financialYear}
                  </p>
                  <p className="tabular-nums mt-0.5 text-[11px] text-ink-secondary">
                    {point.revenueInr !== null ? formatInrCompact(point.revenueInr) : 'No data'}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="font-medium text-ink-muted">{seg.label}</span>
                    {point.source?.filingId ? (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSource(point.source?.filingId ?? '');
                        }}
                        className="cursor-pointer font-mono font-medium text-brand-700 underline decoration-brand-200 underline-offset-2 hover:text-brand-950"
                      >
                        {point.source.filingId}
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </section>
  );
}
