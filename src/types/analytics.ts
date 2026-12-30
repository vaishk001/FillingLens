import type { DataQualityCode, DataQualityFinding } from './intelligence';
import type { MonetaryUnit } from './validation';

export type ProfitTrendClassification =
  'growth' | 'decline' | 'flat' | 'turnaround_to_profit' | 'turnaround_to_loss' | 'unavailable';

export interface YearlySourceReference {
  sourceIndex: number;
  filingId: string | null;
  rawFiled: string | null;
  filedDateIso: string | null;
  originalUnit: MonetaryUnit | 'inr_native' | null;
  originalRevenue: number | null;
  originalProfit: number | null;
  wasRevised: boolean;
}

export interface YearlyFinancialPoint {
  financialYear: string;
  startYear: number;
  endYear: number;
  status: 'reported' | 'missing' | 'unresolved';
  isMissing: boolean;
  isUnresolved: boolean;
  revenueInr: number | null;
  profitInr: number | null;
  profitMarginPct: number | null;
  yoyRevenueGrowthPct: number | null;
  yoyProfitGrowthPct: number | null;
  yoyProfitTrend: ProfitTrendClassification;
  source: YearlySourceReference | null;
  hasAnomalyWarning: boolean;
  warningCodes: DataQualityCode[];
  warnings: DataQualityFinding[];
}

export interface FinancialCoverageSummary {
  firstFinancialYear: string | null;
  lastFinancialYear: string | null;
  expectedYears: number;
  reportedYears: number;
  missingYears: number;
  unresolvedYears: number;
  completenessPct: number | null;
}

export interface ProfitabilitySummary {
  profitableYears: number;
  lossYears: number;
  breakevenYears: number;
  totalReportedYears: number;
}

export interface FinancialTrendsSummary {
  peakRevenueYear: string | null;
  peakRevenueInr: number | null;
  peakProfitYear: string | null;
  peakProfitInr: number | null;
  lowestProfitYear: string | null;
  lowestProfitInr: number | null;
  revenueGrowthSeriesPct: Array<{ financialYear: string; growthPct: number | null }>;
  profitMarginSeriesPct: Array<{ financialYear: string; marginPct: number | null }>;
}

export interface FinancialAnalyticsReport {
  timeline: YearlyFinancialPoint[];
  latest: YearlyFinancialPoint | null;
  coverage: FinancialCoverageSummary;
  profitability: ProfitabilitySummary;
  trends: FinancialTrendsSummary;
}
