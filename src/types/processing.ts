import type { NormalizedFilingRecord } from './normalization';

export type ResolutionActionCode =
  | 'DUPLICATE_REMOVED'
  | 'DUPLICATE_CONFLICT'
  | 'REVISED_ACCOUNT_SELECTED'
  | 'COMPETING_ACCOUNTS_CONFLICT';

export type ResolutionSeverity = 'info' | 'warning' | 'error';

export interface RevisionDeltas {
  revenueInr: number | null;
  profitInr: number | null;
}

export interface ResolutionEvent {
  code: ResolutionActionCode;
  severity: ResolutionSeverity;
  financialYear: string | null;
  filingIds: string[];
  sourceIndexes: number[];
  selectedSourceIndex: number | null;
  supersededSourceIndexes: number[];
  message: string;
  deltas: RevisionDeltas | null;
}

export interface RevisionHistoryEntry {
  financialYear: string;
  status: 'resolved' | 'ambiguous';
  activeSourceIndex: number | null;
  activeFilingId: string | null;
  supersededRecords: NormalizedFilingRecord[];
  competingRecords: NormalizedFilingRecord[];
  deltas: RevisionDeltas | null;
  explanation: string;
}

export interface DeduplicationResult {
  deduplicatedRecords: NormalizedFilingRecord[];
  removedDuplicates: NormalizedFilingRecord[];
  conflictingDuplicates: NormalizedFilingRecord[];
  events: ResolutionEvent[];
}

export interface RevisionResolutionResult {
  activeRecords: NormalizedFilingRecord[];
  supersededAccounts: NormalizedFilingRecord[];
  ambiguousAccounts: NormalizedFilingRecord[];
  revisionHistory: RevisionHistoryEntry[];
  events: ResolutionEvent[];
}
