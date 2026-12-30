import type {
  FinancialAnalyticsReport,
  ProfitTrendClassification,
  YearlyFinancialPoint,
} from '../types/analytics';
import type { DataQualityFinding, DataQualityReport } from '../types/intelligence';
import type { NormalizedFilingRecord } from '../types/normalization';
import type { RevisionHistoryEntry } from '../types/processing';

export interface FinancialAnalyticsInput {
  activeRecords: NormalizedFilingRecord[];
  ambiguousAccounts: NormalizedFilingRecord[];
  revisionHistory: RevisionHistoryEntry[];
  dataQuality: DataQualityReport;
}

function roundTo2(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatFyLabel(startYear: number): string {
  const endSuffix = String((startYear + 1) % 100).padStart(2, '0');
  return `${String(startYear)}-${endSuffix}`;
}

function computePercentageChange(previous: number | null, current: number | null): number | null {
  if (previous === null || current === null || previous === 0) {
    return null;
  }
  return roundTo2(((current - previous) / Math.abs(previous)) * 100);
}

function classifyProfitTrend(
  previous: number | null,
  current: number | null
): ProfitTrendClassification {
  if (previous === null || current === null) {
    return 'unavailable';
  }
  if (previous < 0 && current >= 0) return 'turnaround_to_profit';
  if (previous >= 0 && current < 0) return 'turnaround_to_loss';
  if (current > previous) return 'growth';
  if (current < previous) return 'decline';
  return 'flat';
}

/**
 * Reusable, company-agnostic financial analytics engine.
 * - Uses ONLY resolved active normalized `Accounts` records.
 * - Preserves missing and unresolved years as explicit `null` gaps.
 * - Never calculates YoY growth across missing years or unresolved records.
 * - Handles zero denominators (`null`) and negative profits safely.
 */
export function computeFinancialAnalytics(
  input: FinancialAnalyticsInput
): FinancialAnalyticsReport {
  const activeAccounts = input.activeRecords.filter(
    (record) =>
      record.form === 'Accounts' &&
      record.financialYear !== null &&
      record.validationStatus === 'valid' &&
      record.normalizationStatus === 'normalized'
  );

  const unresolvedStartYears = new Set<number>();
  for (const record of input.ambiguousAccounts) {
    if (record.financialYear !== null) {
      unresolvedStartYears.add(record.financialYear.startYear);
    }
  }
  for (const record of input.activeRecords) {
    if (
      record.form === 'Accounts' &&
      record.financialYear !== null &&
      (record.validationStatus !== 'valid' || record.normalizationStatus !== 'normalized')
    ) {
      unresolvedStartYears.add(record.financialYear.startYear);
    }
  }

  const revisedSourceIndexes = new Set<number>();
  for (const entry of input.revisionHistory) {
    if (entry.status === 'resolved' && entry.activeSourceIndex !== null) {
      revisedSourceIndexes.add(entry.activeSourceIndex);
    }
  }

  const accountsByStartYear = new Map<number, NormalizedFilingRecord>();
  for (const record of activeAccounts) {
    const startYear = record.financialYear?.startYear;
    if (startYear !== undefined) {
      accountsByStartYear.set(startYear, record);
    }
  }

  const allStartYears = [...accountsByStartYear.keys(), ...unresolvedStartYears];
  if (allStartYears.length === 0) {
    return {
      timeline: [],
      latest: null,
      coverage: {
        firstFinancialYear: null,
        lastFinancialYear: null,
        expectedYears: 0,
        reportedYears: 0,
        missingYears: 0,
        unresolvedYears: 0,
        completenessPct: null,
      },
      profitability: {
        profitableYears: 0,
        lossYears: 0,
        breakevenYears: 0,
        totalReportedYears: 0,
      },
      trends: {
        peakRevenueYear: null,
        peakRevenueInr: null,
        peakProfitYear: null,
        peakProfitInr: null,
        lowestProfitYear: null,
        lowestProfitInr: null,
        revenueGrowthSeriesPct: [],
        profitMarginSeriesPct: [],
      },
    };
  }

  const minYear = Math.min(...allStartYears);
  const maxYear = Math.max(...allStartYears);
  const timeline: YearlyFinancialPoint[] = [];

  const FINANCIAL_ACCOUNT_WARNING_CODES = new Set([
    'SUSPECTED_UNIT_MISMATCH',
    'EXTREME_REVENUE_CHANGE',
    'EXTREME_PROFIT_CHANGE',
    'INVALID_OR_INCOMPLETE_RECORD',
    'UNRESOLVED_DUPLICATE_CONFLICT',
    'UNRESOLVED_REVISION_CONFLICT',
  ]);

  const getWarningsForYear = (
    fyLabel: string,
    pointStatus: 'reported' | 'missing' | 'unresolved'
  ): DataQualityFinding[] => {
    return input.dataQuality.findings.filter((finding) => {
      if (finding.status !== 'needs_verification') return false;
      if (finding.financialYear !== fyLabel) return false;
      if (pointStatus === 'reported') {
        return FINANCIAL_ACCOUNT_WARNING_CODES.has(finding.code);
      }
      return true;
    });
  };

  let reportedYears = 0;
  let missingYears = 0;
  let unresolvedYears = 0;
  let profitableYears = 0;
  let lossYears = 0;
  let breakevenYears = 0;

  let peakRevenuePoint: YearlyFinancialPoint | null = null;
  let peakProfitPoint: YearlyFinancialPoint | null = null;
  let lowestProfitPoint: YearlyFinancialPoint | null = null;

  for (let startYear = minYear; startYear <= maxYear; startYear += 1) {
    const endYear = startYear + 1;
    const fyLabel = formatFyLabel(startYear);
    const record = accountsByStartYear.get(startYear);
    const isUnresolved = !record && unresolvedStartYears.has(startYear);
    const prevPoint = timeline.length > 0 ? timeline[timeline.length - 1] : undefined;

    if (!record) {
      if (isUnresolved) {
        unresolvedYears += 1;
      } else {
        missingYears += 1;
      }
      const warnings = getWarningsForYear(fyLabel, isUnresolved ? 'unresolved' : 'missing');
      timeline.push({
        financialYear: fyLabel,
        startYear,
        endYear,
        status: isUnresolved ? 'unresolved' : 'missing',
        isMissing: !isUnresolved,
        isUnresolved,
        revenueInr: null,
        profitInr: null,
        profitMarginPct: null,
        yoyRevenueGrowthPct: null,
        yoyProfitGrowthPct: null,
        yoyProfitTrend: 'unavailable',
        source: null,
        hasAnomalyWarning: warnings.length > 0,
        warningCodes: [...new Set(warnings.map((w) => w.code))],
        warnings,
      });
      continue;
    }

    reportedYears += 1;
    const revenueInr = record.monetary.revenue?.valueInr ?? null;
    const profitInr = record.monetary.profit?.valueInr ?? null;
    const profitMarginPct =
      revenueInr !== null && profitInr !== null && revenueInr !== 0
        ? roundTo2((profitInr / revenueInr) * 100)
        : null;

    if (profitInr !== null) {
      if (profitInr > 0) profitableYears += 1;
      else if (profitInr < 0) lossYears += 1;
      else breakevenYears += 1;
    }

    // Only compute YoY growth against an immediately preceding RESOLVED reported year
    const hasConsecutivePrev =
      prevPoint !== undefined &&
      prevPoint.status === 'reported' &&
      prevPoint.startYear === startYear - 1;

    const yoyRevenueGrowthPct = hasConsecutivePrev
      ? computePercentageChange(prevPoint.revenueInr, revenueInr)
      : null;
    const yoyProfitGrowthPct = hasConsecutivePrev
      ? computePercentageChange(prevPoint.profitInr, profitInr)
      : null;
    const yoyProfitTrend = hasConsecutivePrev
      ? classifyProfitTrend(prevPoint.profitInr, profitInr)
      : 'unavailable';

    const warnings = getWarningsForYear(fyLabel, 'reported');
    const point: YearlyFinancialPoint = {
      financialYear: fyLabel,
      startYear,
      endYear,
      status: 'reported',
      isMissing: false,
      isUnresolved: false,
      revenueInr,
      profitInr,
      profitMarginPct,
      yoyRevenueGrowthPct,
      yoyProfitGrowthPct,
      yoyProfitTrend,
      source: {
        sourceIndex: record.sourceIndex,
        filingId: record.filingId,
        rawFiled: record.rawFiled,
        filedDateIso: record.filedDate?.iso ?? null,
        originalUnit: record.monetary.revenue?.originalUnit ?? null,
        originalRevenue: record.monetary.revenue?.originalValue ?? null,
        originalProfit: record.monetary.profit?.originalValue ?? null,
        wasRevised: revisedSourceIndexes.has(record.sourceIndex),
      },
      hasAnomalyWarning: warnings.length > 0,
      warningCodes: [...new Set(warnings.map((w) => w.code))],
      warnings,
    };

    if (
      revenueInr !== null &&
      (peakRevenuePoint === null || revenueInr > (peakRevenuePoint.revenueInr ?? -Infinity))
    ) {
      peakRevenuePoint = point;
    }
    if (
      profitInr !== null &&
      (peakProfitPoint === null || profitInr > (peakProfitPoint.profitInr ?? -Infinity))
    ) {
      peakProfitPoint = point;
    }
    if (
      profitInr !== null &&
      (lowestProfitPoint === null || profitInr < (lowestProfitPoint.profitInr ?? Infinity))
    ) {
      lowestProfitPoint = point;
    }

    timeline.push(point);
  }

  const expectedYears = maxYear - minYear + 1;
  const reportedPoints = timeline.filter((point) => point.status === 'reported');
  const latest =
    reportedPoints.length > 0 ? (reportedPoints[reportedPoints.length - 1] ?? null) : null;

  return {
    timeline,
    latest,
    coverage: {
      firstFinancialYear: formatFyLabel(minYear),
      lastFinancialYear: formatFyLabel(maxYear),
      expectedYears,
      reportedYears,
      missingYears,
      unresolvedYears,
      completenessPct: roundTo2((reportedYears / expectedYears) * 100),
    },
    profitability: {
      profitableYears,
      lossYears,
      breakevenYears,
      totalReportedYears: reportedYears,
    },
    trends: {
      peakRevenueYear: peakRevenuePoint?.financialYear ?? null,
      peakRevenueInr: peakRevenuePoint?.revenueInr ?? null,
      peakProfitYear: peakProfitPoint?.financialYear ?? null,
      peakProfitInr: peakProfitPoint?.profitInr ?? null,
      lowestProfitYear: lowestProfitPoint?.financialYear ?? null,
      lowestProfitInr: lowestProfitPoint?.profitInr ?? null,
      revenueGrowthSeriesPct: timeline.map((p) => ({
        financialYear: p.financialYear,
        growthPct: p.yoyRevenueGrowthPct,
      })),
      profitMarginSeriesPct: timeline.map((p) => ({
        financialYear: p.financialYear,
        marginPct: p.profitMarginPct,
      })),
    },
  };
}
