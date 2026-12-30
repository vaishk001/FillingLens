export const MONETARY_UNITS = ['rupees', 'lakhs', 'crores'] as const;
export type MonetaryUnit = (typeof MONETARY_UNITS)[number];

export const FILING_FORMS = [
  'Incorporation',
  'Accounts',
  'Annual return',
  'Share allotment',
  'Loan registered',
  'Loan repaid',
  'Director left',
  'Director joined',
] as const;

export type FilingForm = (typeof FILING_FORMS)[number];

export type ValidationSeverity = 'info' | 'warning' | 'error';

export type ValidationIssueCode =
  | 'MALFORMED_JSON'
  | 'INVALID_ROOT_STRUCTURE'
  | 'INVALID_ROOT_FIELD'
  | 'EMPTY_DATASET'
  | 'ADDITIONAL_ROOT_FIELD'
  | 'INVALID_FILING_RECORD'
  | 'MISSING_REQUIRED_FIELD'
  | 'INVALID_FIELD_TYPE'
  | 'INVALID_FIELD_VALUE'
  | 'UNSUPPORTED_FILING_TYPE'
  | 'ADDITIONAL_FILING_FIELD';

export interface ValidationIssue {
  code: ValidationIssueCode;
  severity: ValidationSeverity;
  message: string;
  field: string | null;
  sourceIndex: number | null;
  filingId: string | null;
  form: string | null;
}

export interface BaseRawFiling {
  id: string;
  form: FilingForm;
  filed: string;
  financial_year: string | null;
}

export interface IncorporationFiling extends BaseRawFiling {
  form: 'Incorporation';
  directors: string[];
  capital_inr: number;
}

export interface AccountsFiling extends BaseRawFiling {
  form: 'Accounts';
  financial_year: string;
  unit: MonetaryUnit;
  revenue: number;
  profit: number;
  note?: string | undefined;
}

export interface AnnualReturnFiling extends BaseRawFiling {
  form: 'Annual return';
  financial_year: string;
  shareholders: number;
}

export interface ShareAllotmentFiling extends BaseRawFiling {
  form: 'Share allotment';
  shares: number;
  raised_inr: number;
}

export interface LoanRegisteredFiling extends BaseRawFiling {
  form: 'Loan registered';
  lender: string;
  amount_inr: number;
}

export interface LoanRepaidFiling extends BaseRawFiling {
  form: 'Loan repaid';
  lender: string;
  amount_inr: number;
}

export interface DirectorLeftFiling extends BaseRawFiling {
  form: 'Director left';
  name: string;
}

export interface DirectorJoinedFiling extends BaseRawFiling {
  form: 'Director joined';
  name: string;
}

export type ValidFiling =
  | IncorporationFiling
  | AccountsFiling
  | AnnualReturnFiling
  | ShareAllotmentFiling
  | LoanRegisteredFiling
  | LoanRepaidFiling
  | DirectorLeftFiling
  | DirectorJoinedFiling;

export type FilingValidationStatus = 'valid' | 'partial' | 'invalid';

export interface ValidatedFilingEntry {
  sourceIndex: number;
  status: FilingValidationStatus;
  filingId: string | null;
  form: string | null;
  original: unknown;
  parsed: ValidFiling | null;
  validFields: Record<string, unknown>;
  additionalFields: Record<string, unknown>;
  issues: ValidationIssue[];
}

export interface ValidFilingReference {
  sourceIndex: number;
  filing: ValidFiling;
  additionalFields: Record<string, unknown>;
}

export interface DatasetValidationSummary {
  totalFilings: number;
  validCount: number;
  partialCount: number;
  invalidCount: number;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  isUsable: boolean;
}

export type DatasetValidationStatus = 'valid' | 'partial' | 'empty' | 'invalid';

export interface ValidationResult {
  status: DatasetValidationStatus;
  rootValid: boolean;
  company: string | null;
  note: string | null;
  additionalRootFields: Record<string, unknown>;
  entries: ValidatedFilingEntry[];
  validFilings: ValidFilingReference[];
  issues: ValidationIssue[];
  summary: DatasetValidationSummary;
}
