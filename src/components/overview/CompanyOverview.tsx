import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Clock,
  CreditCard,
  FileStack,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { ProcessedDatasetResult } from '../../types/normalization';
import { formatInrCompact, formatSignedPct } from '../../utils';
import type { NavSectionId } from '../layout/SectionNav';
import { Badge } from '../ui/Badge';
import { RadialGauge, Sparkline, TrajectoryCanvas } from './TrajectoryCanvas';

export interface CompanyOverviewProps {
  dataset: ProcessedDatasetResult;
  onSelectSource: (filingId: string) => void;
  onNavigate: (section: NavSectionId) => void;
}

function getCompanyInitials(company: string | null): string {
  if (!company) return 'FL';
  const words = company
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  const first = words[0]?.[0] ?? 'F';
  const second = words[1]?.[0] ?? words[0]?.[1] ?? 'L';
  return `${first}${second}`.toUpperCase();
}

export function CompanyOverview({ dataset, onSelectSource, onNavigate }: CompanyOverviewProps) {
  const { analytics, dataQuality, story, activeRecords } = dataset;
  const { latest, coverage, profitability, timeline } = analytics;

  const incorporation = activeRecords.find((record) => record.form === 'Incorporation');
  const needsVerificationCount = dataQuality.summary.needsVerificationCount;

  const reportingPeriodLabel =
    coverage.firstFinancialYear && coverage.lastFinancialYear
      ? `FY ${coverage.firstFinancialYear} – FY ${coverage.lastFinancialYear}`
      : 'No Accounts reported';

  const expected = Math.max(1, coverage.expectedYears);
  const profitablePct =
    coverage.expectedYears > 0 ? (profitability.profitableYears / expected) * 100 : 0;
  const lossPct = coverage.expectedYears > 0 ? (profitability.lossYears / expected) * 100 : 0;
  const missingPct = coverage.expectedYears > 0 ? (coverage.missingYears / expected) * 100 : 0;

  const revenueSpark = timeline.map((p) => p.revenueInr);
  const profitSpark = timeline.map((p) => p.profitInr);

  const marginPct = latest?.profitMarginPct ?? null;
  const marginRingPct = marginPct !== null ? Math.min(100, Math.abs(marginPct)) : 0;
  const marginColor = marginPct === null ? '#64748b' : marginPct < 0 ? '#fb7185' : '#34d399';

  const coveragePct = coverage.completenessPct ?? 0;
  const coverageHasGap = coverage.missingYears > 0 || coverage.unresolvedYears > 0;
  const coverageColor =
    coverage.expectedYears === 0 ? '#64748b' : coverageHasGap ? '#fbbf24' : '#34d399';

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
      {/* Unified Dark Glass Company Command Banner */}
      <div className="glass-hero relative overflow-hidden rounded-3xl p-5 sm:p-7">
        <div
          className="pointer-events-none absolute -top-20 -left-16 h-60 w-60 rounded-full bg-emerald-500/12 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-16 -bottom-20 h-60 w-60 rounded-full bg-indigo-500/14 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative space-y-5">
          {/* Top Row: Monogram + Identity + 3 Radial Gauges */}
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-4 sm:gap-5">
              {/* Iridescent Gradient Ring Monogram Avatar */}
              <div
                className="avatar-ring flex h-16 w-16 shrink-0 items-center justify-center rounded-full p-[2.5px] sm:h-18 sm:w-18"
                aria-hidden="true"
              >
                <div className="flex h-full w-full items-center justify-center rounded-full bg-slate-950/90 text-xl font-bold tracking-tight text-white sm:text-2xl">
                  {getCompanyInitials(dataset.company)}
                </div>
              </div>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="overview-heading"
                    className="text-xl font-bold tracking-tight text-white sm:text-3xl"
                  >
                    {dataset.company ?? 'Unnamed Company'}
                  </h2>
                  {incorporation?.filingId ? (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSource(incorporation.filingId ?? '');
                      }}
                      className="cursor-pointer rounded-md border border-emerald-400/35 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
                    >
                      [{incorporation.filingId}]
                    </button>
                  ) : null}
                </div>

                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-secondary sm:text-sm">
                  {incorporation ? (
                    <span className="tabular-nums">
                      Incorporated {incorporation.filedDate?.iso ?? incorporation.rawFiled ?? '—'}
                    </span>
                  ) : null}
                  {incorporation ? (
                    <span className="text-ink-muted" aria-hidden="true">
                      •
                    </span>
                  ) : null}
                  <span className="tabular-nums">{reportingPeriodLabel}</span>
                </p>

                {dataset.note ? (
                  <p
                    role="note"
                    className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/15 bg-white/6 px-2.5 py-0.5 text-[11px] text-ink-secondary"
                  >
                    <ShieldAlert className="h-3 w-3 shrink-0 text-violet-300" aria-hidden="true" />
                    <span className="truncate sm:whitespace-normal">{dataset.note}</span>
                  </p>
                ) : null}
              </div>
            </div>

            {/* Right: 3 Glowing Radial Outcome Rings */}
            <div className="flex shrink-0 flex-wrap items-center gap-3 sm:gap-4">
              <RadialGauge
                valueLabel={String(profitability.profitableYears)}
                label="Profitable"
                sublabel={coverage.expectedYears > 0 ? `${profitablePct.toFixed(1)}%` : undefined}
                percentage={profitablePct}
                strokeColor="#34d399"
                glowClass="glow-emerald"
                size={78}
                strokeWidth={5.5}
                ariaLabel={`${String(profitability.profitableYears)} profitable years (${profitablePct.toFixed(1)}%)`}
                onClick={() => {
                  onNavigate('financials');
                }}
              />
              <RadialGauge
                valueLabel={String(profitability.lossYears)}
                label="Loss Yrs"
                sublabel={coverage.expectedYears > 0 ? `${lossPct.toFixed(1)}%` : undefined}
                percentage={lossPct}
                strokeColor={profitability.lossYears > 0 ? '#fb923c' : '#64748b'}
                glowClass={profitability.lossYears > 0 ? 'glow-amber' : ''}
                size={78}
                strokeWidth={5.5}
                ariaLabel={`${String(profitability.lossYears)} loss years (${lossPct.toFixed(1)}%)`}
                onClick={() => {
                  onNavigate('financials');
                }}
              />
              <RadialGauge
                valueLabel={String(coverage.missingYears)}
                label="Missing Yr"
                sublabel={coverage.expectedYears > 0 ? `${missingPct.toFixed(1)}%` : undefined}
                percentage={missingPct}
                strokeColor="#94a3b8"
                size={78}
                strokeWidth={5.5}
                ariaLabel={`${String(coverage.missingYears)} missing years (${missingPct.toFixed(1)}%)`}
                onClick={() => {
                  onNavigate('quality');
                }}
              />
            </div>
          </div>

          {/* Bottom Metadata Pill Row */}
          <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-4 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-900/65 px-3 py-1.5 text-ink-secondary">
              <FileStack className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <strong className="tabular-nums font-semibold text-white">
                {dataset.summary.activeRecordCount}
              </strong>{' '}
              Active / {dataset.summary.totalRecords} Source Filings
            </span>

            {incorporation?.monetary.capitalInr ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-900/65 px-3 py-1.5 text-ink-secondary">
                <CreditCard className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                Capital:{' '}
                <strong className="tabular-nums font-semibold text-white">
                  {formatInrCompact(incorporation.monetary.capitalInr.valueInr)}
                </strong>
              </span>
            ) : null}

            {incorporation?.details.directors && incorporation.details.directors.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-900/65 px-3 py-1.5 text-ink-secondary">
                <Users className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                Founders:{' '}
                <strong className="font-semibold text-white">
                  {incorporation.details.directors.join(', ')}
                </strong>
              </span>
            ) : null}

            {needsVerificationCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onNavigate('quality');
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-500/14 px-3 py-1.5 font-semibold text-amber-200 transition-all duration-200 hover:bg-amber-500/24 hover:shadow-[0_0_18px_-4px_rgba(251,191,36,0.45)]"
              >
                <AlertTriangle className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                {needsVerificationCount} Items Require Verification
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Hero Atmospheric Trajectory Panel + Integrated KPI Strip */}
      <div className="glass-panel overflow-hidden rounded-3xl">
        <TrajectoryCanvas timeline={timeline} onSelectSource={onSelectSource} />

        {/* 4 Integrated KPI Readouts with Sparklines & Radial Rings */}
        <div className="grid divide-y divide-white/10 border-t border-white/10 bg-slate-950/35 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          {/* Latest Revenue */}
          <div className="animate-stagger-1 flex items-center justify-between gap-3 p-5">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                Latest Revenue
              </p>
              <p className="tabular-nums mt-1 text-2xl font-bold tracking-tight text-white">
                {latest?.revenueInr !== null && latest?.revenueInr !== undefined
                  ? formatInrCompact(latest.revenueInr)
                  : 'Unavailable'}
              </p>
              <p
                className={`tabular-nums mt-0.5 text-xs font-medium ${
                  latest?.yoyRevenueGrowthPct !== null &&
                  latest?.yoyRevenueGrowthPct !== undefined &&
                  latest.yoyRevenueGrowthPct < 0
                    ? 'text-rose-300'
                    : 'text-emerald-300'
                }`}
              >
                {latest?.yoyRevenueGrowthPct !== null && latest?.yoyRevenueGrowthPct !== undefined
                  ? `${formatSignedPct(latest.yoyRevenueGrowthPct)} YoY`
                  : latest
                    ? '1-yr YoY unavailable'
                    : 'No resolved Accounts'}
              </p>
              {latest?.source?.filingId ? (
                <button
                  type="button"
                  onClick={() => {
                    onSelectSource(latest.source?.filingId ?? '');
                  }}
                  className={`mt-2 inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                    latest.hasAnomalyWarning
                      ? 'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                      : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/22'
                  }`}
                >
                  {latest.hasAnomalyWarning ? (
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  ) : null}
                  {latest.hasAnomalyWarning ? 'Flagged' : 'Reported'} [{latest.source.filingId}]
                </button>
              ) : null}
            </div>
            <div className="shrink-0">
              <Sparkline
                values={revenueSpark}
                color={latest?.hasAnomalyWarning ? '#fbbf24' : '#34d399'}
                glowClass={latest?.hasAnomalyWarning ? 'glow-amber' : 'glow-emerald'}
                width={78}
                height={34}
              />
            </div>
          </div>

          {/* Latest Net Profit */}
          <div className="animate-stagger-2 flex items-center justify-between gap-3 border-t border-white/10 p-5 sm:border-t-0">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                Latest Net Profit
              </p>
              <p
                className={`tabular-nums mt-1 text-2xl font-bold tracking-tight ${
                  latest?.profitInr !== null &&
                  latest?.profitInr !== undefined &&
                  latest.profitInr < 0
                    ? 'text-rose-300'
                    : 'text-white'
                }`}
              >
                {latest?.profitInr !== null && latest?.profitInr !== undefined
                  ? formatInrCompact(latest.profitInr)
                  : 'Unavailable'}
              </p>
              <p
                className={`tabular-nums mt-0.5 text-xs font-medium ${
                  latest?.yoyProfitGrowthPct !== null &&
                  latest?.yoyProfitGrowthPct !== undefined &&
                  latest.yoyProfitGrowthPct < 0
                    ? 'text-rose-300'
                    : 'text-emerald-300'
                }`}
              >
                {latest?.yoyProfitGrowthPct !== null && latest?.yoyProfitGrowthPct !== undefined
                  ? `${formatSignedPct(latest.yoyProfitGrowthPct)} YoY`
                  : latest
                    ? `Trend: ${latest.yoyProfitTrend.replace(/_/g, ' ')}`
                    : 'No resolved Accounts'}
              </p>
              {latest?.source?.filingId ? (
                <button
                  type="button"
                  onClick={() => {
                    onSelectSource(latest.source?.filingId ?? '');
                  }}
                  className={`mt-2 inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                    latest.hasAnomalyWarning
                      ? 'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                      : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/22'
                  }`}
                >
                  {latest.hasAnomalyWarning ? (
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  ) : null}
                  {latest.hasAnomalyWarning ? 'Flagged' : 'Reported'} [{latest.source.filingId}]
                </button>
              ) : null}
            </div>
            <div className="shrink-0">
              <Sparkline
                values={profitSpark}
                color={
                  latest?.profitInr !== null &&
                  latest?.profitInr !== undefined &&
                  latest.profitInr < 0
                    ? '#fb7185'
                    : latest?.hasAnomalyWarning
                      ? '#fbbf24'
                      : '#34d399'
                }
                glowClass={
                  latest?.profitInr !== null &&
                  latest?.profitInr !== undefined &&
                  latest.profitInr < 0
                    ? 'glow-rose'
                    : 'glow-amber'
                }
                width={78}
                height={34}
              />
            </div>
          </div>

          {/* Profit Margin */}
          <div className="animate-stagger-3 flex items-center gap-4 border-t border-white/10 p-5 lg:border-t-0">
            <RadialGauge
              valueLabel={marginPct !== null ? `${String(Math.round(marginRingPct))}%` : '—'}
              label=""
              percentage={marginRingPct}
              strokeColor={marginColor}
              glowClass={marginPct !== null && marginPct < 0 ? 'glow-rose' : 'glow-emerald'}
              size={60}
              strokeWidth={5.5}
              ariaLabel={`Profit margin ${marginPct !== null ? `${marginPct.toFixed(2)}%` : 'unavailable'}`}
            />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                Profit Margin
              </p>
              <p className="tabular-nums mt-0.5 text-2xl font-bold tracking-tight text-white">
                {marginPct !== null ? `${marginPct.toFixed(2)}%` : 'Unavailable'}
              </p>
              <p className="mt-0.5 text-xs text-ink-secondary">
                {latest ? `FY ${latest.financialYear}` : 'No data'}{' '}
                {latest?.source?.filingId ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSource(latest.source?.filingId ?? '');
                    }}
                    className="cursor-pointer font-mono text-[11px] font-semibold text-cyan-300 hover:underline"
                  >
                    [{latest.source.filingId}]
                  </button>
                ) : null}
              </p>
            </div>
          </div>

          {/* Financial Coverage */}
          <div className="animate-stagger-4 flex items-center gap-4 border-t border-white/10 p-5 lg:border-t-0">
            <RadialGauge
              valueLabel={
                coverage.completenessPct !== null ? `${String(Math.round(coveragePct))}%` : '—'
              }
              label=""
              percentage={coveragePct}
              strokeColor={coverageColor}
              glowClass={coverageHasGap ? 'glow-amber' : 'glow-emerald'}
              size={60}
              strokeWidth={5.5}
              ariaLabel={`Financial coverage ${coverage.completenessPct !== null ? `${coveragePct.toFixed(1)}%` : 'unavailable'}`}
            />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                Financial Coverage
              </p>
              <p className="tabular-nums mt-0.5 text-2xl font-bold tracking-tight text-white">
                {coverage.completenessPct !== null ? `${coveragePct.toFixed(1)}%` : '—'}
              </p>
              <p className="mt-0.5 text-xs text-ink-secondary">
                {coverageSubtextParts.join(' · ')}
              </p>
              {coverageHasGap ? (
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('quality');
                  }}
                  className="mt-1.5 inline-flex cursor-pointer items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200 transition-colors hover:bg-amber-500/25"
                >
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  Gaps present
                </button>
              ) : (
                <Badge variant="reported" className="mt-1.5 text-[10px]">
                  Complete
                </Badge>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Executive Summary + Fast Workspace Jump Tiles */}
      <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <div className="glass-panel rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold tracking-tight text-white">60-Second Summary</h3>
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
                  className="flex items-start gap-2 rounded-xl border border-white/10 bg-slate-900/55 px-3 py-2.5"
                >
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400"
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
              desc: `${String(coverage.reportedYears)} yrs charted with honest gaps`,
              icon: BarChart3,
              tint: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25',
            },
            {
              id: 'story' as const,
              title: 'Year-by-Year Story',
              desc: `${String(story.chapters.length)} source-linked chapters`,
              icon: BookOpen,
              tint: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/25',
            },
            {
              id: 'timeline' as const,
              title: 'Filing Timeline',
              desc: `${String(dataset.timeline.length)} chronological active events`,
              icon: Clock,
              tint: 'bg-violet-500/15 text-violet-300 border-violet-400/25',
            },
            {
              id: 'quality' as const,
              title: 'Data Quality Audit',
              desc: `${String(needsVerificationCount)} needing verification · ${String(dataQuality.summary.resolvedCount)} resolved`,
              icon: ShieldCheck,
              tint: 'bg-amber-500/15 text-amber-300 border-amber-400/25',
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
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${tile.tint}`}
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-white">{tile.title}</p>
                    <p className="text-[11px] text-ink-muted">{tile.desc}</p>
                  </div>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200 group-hover:translate-x-1 group-hover:text-emerald-300"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
