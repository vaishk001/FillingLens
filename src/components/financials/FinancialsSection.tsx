import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  Rectangle,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle } from 'lucide-react';
import type { FinancialAnalyticsReport, YearlyFinancialPoint } from '../../types/analytics';
import { formatInrCompact, formatSignedPct } from '../../utils';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { SectionHeading } from '../ui/SectionHeading';

export interface FinancialsSectionProps {
  analytics: FinancialAnalyticsReport;
  onSelectSource: (filingId: string) => void;
}

type ChartMode = 'revenue_profit' | 'margin';

interface ChartDatum {
  financialYear: string;
  revenueInr: number | null;
  profitInr: number | null;
  profitMarginPct: number | null;
  point: YearlyFinancialPoint;
}

function getStatusBadge(point: YearlyFinancialPoint): { label: string; variant: BadgeVariant } {
  if (point.status === 'missing') return { label: 'Missing', variant: 'missing' };
  if (point.status === 'unresolved') return { label: 'Unresolved', variant: 'suspicious' };
  if (point.hasAnomalyWarning) return { label: 'Needs review', variant: 'suspicious' };
  if (point.source?.wasRevised) return { label: 'Revised', variant: 'revised' };
  return { label: 'Reported', variant: 'reported' };
}

interface CustomTooltipPayloadItem {
  payload?: ChartDatum;
}

function FinancialTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0]?.payload;
  if (!datum) return null;

  const { point } = datum;
  const badge = getStatusBadge(point);

  return (
    <div className="min-w-52 rounded-xl border border-border-strong bg-white p-3.5 text-xs shadow-md">
      <div className="flex items-center justify-between gap-2 border-b border-border-subtle pb-2">
        <span className="font-semibold text-ink-primary">FY {point.financialYear}</span>
        <Badge variant={badge.variant}>{badge.label}</Badge>
      </div>

      {point.status !== 'reported' ? (
        <p className="mt-2 leading-5 text-ink-secondary">
          {point.status === 'missing'
            ? 'No Accounts filing available. Never imputed as zero.'
            : 'Competing Accounts filings withheld pending verification.'}
        </p>
      ) : (
        <dl className="mt-2 space-y-1.5">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-secondary">Revenue</dt>
            <dd className="tabular-nums font-semibold text-ink-primary">
              {point.revenueInr !== null ? formatInrCompact(point.revenueInr) : 'Unavailable'}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-secondary">Net Profit</dt>
            <dd
              className={`tabular-nums font-semibold ${
                point.profitInr !== null && point.profitInr < 0
                  ? 'text-rose-700'
                  : 'text-emerald-700'
              }`}
            >
              {point.profitInr !== null ? formatInrCompact(point.profitInr) : 'Unavailable'}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-secondary">Margin</dt>
            <dd className="tabular-nums font-medium text-ink-primary">
              {point.profitMarginPct !== null ? `${point.profitMarginPct.toFixed(2)}%` : '—'}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-secondary">YoY Revenue</dt>
            <dd className="tabular-nums font-medium text-ink-primary">
              {point.yoyRevenueGrowthPct !== null
                ? formatSignedPct(point.yoyRevenueGrowthPct)
                : 'Unavailable'}
            </dd>
          </div>
          {point.source?.filingId ? (
            <div className="flex justify-between gap-4 border-t border-border-subtle pt-1.5">
              <dt className="text-ink-muted">Source</dt>
              <dd className="font-mono text-brand-800">[{point.source.filingId}]</dd>
            </div>
          ) : null}
          {point.hasAnomalyWarning ? (
            <p className="mt-1 rounded bg-amber-50 px-2 py-1 text-[11px] leading-4 text-amber-900">
              Flagged for verification — shown as reported.
            </p>
          ) : null}
        </dl>
      )}
    </div>
  );
}

