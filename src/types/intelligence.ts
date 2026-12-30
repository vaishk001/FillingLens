export type DataQualityStatus = 'resolved' | 'informational' | 'needs_verification';

export type DataQualityCode =
  | 'MISSING_FINANCIAL_YEAR'
  | 'EXTREME_REVENUE_CHANGE'
  | 'EXTREME_PROFIT_CHANGE'
  | 'SUSPECTED_UNIT_MISMATCH'
  | 'MIXED_MONETARY_UNITS'
  | 'LOAN_CHRONOLOGY_CONFLICT'
  | 'UNRESOLVED_DUPLICATE_CONFLICT'
  | 'UNRESOLVED_REVISION_CONFLICT'
  | 'INVALID_OR_INCOMPLETE_RECORD'
  | 'DUPLICATE_RESOLVED'
  | 'REVISION_RESOLVED'
  | 'DATE_FORMAT_NORMALIZED'
  | 'NEGATIVE_PROFIT_RECORDED';

export interface DataQualityOptions {
  /** Relative drop threshold (e.g., -0.7 for -70% YoY drop). */
  extremeRevenueDropRatio?: number;
  /** Relative jump threshold (e.g., 5.0 for +500% YoY jump). */
  extremeRevenueJumpRatio?: number;
  /** Relative drop threshold for profit (e.g., -0.7 for -70% YoY drop). */
  extremeProfitDropRatio?: number;
  /** Relative jump threshold for profit (e.g., 5.0 for +500% YoY jump). */
  extremeProfitJumpRatio?: number;
  /** Scale ratio range to flag suspected 100x unit mismatch (e.g., lakhs vs crores). */
  unitScaleFactorMin?: number;
  unitScaleFactorMax?: number;
  /** Max net-margin difference (percentage points) supporting unit mismatch hypothesis. */
  marginTolerancePctPoints?: number;
}

export interface DataQualityFinding {
  id: string;
  code: DataQualityCode;
  status: DataQualityStatus;
  title: string;
  financialYear: string | null;
  filingIds: string[];
  sourceIndexes: number[];
  originalValues: Record<string, unknown>;
  evidence: Record<string, unknown>;
  explanation: string;
  handlingDecision: string;
}

export interface DataQualitySummary {
  totalFindings: number;
  resolvedCount: number;
  informationalCount: number;
  needsVerificationCount: number;
  missingFinancialYears: string[];
}

export interface DataQualityReport {
  findings: DataQualityFinding[];
  missingFinancialYears: string[];
  optionsUsed: Required<DataQualityOptions>;
  summary: DataQualitySummary;
}
