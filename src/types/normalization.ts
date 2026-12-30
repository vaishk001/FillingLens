import type { FilingValidationStatus, MonetaryUnit, ValidationResult } from './validation';
import type { ResolutionEvent, RevisionHistoryEntry } from './processing';
import type { DataQualityReport } from './intelligence';
import type { FinancialAnalyticsReport } from './analytics';
import type { CompanyStory, TimelineEvent } from './storytelling';

export type DateInputFormat = 'YYYY-MM-DD' | 'DD/MM/YYYY';

export type NormalizationActionCode =
  | 'DATE_FORMAT_NORMALIZED'
  | 'FINANCIAL_YEAR_NORMALIZED'
  | 'FINANCIAL_YEAR_DERIVED'
  | 'MONETARY_UNIT_CONVERTED'
  | 'INR_VALUE_PRESERVED';

export type NormalizationIssueCode =
  | 'INVALID_DATE_FORMAT'
  | 'IMPOSSIBLE_CALENDAR_DATE'
  | 'INVALID_FINANCIAL_YEAR_FORMAT'
  | 'NON_CONSECUTIVE_FINANCIAL_YEAR'
  | 'UNSUPPORTED_MONETARY_UNIT'
  | 'NON_FINITE_MONETARY_VALUE'
  | 'UNSAFE_MONETARY_CALCULATION';

export type NormalizationSeverity = 'info' | 'warning' | 'error';

export interface NormalizationAction {
  code: NormalizationActionCode;
  field: string;
  sourceIndex: number | null;
  filingId: string | null;
  originalValue: string | number | null;
  normalizedValue: string | number;
  message: string;
}

export interface NormalizationIssue {
  code: NormalizationIssueCode;
  severity: NormalizationSeverity;
  field: string;
  sourceIndex: number | null;
  filingId: string | null;
  originalValue: unknown;
  message: string;
}

export interface NormalizedDate {
  iso: string;
  original: string;
  format: DateInputFormat;
  wasConverted: boolean;
}

export interface NormalizedFinancialYear {
  label: string;
  startYear: number;
  endYear: number;
  original: string | null;
  derived: boolean;
}

export interface NormalizedMonetaryValue {
  valueInr: number;
  originalValue: number;
  originalUnit: MonetaryUnit | 'inr_native';
  multiplier: number;
  wasConverted: boolean;
}

export interface NormalizedFieldResult<T> {
  value: T | null;
  action: NormalizationAction | null;
  issue: NormalizationIssue | null;
}

export interface NormalizedMonetaryFields {
  revenue: NormalizedMonetaryValue | null;
  profit: NormalizedMonetaryValue | null;
  capitalInr: NormalizedMonetaryValue | null;
  raisedInr: NormalizedMonetaryValue | null;
  amountInr: NormalizedMonetaryValue | null;
}

export interface NormalizedNonMonetaryFields {
  directors: string[] | null;
  shareholders: number | null;
  shares: number | null;
  lender: string | null;
  name: string | null;
  note: string | null;
}

export type RecordNormalizationStatus = 'normalized' | 'failed';

export interface NormalizedFilingRecord {
  sourceIndex: number;
  filingId: string | null;
  form: string | null;
  validationStatus: FilingValidationStatus;
  normalizationStatus: RecordNormalizationStatus;
  original: unknown;
  additionalFields: Record<string, unknown>;
  rawFiled: string | null;
  filedDate: NormalizedDate | null;
  rawFinancialYear: string | null;
  financialYear: NormalizedFinancialYear | null;
  derivedFinancialYear: NormalizedFinancialYear | null;
  monetary: NormalizedMonetaryFields;
  details: NormalizedNonMonetaryFields;
  actions: NormalizationAction[];
  issues: NormalizationIssue[];
}

export interface ProcessedDatasetSummary {
  totalRecords: number;
  validRecordCount: number;
  partialRecordCount: number;
  invalidRecordCount: number;
  fullyUsableRecordCount: number;
  normalizationFailedRecordCount: number;
  activeRecordCount: number;
  removedDuplicateCount: number;
  conflictingDuplicateCount: number;
  supersededAccountCount: number;
  ambiguousAccountCount: number;
  resolutionEventCount: number;
  actionCount: number;
  normalizationIssueCount: number;
  validationErrorCount: number;
  validationWarningCount: number;
  validationInfoCount: number;
}

export interface ProcessedDatasetResult {
  validation: ValidationResult;
  company: string | null;
  note: string | null;
  additionalRootFields: Record<string, unknown>;
  records: NormalizedFilingRecord[];
  activeRecords: NormalizedFilingRecord[];
  removedDuplicates: NormalizedFilingRecord[];
  conflictingDuplicates: NormalizedFilingRecord[];
  supersededAccounts: NormalizedFilingRecord[];
  ambiguousAccounts: NormalizedFilingRecord[];
  revisionHistory: RevisionHistoryEntry[];
  resolutions: ResolutionEvent[];
  dataQuality: DataQualityReport;
  analytics: FinancialAnalyticsReport;
  timeline: TimelineEvent[];
  story: CompanyStory;
  actions: NormalizationAction[];
  issues: NormalizationIssue[];
  summary: ProcessedDatasetSummary;
}
