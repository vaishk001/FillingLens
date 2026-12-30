import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarRange,
  CheckCircle2,
  Clock,
  Percent,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { ProcessedDatasetResult } from '../../types/normalization';
import type { YearlyFinancialPoint } from '../../types/analytics';
import { formatInrCompact, formatSignedPct } from '../../utils';
import type { NavSectionId } from '../layout/SectionNav';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { MetricCard } from '../ui/MetricCard';

export interface CompanyOverviewProps {
  dataset: ProcessedDatasetResult;
  onSelectSource: (filingId: string) => void;
  onNavigate: (section: NavSectionId) => void;
}

function getYearSegmentMeta(point: YearlyFinancialPoint): {
  barClass: string;
  bgClass: string;
  label: string;
} {
  if (point.status === 'missing') {
    return { barClass: 'bg-slate-300', bgClass: 'bg-slate-50/70', label: 'Missing' };
  }
  if (point.status === 'unresolved') {
    return { barClass: 'bg-amber-500', bgClass: 'bg-amber-50/60', label: 'Unresolved' };
  }
  if (point.hasAnomalyWarning) {
    return { barClass: 'bg-amber-500', bgClass: 'bg-amber-50/60', label: 'Review' };
  }
  if (point.source?.wasRevised) {
    return { barClass: 'bg-brand-600', bgClass: 'bg-brand-50/70', label: 'Revised' };
  }
  return { barClass: 'bg-emerald-500', bgClass: 'bg-emerald-50/50', label: 'Reported' };
}

