import {
  AlertTriangle,
  Building2,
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
import { Card, CardHeader } from '../ui/Card';
import { MetricCard } from '../ui/MetricCard';

export interface CompanyOverviewProps {
  dataset: ProcessedDatasetResult;
  onSelectSource: (filingId: string) => void;
}

function getYearTileStyle(point: YearlyFinancialPoint): {
  classes: string;
  label: string;
  badgeVariant: BadgeVariant;
} {
  if (point.status === 'missing') {
    return {
      classes: 'border-dashed border-slate-300 bg-slate-50',
      label: 'Missing',
      badgeVariant: 'missing',
    };
  }
  if (point.status === 'unresolved') {
    return {
      classes: 'border-amber-300 bg-amber-50/70',
      label: 'Unresolved',
      badgeVariant: 'suspicious',
    };
  }
  if (point.hasAnomalyWarning) {
    return {
      classes: 'border-amber-300 bg-amber-50/60',
      label: 'Needs review',
      badgeVariant: 'suspicious',
    };
  }
  if (point.source?.wasRevised) {
    return {
      classes: 'border-brand-200 bg-brand-50/60',
      label: 'Revised',
      badgeVariant: 'revised',
    };
  }
  return {
    classes: 'border-emerald-200 bg-emerald-50/40',
    label: 'Reported',
    badgeVariant: 'reported',
  };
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
    <section id="overview" aria-labelledby="overview-heading" className="scroll-mt-16 space-y-6">
      {dataset.note ? (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-xs leading-5 text-brand-950"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
          <p>
            <strong className="font-semibold">Dataset note:</strong> {dataset.note}
          </p>
        </div>
      ) : null}

      {/* Company Identity Banner */}
      <Card className="overflow-hidden">
        <div className="border-b border-border-subtle bg-surface-subtle/70 px-5 py-6 sm:px-7">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-brand-700 uppercase">
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Company Overview
                </span>
                {incorporation?.filingId ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSource(incorporation.filingId ?? '');
                    }}
                    className="cursor-pointer rounded-md border border-brand-200 bg-white px-2 py-0.5 font-mono text-xs font-medium text-brand-800 transition-colors hover:bg-brand-50"
                  >
                    [{incorporation.filingId}]
                  </button>
                ) : null}
              </div>

              <h2
                id="overview-heading"
                className="mt-2 text-2xl font-semibold tracking-tight text-ink-primary sm:text-3xl"
              >
                {dataset.company ?? 'Unnamed Company'}
              </h2>

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-secondary sm:text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarRange className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  <span>
                    Period:{' '}
                    <strong className="font-medium text-ink-primary">{reportingPeriodLabel}</strong>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  <span>
                    <strong className="font-medium text-ink-primary">
                      {dataset.summary.activeRecordCount}
                    </strong>{' '}
                    active filings ({dataset.summary.totalRecords} source records)
                  </span>
                </span>
                {needsVerificationCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-amber-900">
                    <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
                    <strong className="font-semibold">
                      {needsVerificationCount} item(s) need verification
                    </strong>
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2">
              <Badge variant="reported">{profitability.profitableYears} profitable yrs</Badge>
              <Badge variant={profitability.lossYears > 0 ? 'suspicious' : 'info'}>
                {profitability.lossYears} loss yrs
              </Badge>
              {coverage.missingYears > 0 ? (
                <Badge variant="missing">{coverage.missingYears} missing yr</Badge>
              ) : null}
            </div>
          </div>
        </div>

        {/* Incorporation Facts Row */}
        {incorporation ? (
          <div className="grid gap-4 divide-y divide-border-subtle px-5 py-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-7">
            <div className="pt-2 sm:pt-0 sm:pr-4">
              <p className="text-[11px] font-medium tracking-wider text-ink-muted uppercase">
                Incorporated On
              </p>
              <p className="tabular-nums mt-1 text-sm font-semibold text-ink-primary">
                {incorporation.filedDate?.iso ?? incorporation.rawFiled ?? 'Unavailable'}
              </p>
            </div>
            <div className="pt-3 sm:px-4 sm:pt-0">
              <p className="text-[11px] font-medium tracking-wider text-ink-muted uppercase">
                Initial Capital
              </p>
              <p className="tabular-nums mt-1 text-sm font-semibold text-ink-primary">
                {incorporation.monetary.capitalInr
                  ? formatInrCompact(incorporation.monetary.capitalInr.valueInr)
                  : 'Unavailable'}
              </p>
            </div>
            <div className="pt-3 sm:pt-0 sm:pl-4">
              <p className="flex items-center gap-1 text-[11px] font-medium tracking-wider text-ink-muted uppercase">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Founding Directors
              </p>
              <p className="mt-1 text-sm font-medium text-ink-primary">
                {incorporation.details.directors?.join(', ') ?? 'Unavailable'}
              </p>
            </div>
          </div>
        ) : null}
      </Card>

      {/* Primary KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Latest Revenue"
          value={
            latest?.revenueInr !== null && latest?.revenueInr !== undefined
              ? formatInrCompact(latest.revenueInr)
              : 'Unavailable'
          }
          subtext={
            latest?.yoyRevenueGrowthPct !== null && latest?.yoyRevenueGrowthPct !== undefined
              ? `YoY change: ${formatSignedPct(latest.yoyRevenueGrowthPct)}`
              : latest
                ? '1-year YoY unavailable'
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
              ? `YoY change: ${formatSignedPct(latest.yoyProfitGrowthPct)}`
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
          subtext="Net profit as a share of as-reported revenue"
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

      {/* 60-Second Executive Summary */}
      <Card>
        <CardHeader
          title="60-Second Summary"
          subtitle="Deterministic, rule-based summary grounded solely in verified filing records"
          action={
            story.overview60s.hasUncertainty ? (
              <Badge variant="suspicious">Includes items needing verification</Badge>
            ) : (
              <Badge variant="reported">No unresolved anomalies</Badge>
            )
          }
        />
        <div className="space-y-4 px-5 py-4 sm:px-6">
          <p className="text-sm leading-6 text-ink-primary">{story.overview60s.summary}</p>
          {story.overview60s.bullets.length > 0 ? (
            <ul className="grid gap-2 text-xs leading-5 text-ink-secondary sm:grid-cols-2">
              {story.overview60s.bullets.map((bullet) => (
                <li
                  key={bullet}
                  className="flex items-start gap-2 rounded-lg border border-border-subtle bg-surface-subtle/50 px-3 py-2"
                >
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                    aria-hidden="true"
                  />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Card>

      {/* Reporting Coverage & Data Status Strip */}
      {analytics.timeline.length > 0 ? (
        <Card>
          <CardHeader
            title="Annual Accounts Status by Financial Year"
            subtitle="Clearly distinguishes reported, revised, missing, and flagged filings without imputing gaps as zero"
            action={
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="reported">Reported</Badge>
                <Badge variant="revised">Revised</Badge>
                <Badge variant="missing">Missing</Badge>
                <Badge variant="suspicious">Needs review</Badge>
              </div>
            }
          />
          <div className="grid grid-cols-2 gap-2.5 px-5 py-4 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9">
            {analytics.timeline.map((point) => {
              const style = getYearTileStyle(point);
              return (
                <div
                  key={point.financialYear}
                  className={`flex flex-col justify-between rounded-lg border p-2.5 ${style.classes}`}
                >
                  <div>
                    <p className="tabular-nums text-xs font-semibold text-ink-primary">
                      {point.financialYear}
                    </p>
                    <p className="tabular-nums mt-1 text-xs text-ink-secondary">
                      {point.revenueInr !== null ? formatInrCompact(point.revenueInr) : 'No data'}
                    </p>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <Badge variant={style.badgeVariant} className="px-1.5 py-0 text-[10px]">
                      {style.label}
                    </Badge>
                    {point.source?.filingId ? (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSource(point.source?.filingId ?? '');
                        }}
                        className="cursor-pointer font-mono text-[10px] font-medium text-brand-800 underline decoration-brand-200 underline-offset-2 hover:text-brand-950"
                      >
                        {point.source.filingId}
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ) : null}
    </section>
  );
}
