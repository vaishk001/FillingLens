/**
 * Core domain types for FillingLens.
 * Designed to be company-agnostic and reusable for any compatible filing dataset.
 */

export * from './validation';
export * from './normalization';
export * from './processing';
export * from './intelligence';
export * from './analytics';
export * from './storytelling';

export type IssueSeverity = 'info' | 'warning' | 'high';

export type IssueCode =
  | 'DUPLICATE_FILING'
  | 'DATE_FORMAT_NORMALIZED'
  | 'MIXED_MONETARY_UNITS'
  | 'REVISED_FILING'
  | 'MISSING_FINANCIAL_YEAR'
  | 'MISSING_ANNUAL_RETURN'
  | 'SUSPECTED_UNIT_MISMATCH'
  | 'CHRONOLOGY_ANOMALY'
  | 'OUT_OF_ORDER_INPUT'
  | 'LATE_FILING'
  | 'VALID_NEGATIVE_PROFIT';

export interface DataQualityFlag {
  code: IssueCode;
  severity: IssueSeverity;
  filingIds: string[];
  financialYear: string | null;
  summary: string;
  handlingRule: string;
}