export function CompanyOverview({ dataset, onSelectSource, onNavigate }: CompanyOverviewProps) {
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
    `${String(coverage.reportedYears)} of ${String(coverage.expectedYears)} yrs`,
  ];
  if (coverage.missingYears > 0) {
    coverageSubtextParts.push(`${String(coverage.missingYears)} missing`);
  }
  if (coverage.unresolvedYears > 0) {
    coverageSubtextParts.push(`${String(coverage.unresolvedYears)} unresolved`);
  }

  return (
    <section id="overview" aria-labelledby="overview-heading" className="space-y-6">
      {/* Glass Hero Identity Banner */}
      <div className="glass-hero relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div
          className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-gradient-to-br from-brand-300/35 to-indigo-300/25 blur-2xl"
          aria-hidden="true"
        />

        <div className="relative space-y-4">
          {dataset.note ? (
            <div
              role="note"
              className="inline-flex max-w-full items-center gap-2 rounded-full border border-brand-200/80 bg-white/75 px-3 py-1 text-[11px] font-medium text-brand-900 backdrop-blur-xs"
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-brand-700" aria-hidden="true" />
              <span>
                <strong className="font-semibold">Dataset note:</strong> {dataset.note}
              </span>
            </div>
          ) : null}

          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-brand-700 uppercase">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                  Company Brief
                </span>
                {incorporation?.filingId ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSource(incorporation.filingId ?? '');
                    }}
                    className="cursor-pointer rounded-md border border-brand-200 bg-white/80 px-1.5 py-0.5 font-mono text-[11px] font-medium text-brand-800 transition-colors hover:bg-brand-50"
                  >
                    [{incorporation.filingId}]
                  </button>
                ) : null}
                <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary">
                  <CalendarRange className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                  {reportingPeriodLabel}
                </span>
              </div>

              <h2
                id="overview-heading"
                className="text-2xl font-bold tracking-tight text-ink-primary sm:text-4xl"
              >
                {dataset.company ?? 'Unnamed Company'}
              </h2>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Badge variant="reported">{profitability.profitableYears} profitable yrs</Badge>
              <Badge variant={profitability.lossYears > 0 ? 'suspicious' : 'info'}>
                {profitability.lossYears} loss yrs
              </Badge>
              {coverage.missingYears > 0 ? (
                <Badge variant="missing">{coverage.missingYears} missing yr</Badge>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-brand-200/50 pt-4 text-xs text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              <strong className="font-semibold text-ink-primary">
                {dataset.summary.activeRecordCount}
              </strong>{' '}
              active / {dataset.summary.totalRecords} source filings
            </span>
            {incorporation ? (
              <>
                <span className="tabular-nums">
                  Incorporated:{' '}
                  <strong className="font-semibold text-ink-primary">
                    {incorporation.filedDate?.iso ?? incorporation.rawFiled ?? 'Unavailable'}
                  </strong>
                </span>
                <span className="tabular-nums">
                  Capital:{' '}
                  <strong className="font-semibold text-ink-primary">
                    {incorporation.monetary.capitalInr
                      ? formatInrCompact(incorporation.monetary.capitalInr.valueInr)
                      : 'Unavailable'}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                  <strong className="font-semibold text-ink-primary">
                    {incorporation.details.directors?.join(', ') ?? 'Unavailable'}
                  </strong>
                </span>
              </>
            ) : null}
            {needsVerificationCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onNavigate('quality');
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-amber-100/90 px-2.5 py-0.5 font-semibold text-amber-900 transition-colors hover:bg-amber-200"
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                {needsVerificationCount} item(s) need verification
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Staggered Glass KPI Grid */}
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
          accentClass="from-brand-600 to-indigo-500"
          animationClass="animate-stagger-1"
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
          accentClass="from-emerald-500 to-teal-500"
          animationClass="animate-stagger-2"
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
          accentClass="from-indigo-500 to-purple-500"
          animationClass="animate-stagger-3"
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
          accentClass={
            coverage.missingYears > 0 || coverage.unresolvedYears > 0
              ? 'from-amber-500 to-orange-500'
              : 'from-emerald-500 to-teal-500'
          }
          animationClass="animate-stagger-4"
        />
      </div>

      {/* Quick Glance Summary + Workspace Jump Tiles */}
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="glass-panel rounded-2xl p-6">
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
          <p className="mt-3 text-sm leading-7 text-ink-secondary">{story.overview60s.summary}</p>
          {story.overview60s.bullets.length > 0 ? (
            <ul className="mt-4 grid gap-2 text-xs leading-5 text-ink-secondary sm:grid-cols-2">
              {story.overview60s.bullets.map((bullet) => (
                <li
                  key={bullet}
                  className="flex items-start gap-2 rounded-xl border border-white/80 bg-white/65 px-3 py-2.5"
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

        {/* Fast Visual Section Jump Tiles */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {[
            {
              id: 'financials' as const,
              title: 'Revenue & Margin Charts',
              desc: `${String(coverage.reportedYears)} yrs charted with gap breaks`,
              icon: BarChart3,
              tint: 'bg-brand-50 text-brand-700',
            },
            {
              id: 'story' as const,
              title: 'Year-by-Year Story',
              desc: `${String(story.chapters.length)} source-linked chapters`,
              icon: BookOpen,
              tint: 'bg-indigo-50 text-indigo-700',
            },
            {
              id: 'timeline' as const,
              title: 'Filing Timeline',
              desc: `${String(dataset.timeline.length)} chronological active events`,
              icon: Clock,
              tint: 'bg-emerald-50 text-emerald-700',
            },
            {
              id: 'quality' as const,
              title: 'Data Quality Audit',
              desc: `${String(needsVerificationCount)} needing verification · ${String(dataQuality.summary.resolvedCount)} resolved`,
              icon: ShieldCheck,
              tint: 'bg-amber-50 text-amber-800',
            },
          ].map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => {
                  onNavigate(tile.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="glass-tile group flex cursor-pointer items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tile.tint}`}
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-ink-primary">{tile.title}</p>
                    <p className="text-[11px] text-ink-muted">{tile.desc}</p>
                  </div>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200 group-hover:translate-x-1 group-hover:text-brand-700"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Annual Accounts Status Strip */}
      {analytics.timeline.length > 0 ? (
        <div className="glass-panel rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold tracking-tight text-ink-primary">
                Annual Accounts Snapshot
              </h3>
              <p className="text-xs text-ink-muted">
                Click any filing ID to inspect normalized and original JSON records.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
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

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9">
            {analytics.timeline.map((point) => {
              const seg = getYearSegmentMeta(point);
              return (
                <div
                  key={point.financialYear}
                  className={`rounded-xl border border-white/80 p-2.5 transition-transform duration-200 hover:-translate-y-0.5 ${seg.bgClass}`}
                >
                  <div
                    className={`mb-2 h-1.5 w-full rounded-full ${seg.barClass}`}
                    aria-hidden="true"
                  />
                  <p className="tabular-nums text-xs font-bold text-ink-primary">
                    {point.financialYear}
                  </p>
                  <p className="tabular-nums mt-0.5 text-[11px] font-medium text-ink-secondary">
                    {point.revenueInr !== null ? formatInrCompact(point.revenueInr) : 'No data'}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px]">
                    <span className="text-ink-muted">{seg.label}</span>
                    {point.source?.filingId ? (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSource(point.source?.filingId ?? '');
                        }}
                        className="cursor-pointer font-mono font-semibold text-brand-700 hover:underline"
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
