import { useId, useMemo, useState, type CSSProperties } from 'react';
import { AlertTriangle, TrendingUp } from 'lucide-react';
import type { YearlyFinancialPoint } from '../../types/analytics';
import { formatInrCompact, formatSignedPct } from '../../utils';

export interface RadialGaugeProps {
  valueLabel: string;
  label: string;
  sublabel?: string | undefined;
  percentage: number;
  strokeColor: string;
  trackColor?: string;
  size?: number;
  strokeWidth?: number;
  glowClass?: string;
  onClick?: () => void;
  ariaLabel?: string;
}

export function RadialGauge({
  valueLabel,
  label,
  sublabel,
  percentage,
  strokeColor,
  trackColor = 'rgba(148, 163, 184, 0.2)',
  size = 76,
  strokeWidth = 6,
  glowClass = '',
  onClick,
  ariaLabel,
}: RadialGaugeProps) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference * (1 - clamped / 100);

  const ringStyle = {
    '--ring-circumference': String(circumference),
    '--ring-target': String(targetOffset),
  } as CSSProperties;

  const content = (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${String(size)} ${String(size)}`}
        className={`-rotate-90 ${glowClass}`}
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={targetOffset}
          className="animate-ring"
          style={ringStyle}
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span className="tabular-nums text-base font-bold text-ink-primary">{valueLabel}</span>
        <span className="mt-1 text-[9px] font-medium tracking-tight text-ink-secondary">
          {label}
        </span>
        {sublabel ? (
          <span className="tabular-nums mt-0.5 text-[9px] text-ink-muted">{sublabel}</span>
        ) : null}
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel ?? `${label}: ${valueLabel}`}
        className="cursor-pointer rounded-full transition-transform duration-200 hover:scale-105 focus-visible:outline-emerald-400"
      >
        {content}
      </button>
    );
  }

  return content;
}

export interface SparklineProps {
  values: ReadonlyArray<number | null>;
  color: string;
  width?: number;
  height?: number;
  glowClass?: string;
}

export function Sparkline({
  values,
  color,
  width = 86,
  height = 32,
  glowClass = '',
}: SparklineProps) {
  const valid = values
    .map((v, idx) => (v !== null ? { idx, v } : null))
    .filter((entry): entry is { idx: number; v: number } => entry !== null);

  if (valid.length < 2) {
    return null;
  }

  const minVal = Math.min(...valid.map((p) => p.v));
  const maxVal = Math.max(...valid.map((p) => p.v));
  const span = maxVal - minVal || 1;
  const padX = 4;
  const padY = 5;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const totalSlots = Math.max(1, values.length - 1);

  const coords = valid.map((p) => ({
    x: padX + (p.idx / totalSlots) * innerW,
    y: padY + (1 - (p.v - minVal) / span) * innerH,
  }));

  const pathParts: string[] = [];
  for (let i = 0; i < coords.length; i += 1) {
    const curr = coords[i];
    if (!curr) continue;
    if (i === 0) {
      pathParts.push(`M ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`);
    } else {
      const prev = coords[i - 1];
      if (!prev) continue;
      const midX = (prev.x + curr.x) / 2;
      pathParts.push(
        `C ${midX.toFixed(1)} ${prev.y.toFixed(1)}, ${midX.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`
      );
    }
  }
  const last = coords[coords.length - 1];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      className={`overflow-visible ${glowClass}`}
      aria-hidden="true"
    >
      <path
        d={pathParts.join(' ')}
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {last ? <circle cx={last.x} cy={last.y} r="3" fill={color} /> : null}
    </svg>
  );
}

type TrajectoryMetric = 'revenue' | 'profit';

interface PlottedNode {
  index: number;
  x: number;
  y: number;
  secondaryY: number | null;
  value: number | null;
  point: YearlyFinancialPoint;
  statusColor: string;
  glowColor: string;
  statusLabel: string;
}

function getPointVisual(
  point: YearlyFinancialPoint,
  metric: TrajectoryMetric
): {
  stroke: string;
  glow: string;
  label: string;
} {
  if (point.status === 'missing') {
    return { stroke: '#64748b', glow: 'rgba(100,116,139,0.35)', label: 'Missing' };
  }
  if (point.status === 'unresolved') {
    return { stroke: '#f59e0b', glow: 'rgba(245,158,11,0.55)', label: 'Unresolved' };
  }
  if (point.hasAnomalyWarning) {
    return { stroke: '#fbbf24', glow: 'rgba(251,191,36,0.65)', label: 'Flagged for review' };
  }
  if (metric === 'profit' && point.profitInr !== null && point.profitInr < 0) {
    return { stroke: '#fb7185', glow: 'rgba(251,113,133,0.6)', label: 'Net loss' };
  }
  if (point.source?.wasRevised) {
    return { stroke: '#a78bfa', glow: 'rgba(167,139,250,0.6)', label: 'Revised' };
  }
  return { stroke: '#34d399', glow: 'rgba(52,211,153,0.6)', label: 'Reported' };
}

function buildCubicPath(from: { x: number; y: number }, to: { x: number; y: number }): string {
  const dx = (to.x - from.x) * 0.45;
  return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} C ${(from.x + dx).toFixed(1)} ${from.y.toFixed(1)}, ${(to.x - dx).toFixed(1)} ${to.y.toFixed(1)}, ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}

export interface TrajectoryCanvasProps {
  timeline: YearlyFinancialPoint[];
  onSelectSource: (filingId: string) => void;
}

/**
 * Interactive atmospheric trajectory curve strictly plotting exact normalized
 * values from analytics.timeline. Missing/unresolved years render as dashed
 * slate gaps with zero interpolation.
 */
export function TrajectoryCanvas({ timeline, onSelectSource }: TrajectoryCanvasProps) {
  const gradPrefix = useId().replace(/:/g, '');
  const [metric, setMetric] = useState<TrajectoryMetric>('revenue');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const svgWidth = 1040;
  const svgHeight = 280;
  const padLeft = 56;
  const padRight = 56;
  const padTop = 52;
  const padBottom = 56;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const { nodes, segments, gapSegments, secondaryPath, zeroY } = useMemo(() => {
    const primaryValues = timeline
      .map((p) => (metric === 'revenue' ? p.revenueInr : p.profitInr))
      .filter((v): v is number => v !== null);

    const secondaryValues = timeline
      .map((p) => (metric === 'revenue' ? p.profitInr : p.revenueInr))
      .filter((v): v is number => v !== null);

    const allMin = Math.min(0, ...primaryValues, ...(metric === 'profit' ? [] : []));
    const allMax = Math.max(1, ...primaryValues);
    const span = allMax - allMin || 1;

    const secMin = Math.min(0, ...secondaryValues);
    const secMax = Math.max(1, ...secondaryValues);
    const secSpan = secMax - secMin || 1;

    const count = timeline.length;
    const toX = (i: number) =>
      count <= 1 ? padLeft + plotW / 2 : padLeft + (i / (count - 1)) * plotW;
    const toY = (v: number) => padTop + (1 - (v - allMin) / span) * plotH;
    const toSecY = (v: number) => padTop + (1 - (v - secMin) / secSpan) * plotH;

    const mapped: PlottedNode[] = timeline.map((point, index) => {
      const value = metric === 'revenue' ? point.revenueInr : point.profitInr;
      const secondaryVal = metric === 'revenue' ? point.profitInr : point.revenueInr;
      const visual = getPointVisual(point, metric);
      return {
        index,
        x: toX(index),
        y: value !== null ? toY(value) : toY(0),
        secondaryY: secondaryVal !== null ? toSecY(secondaryVal) : null,
        value,
        point,
        statusColor: visual.stroke,
        glowColor: visual.glow,
        statusLabel: visual.label,
      };
    });

    const solidSegs: Array<{
      id: string;
      from: PlottedNode;
      to: PlottedNode;
      linePath: string;
      areaPath: string;
    }> = [];
    const dashedGaps: Array<{ id: string; d: string }> = [];

    const baselineY = toY(0);

    let lastValid: PlottedNode | null = null;
    for (const node of mapped) {
      if (node.value === null) {
        continue;
      }
      if (lastValid !== null) {
        const linePath = buildCubicPath(lastValid, node);
        const hasGapBetween = node.index - lastValid.index > 1;
        if (hasGapBetween) {
          dashedGaps.push({
            id: `gap-${String(lastValid.index)}-${String(node.index)}`,
            d: linePath,
          });
        } else {
          const areaPath = `${linePath} L ${node.x.toFixed(1)} ${baselineY.toFixed(1)} L ${lastValid.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
          solidSegs.push({
            id: `seg-${String(lastValid.index)}-${String(node.index)}`,
            from: lastValid,
            to: node,
            linePath,
            areaPath,
          });
        }
      }
      lastValid = node;
    }

    // Secondary subtle ghost curve (only across consecutive valid points)
    const secPaths: string[] = [];
    let prevSec: { x: number; y: number; index: number } | null = null;
    for (const node of mapped) {
      if (node.secondaryY === null) {
        prevSec = null;
        continue;
      }
      if (prevSec && node.index === prevSec.index + 1) {
        secPaths.push(buildCubicPath(prevSec, { x: node.x, y: node.secondaryY }));
      }
      prevSec = { x: node.x, y: node.secondaryY, index: node.index };
    }

    return {
      nodes: mapped,
      segments: solidSegs,
      gapSegments: dashedGaps,
      secondaryPath: secPaths.join(' '),
      zeroY: baselineY,
    };
  }, [timeline, metric, plotW, plotH]);

  const activeNode = hoveredIndex !== null ? (nodes[hoveredIndex] ?? null) : null;

  if (timeline.length === 0) {
    return null;
  }

  return (
    <div className="relative">
      {/* Subtle Top Toolbar inside Trajectory Canvas */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5 sm:px-7">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            Financial Trajectory
          </span>
          <span className="text-[11px] text-ink-muted">
            Linear scale · Exact normalized figures · Hover or click any node
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Trajectory metric"
          className="inline-flex rounded-full border border-white/15 bg-slate-950/60 p-0.5 backdrop-blur-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={metric === 'revenue'}
            onClick={() => {
              setMetric('revenue');
            }}
            className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-all duration-200 ${
              metric === 'revenue'
                ? 'bg-emerald-500/20 text-emerald-200 shadow-[inset_0_0_0_1px_rgba(52,211,153,0.45)]'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            Revenue Curve
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={metric === 'profit'}
            onClick={() => {
              setMetric('profit');
            }}
            className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-all duration-200 ${
              metric === 'profit'
                ? 'bg-cyan-500/20 text-cyan-200 shadow-[inset_0_0_0_1px_rgba(34,211,238,0.45)]'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            Net Profit Curve
          </button>
        </div>
      </div>

      {/* Main Responsive Interactive SVG Canvas */}
      <div className="relative overflow-x-auto px-2 pt-2 pb-1 sm:px-4">
        <div className="relative min-w-[680px]">
          <svg
            viewBox={`0 0 ${String(svgWidth)} ${String(svgHeight)}`}
            className="h-auto w-full select-none"
            role="img"
            aria-label={`Interactive ${metric} trajectory from FY ${timeline[0]?.financialYear ?? ''} to FY ${timeline[timeline.length - 1]?.financialYear ?? ''}`}
          >
            <defs>
              <filter id={`${gradPrefix}-glow`} x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              {segments.map((seg) => (
                <linearGradient
                  key={`line-${seg.id}`}
                  id={`${gradPrefix}-line-${seg.id}`}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="0%"
                >
                  <stop offset="0%" stopColor={seg.from.statusColor} />
                  <stop offset="100%" stopColor={seg.to.statusColor} />
                </linearGradient>
              ))}

              {segments.map((seg) => (
                <linearGradient
                  key={`area-${seg.id}`}
                  id={`${gradPrefix}-area-${seg.id}`}
                  x1="0%"
                  y1="0%"
                  x2="0%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor={seg.to.statusColor} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={seg.to.statusColor} stopOpacity="0.01" />
                </linearGradient>
              ))}
            </defs>

            {/* Subtle Horizontal Reference Guides */}
            {[0.2, 0.5, 0.8].map((ratio) => {
              const y = padTop + ratio * plotH;
              return (
                <line
                  key={ratio}
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke="rgba(148, 163, 184, 0.1)"
                  strokeDasharray="3 6"
                />
              );
            })}

            {/* Zero Baseline */}
            <line
              x1={padLeft}
              y1={zeroY}
              x2={svgWidth - padRight}
              y2={zeroY}
              stroke="rgba(148, 163, 184, 0.25)"
              strokeWidth="1"
            />

            {/* Secondary Translucent Comparison Curve */}
            {secondaryPath ? (
              <path
                d={secondaryPath}
                fill="none"
                stroke="rgba(148, 163, 184, 0.26)"
                strokeWidth="2"
                strokeLinecap="round"
              />
            ) : null}

            {/* Gradient Area Fills */}
            {segments.map((seg) => (
              <path
                key={`area-p-${seg.id}`}
                d={seg.areaPath}
                fill={`url(#${gradPrefix}-area-${seg.id})`}
              />
            ))}

            {/* Dashed Missing / Unresolved Year Gaps (no interpolation) */}
            {gapSegments.map((gap) => (
              <path
                key={gap.id}
                d={gap.d}
                fill="none"
                stroke="rgba(148, 163, 184, 0.5)"
                strokeWidth="2"
                strokeDasharray="6 6"
                strokeLinecap="round"
              />
            ))}

            {/* Solid Illuminated Trajectory Segments */}
            {segments.map((seg) => (
              <path
                key={`line-p-${seg.id}`}
                d={seg.linePath}
                fill="none"
                stroke={`url(#${gradPrefix}-line-${seg.id})`}
                strokeWidth="3.2"
                strokeLinecap="round"
                filter={`url(#${gradPrefix}-glow)`}
                className="animate-draw-path"
              />
            ))}

            {/* Vertical hover crosshair */}
            {activeNode ? (
              <line
                x1={activeNode.x}
                y1={padTop - 16}
                x2={activeNode.x}
                y2={svgHeight - padBottom + 10}
                stroke={activeNode.statusColor}
                strokeOpacity="0.45"
                strokeDasharray="3 4"
              />
            ) : null}

            {/* Data Point Nodes & Labels */}
            {nodes.map((node) => {
              const isActive = hoveredIndex === node.index;
              const isGap = node.value === null;
              const isLowLabel = node.y > svgHeight - padBottom - 30;
              const labelY = isGap
                ? svgHeight - padBottom - 12
                : isLowLabel
                  ? node.y - 20
                  : node.y - 19;

              return (
                <g
                  key={node.point.financialYear}
                  tabIndex={0}
                  role="button"
                  aria-label={
                    isGap
                      ? `FY ${node.point.financialYear}: ${node.statusLabel}`
                      : `FY ${node.point.financialYear}: ${metric === 'revenue' ? 'Revenue' : 'Net Profit'} ${formatInrCompact(node.value ?? 0)} (${node.statusLabel})${node.point.source?.filingId ? `, source ${node.point.source.filingId}` : ''}`
                  }
                  onMouseEnter={() => {
                    setHoveredIndex(node.index);
                  }}
                  onMouseLeave={() => {
                    setHoveredIndex(null);
                  }}
                  onFocus={() => {
                    setHoveredIndex(node.index);
                  }}
                  onBlur={() => {
                    setHoveredIndex(null);
                  }}
                  onClick={() => {
                    if (node.point.source?.filingId) {
                      onSelectSource(node.point.source.filingId);
                    }
                  }}
                  onKeyDown={(event) => {
                    if (
                      (event.key === 'Enter' || event.key === ' ') &&
                      node.point.source?.filingId
                    ) {
                      event.preventDefault();
                      onSelectSource(node.point.source.filingId);
                    }
                  }}
                  className="cursor-pointer outline-none"
                >
                  {/* Generous invisible hit target */}
                  <rect
                    x={node.x - 42}
                    y={padTop - 20}
                    width={84}
                    height={plotH + 74}
                    fill="transparent"
                  />

                  {/* Value Label */}
                  <text
                    x={node.x}
                    y={labelY}
                    textAnchor="middle"
                    className="tabular-nums"
                    fill={
                      isGap
                        ? '#94a3b8'
                        : node.point.hasAnomalyWarning
                          ? '#fcd34d'
                          : isActive
                            ? '#ffffff'
                            : '#e2e8f0'
                    }
                    fontSize={isActive ? '12.5' : '11.5'}
                    fontWeight={isActive || node.point.hasAnomalyWarning ? '700' : '600'}
                  >
                    {isGap ? 'No data' : formatInrCompact(node.value ?? 0)}
                  </text>

                  {/* Node Circle */}
                  {isGap ? (
                    <circle
                      cx={node.x}
                      cy={svgHeight - padBottom - 2}
                      r={isActive ? 6 : 4.5}
                      fill="#0f172a"
                      stroke="#64748b"
                      strokeWidth="2"
                      strokeDasharray="3 2"
                    />
                  ) : (
                    <>
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={isActive ? 16 : 11}
                        fill={node.glowColor}
                        opacity={isActive ? 0.45 : 0.28}
                      />
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={isActive ? 7.5 : 5.5}
                        fill="#091122"
                        stroke={node.statusColor}
                        strokeWidth={isActive ? '3' : '2.6'}
                      />
                      <circle cx={node.x} cy={node.y} r="2.2" fill={node.statusColor} />
                    </>
                  )}

                  {/* Financial Year X-axis Tick */}
                  <text
                    x={node.x}
                    y={svgHeight - 18}
                    textAnchor="middle"
                    className="tabular-nums"
                    fill={isActive ? '#ffffff' : '#94a3b8'}
                    fontSize="11"
                    fontWeight={isActive ? '700' : '500'}
                  >
                    {node.point.financialYear}
                  </text>

                  {/* Subtle flag dot under FY for anomaly */}
                  {node.point.hasAnomalyWarning ? (
                    <circle cx={node.x} cy={svgHeight - 8} r="2.4" fill="#fbbf24" />
                  ) : node.point.source?.wasRevised ? (
                    <circle cx={node.x} cy={svgHeight - 8} r="2.4" fill="#a78bfa" />
                  ) : null}
                </g>
              );
            })}
          </svg>

          {/* Interactive Floating Inspector Tooltip */}
          {activeNode ? (
            <div
              role="status"
              className="pointer-events-none absolute top-3 right-3 z-20 w-64 rounded-2xl border border-white/20 bg-slate-950/92 p-3.5 text-xs shadow-2xl backdrop-blur-xl sm:right-5"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                <span className="tabular-nums font-semibold text-white">
                  FY {activeNode.point.financialYear}
                </span>
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  style={{
                    color: activeNode.statusColor,
                    backgroundColor: `${activeNode.statusColor}20`,
                    border: `1px solid ${activeNode.statusColor}55`,
                  }}
                >
                  {activeNode.point.hasAnomalyWarning ? (
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  ) : null}
                  {activeNode.statusLabel}
                </span>
              </div>

              {activeNode.point.status !== 'reported' ? (
                <p className="mt-2 leading-5 text-ink-secondary">
                  {activeNode.point.status === 'missing'
                    ? 'No Accounts filing available. Never imputed as zero.'
                    : 'Competing Accounts filings withheld pending verification.'}
                </p>
              ) : (
                <dl className="mt-2 space-y-1.5">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-muted">Revenue</dt>
                    <dd className="tabular-nums font-semibold text-white">
                      {activeNode.point.revenueInr !== null
                        ? formatInrCompact(activeNode.point.revenueInr)
                        : 'Unavailable'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-muted">Net Profit</dt>
                    <dd
                      className={`tabular-nums font-semibold ${
                        activeNode.point.profitInr !== null && activeNode.point.profitInr < 0
                          ? 'text-rose-300'
                          : 'text-emerald-300'
                      }`}
                    >
                      {activeNode.point.profitInr !== null
                        ? formatInrCompact(activeNode.point.profitInr)
                        : 'Unavailable'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-muted">Margin</dt>
                    <dd className="tabular-nums font-medium text-ink-primary">
                      {activeNode.point.profitMarginPct !== null
                        ? `${activeNode.point.profitMarginPct.toFixed(2)}%`
                        : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-muted">YoY Rev</dt>
                    <dd className="tabular-nums font-medium text-ink-primary">
                      {activeNode.point.yoyRevenueGrowthPct !== null
                        ? formatSignedPct(activeNode.point.yoyRevenueGrowthPct)
                        : 'Unavailable'}
                    </dd>
                  </div>
                  {activeNode.point.source?.filingId ? (
                    <div className="flex items-center justify-between border-t border-white/10 pt-1.5 text-[11px]">
                      <span className="text-ink-muted">Click node for JSON</span>
                      <span className="font-mono font-semibold text-emerald-300">
                        [{activeNode.point.source.filingId}]
                      </span>
                    </div>
                  ) : null}
                </dl>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {/* Legend bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 text-[11px] text-ink-muted sm:px-7">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            Reported
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-violet-400" aria-hidden="true" />
            Revised
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
            Flagged for review
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block w-4 border-t-2 border-dashed border-slate-500"
              aria-hidden="true"
            />
            Missing year gap
          </span>
        </div>
        <span className="text-[11px] text-ink-muted">
          Faint line shows {metric === 'revenue' ? 'net profit' : 'revenue'} trend
        </span>
      </div>
    </div>
  );
}