export function FinancialsSection({ analytics, onSelectSource }: FinancialsSectionProps) {
  const [chartMode, setChartMode] = useState<ChartMode>('revenue_profit');

  const chartData: ChartDatum[] = analytics.timeline.map((point) => ({
    financialYear: point.financialYear,
    revenueInr: point.revenueInr,
    profitInr: point.profitInr,
    profitMarginPct: point.profitMarginPct,
    point,
  }));

  return (
    <section id="financials" aria-labelledby="financials-heading" className="space-y-6">
      <SectionHeading
        id="financials-heading"
        eyebrow="Financial Performance"
        title="Revenue, Profit & Margin Trends"
        description="Interactive view using resolved normalized Accounts filings. Missing years remain blank gaps and flagged values are shown exactly as reported."
        action={
          <div
            role="tablist"
            aria-label="Chart view"
            className="inline-flex rounded-lg border border-border-subtle bg-surface-subtle p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={chartMode === 'revenue_profit'}
              onClick={() => {
                setChartMode('revenue_profit');
              }}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                chartMode === 'revenue_profit'
                  ? 'bg-white text-brand-800 shadow-xs'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              Revenue &amp; Profit
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chartMode === 'margin'}
              onClick={() => {
                setChartMode('margin');
              }}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                chartMode === 'margin'
                  ? 'bg-white text-brand-800 shadow-xs'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              Net Profit Margin
            </button>
          </div>
        }
      />

      {/* Glassmorphism Chart Panel */}
      <div className="glass-panel space-y-3 rounded-2xl p-5 sm:p-6">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-ink-primary">
            {chartMode === 'revenue_profit'
              ? 'Annual Revenue & Net Profit (INR)'
              : 'Annual Net Profit Margin (%)'}
          </h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            {chartMode === 'revenue_profit'
              ? 'Revenue in brand purple; net profit in emerald (positive) or rose (loss). Flagged years appear in amber.'
              : 'Line breaks cleanly across missing or unresolved financial years without interpolation.'}
          </p>
        </div>
        <div className="py-2">
          {chartData.length === 0 ? (
            <p className="py-12 text-center text-sm text-ink-secondary">
              No resolved Accounts filings are available to chart.
            </p>
          ) : chartMode === 'revenue_profit' ? (
            <div className="h-80 w-full" aria-label="Revenue and net profit bar chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: 8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e0ef" vertical={false} />
                  <XAxis
                    dataKey="financialYear"
                    tick={{ fill: '#514968', fontSize: 12 }}
                    axisLine={{ stroke: '#cfc8e2' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#4a4260', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={82}
                    tickFormatter={(value: number) => formatInrCompact(value)}
                  />
                  <ReferenceLine y={0} stroke="#6f6785" strokeWidth={1} />
                  <Tooltip content={<FinancialTooltip />} />
                  <Bar
                    dataKey="revenueInr"
                    name="Revenue"
                    maxBarSize={36}
                    shape={(props) => {
                      const datum = props.payload as ChartDatum | undefined;
                      const fill = datum?.point.hasAnomalyWarning ? '#d97706' : '#6d28d9';
                      return <Rectangle {...props} fill={fill} radius={[4, 4, 0, 0]} />;
                    }}
                  />
                  <Bar
                    dataKey="profitInr"
                    name="Net Profit"
                    maxBarSize={36}
                    shape={(props) => {
                      const datum = props.payload as ChartDatum | undefined;
                      const fill =
                        datum && datum.profitInr !== null && datum.profitInr < 0
                          ? '#dc2626'
                          : datum?.point.hasAnomalyWarning
                            ? '#f59e0b'
                            : '#059669';
                      return <Rectangle {...props} fill={fill} radius={[4, 4, 0, 0]} />;
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-80 w-full" aria-label="Net profit margin line chart">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 16, left: 8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e0ef" vertical={false} />
                  <XAxis
                    dataKey="financialYear"
                    tick={{ fill: '#514968', fontSize: 12 }}
                    axisLine={{ stroke: '#cfc8e2' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#514968', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={54}
                    tickFormatter={(value: number) => `${String(value)}%`}
                  />
                  <ReferenceLine y={0} stroke="#6f6785" strokeDasharray="4 4" />
                  <Tooltip content={<FinancialTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="profitMarginPct"
                    name="Net Margin (%)"
                    stroke="#6d28d9"
                    strokeWidth={2.5}
                    connectNulls={false}
                    dot={(dotProps) => {
                      const cx = typeof dotProps.cx === 'number' ? dotProps.cx : 0;
                      const cy = typeof dotProps.cy === 'number' ? dotProps.cy : 0;
                      const datum = dotProps.payload as ChartDatum | undefined;
                      if (!datum || datum.profitMarginPct === null) {
                        return <g key={`empty-${String(dotProps.index)}`} />;
                      }
                      const fill =
                        datum.profitMarginPct < 0
                          ? '#dc2626'
                          : datum.point.hasAnomalyWarning
                            ? '#d97706'
                            : '#6d28d9';
                      return (
                        <circle
                          key={`dot-${datum.financialYear}`}
                          cx={cx}
                          cy={cy}
                          r={datum.point.hasAnomalyWarning ? 6 : 4.5}
                          fill={fill}
                          stroke="#ffffff"
                          strokeWidth={2}
                        />
                      );
                    }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Screen-reader alternative for charts */}
          <p className="sr-only">
            {chartData
              .map((d) =>
                d.point.status !== 'reported'
                  ? `FY ${d.financialYear}: ${d.point.status}`
                  : `FY ${d.financialYear}: revenue ${d.revenueInr !== null ? formatInrCompact(d.revenueInr) : 'unavailable'}, profit ${d.profitInr !== null ? formatInrCompact(d.profitInr) : 'unavailable'}, margin ${d.profitMarginPct !== null ? `${d.profitMarginPct.toFixed(2)}%` : 'unavailable'}${d.point.hasAnomalyWarning ? ' (flagged for verification)' : ''}`
              )
              .join('; ')}
          </p>

          {/* Accessible Color Key */}
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border-subtle pt-3 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-brand-600" aria-hidden="true" />
              Revenue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" aria-hidden="true" />
              Profit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-rose-600" aria-hidden="true" />
              Net Loss
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-amber-600" aria-hidden="true" />
              Flagged / Needs Verification
            </span>
            <span>Blank slot / line break = Missing or unresolved year</span>
          </div>
        </div>
      </div>

      {/* Glassmorphism Ledger Financial Data Table */}
      <div className="glass-panel space-y-3 overflow-hidden rounded-2xl pt-5">
        <div className="px-5">
          <h3 className="text-sm font-semibold tracking-tight text-ink-primary">
            Year-by-Year Financial Ledger
          </h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            All monetary figures normalized to INR. Click any source ID to inspect the unmodified
            record.
          </p>
        </div>
        <div className="overflow-x-auto border-t border-border-subtle/70">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-subtle/70 text-[11px] font-semibold tracking-wider text-ink-secondary uppercase">
                <th className="px-4 py-3 sm:px-5">FY</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Revenue</th>
                <th className="px-3 py-3 text-right">YoY Rev</th>
                <th className="px-3 py-3 text-right">Profit</th>
                <th className="px-3 py-3 text-right">Margin</th>
                <th className="px-4 py-3 text-right sm:px-5">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {analytics.timeline.map((point) => {
                const badge = getStatusBadge(point);
                const isGap = point.status !== 'reported';
                return (
                  <tr
                    key={point.financialYear}
                    className={
                      isGap
                        ? 'bg-slate-50/70 text-ink-muted'
                        : point.hasAnomalyWarning
                          ? 'bg-amber-50/40'
                          : 'bg-white hover:bg-surface-subtle/40'
                    }
                  >
                    <td className="tabular-nums px-4 py-3 font-semibold text-ink-primary sm:px-5">
                      {point.financialYear}
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant={badge.variant}>
                        {point.hasAnomalyWarning ? (
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        ) : null}
                        {badge.label}
                      </Badge>
                    </td>
                    <td className="tabular-nums px-3 py-3 text-right font-medium text-ink-primary">
                      {point.revenueInr !== null ? formatInrCompact(point.revenueInr) : '—'}
                    </td>
                    <td
                      className={`tabular-nums px-3 py-3 text-right ${
                        point.yoyRevenueGrowthPct === null
                          ? 'text-ink-muted'
                          : point.yoyRevenueGrowthPct < 0
                            ? 'text-rose-700'
                            : 'text-emerald-700'
                      }`}
                    >
                      {point.yoyRevenueGrowthPct !== null
                        ? `${point.yoyRevenueGrowthPct > 0 ? '▲ ' : point.yoyRevenueGrowthPct < 0 ? '▼ ' : ''}${formatSignedPct(point.yoyRevenueGrowthPct)}`
                        : '—'}
                    </td>
                    <td
                      className={`tabular-nums px-3 py-3 text-right font-medium ${
                        point.profitInr === null
                          ? 'text-ink-muted'
                          : point.profitInr < 0
                            ? 'text-rose-700'
                            : 'text-emerald-700'
                      }`}
                    >
                      {point.profitInr !== null
                        ? `${formatInrCompact(point.profitInr)}${point.profitInr < 0 ? ' (loss)' : ''}`
                        : '—'}
                    </td>
                    <td className="tabular-nums px-3 py-3 text-right text-ink-secondary">
                      {point.profitMarginPct !== null
                        ? `${point.profitMarginPct.toFixed(2)}%`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right sm:px-5">
                      {point.source?.filingId ? (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSource(point.source?.filingId ?? '');
                          }}
                          className="cursor-pointer rounded border border-brand-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-brand-800 transition-colors hover:bg-brand-50"
                        >
                          [{point.source.filingId}]
                        </button>
                      ) : (
                        <span className="text-ink-muted">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
