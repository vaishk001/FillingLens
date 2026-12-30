import {
  deriveIndianFinancialYear,
  normalizeDate,
  normalizeFinancialYear,
  normalizeMonetaryAmount,
  preserveInrAmount,
} from '../normalization';
import type {
  NormalizationAction,
  NormalizationIssue,
  NormalizedFilingRecord,
  NormalizedMonetaryFields,
  NormalizedNonMonetaryFields,
  ProcessedDatasetResult,
} from '../types/normalization';
import type { ValidatedFilingEntry, ValidationResult } from '../types/validation';
import { computeFinancialAnalytics } from '../analytics';
import { analyzeDataQuality } from '../intelligence';
import { buildCompanyStory } from '../storytelling';
import type { DataQualityOptions } from '../types/intelligence';
import { validateFilingsDataset, validateFilingsJson } from '../validation';
import { deduplicateFilings } from './deduplicateFilings';
import { resolveRevisions } from './resolveRevisions';

function getFieldValue(entry: ValidatedFilingEntry, field: string): unknown {
  if (entry.parsed !== null && field in entry.parsed) {
    return (entry.parsed as unknown as Record<string, unknown>)[field];
  }
  return entry.validFields[field];
}

function hasValidationIssueForField(entry: ValidatedFilingEntry, field: string): boolean {
  return entry.issues.some((issue) => issue.field === field && issue.severity === 'error');
}

function getStringOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function getNumberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function getStringArrayOrNull(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  if (!value.every((item) => typeof item === 'string')) return null;
  return [...value];
}

function emptyMonetaryFields(): NormalizedMonetaryFields {
  return {
    revenue: null,
    profit: null,
    capitalInr: null,
    raisedInr: null,
    amountInr: null,
  };
}

function emptyDetails(): NormalizedNonMonetaryFields {
  return {
    directors: null,
    shareholders: null,
    shares: null,
    lender: null,
    name: null,
    note: null,
  };
}

function normalizeEntry(entry: ValidatedFilingEntry): NormalizedFilingRecord {
  const actions: NormalizationAction[] = [];
  const issues: NormalizationIssue[] = [];
  const baseCtx = { sourceIndex: entry.sourceIndex, filingId: entry.filingId };

  const rawFiledValue = getFieldValue(entry, 'filed');
  const rawFiled = getStringOrNull(rawFiledValue);
  const filedResult = normalizeDate(rawFiledValue, { ...baseCtx, field: 'filed' });
  if (filedResult.action) actions.push(filedResult.action);
  if (filedResult.issue) issues.push(filedResult.issue);

  const rawFyValue = getFieldValue(entry, 'financial_year');
  const rawFinancialYear = getStringOrNull(rawFyValue);
  const fyResult = normalizeFinancialYear(rawFyValue, { ...baseCtx, field: 'financial_year' });
  if (fyResult.action) actions.push(fyResult.action);
  if (fyResult.issue) issues.push(fyResult.issue);

  let derivedFinancialYear = null;
  if (fyResult.value === null && rawFinancialYear === null && filedResult.value !== null) {
    const derivedResult = deriveIndianFinancialYear(filedResult.value.iso, {
      ...baseCtx,
      field: 'financial_year',
    });
    derivedFinancialYear = derivedResult.value;
    if (derivedResult.action) actions.push(derivedResult.action);
    if (derivedResult.issue) issues.push(derivedResult.issue);
  }

  const monetary = emptyMonetaryFields();
  const details = emptyDetails();

  switch (entry.form) {
    case 'Accounts': {
      // Avoid emitting duplicate normalization errors when validation already rejected `unit`.
      // The original invalid unit value is preserved in validation diagnostics and `entry.original`.
      if (!hasValidationIssueForField(entry, 'unit')) {
        const unit = getFieldValue(entry, 'unit');
        const revResult = normalizeMonetaryAmount(getFieldValue(entry, 'revenue'), unit, {
          ...baseCtx,
          field: 'revenue',
        });
        monetary.revenue = revResult.value;
        if (revResult.action) actions.push(revResult.action);
        if (revResult.issue) issues.push(revResult.issue);

        const profitResult = normalizeMonetaryAmount(getFieldValue(entry, 'profit'), unit, {
          ...baseCtx,
          field: 'profit',
        });
        monetary.profit = profitResult.value;
        if (profitResult.action) actions.push(profitResult.action);
        if (profitResult.issue) issues.push(profitResult.issue);
      }

      details.note = getStringOrNull(getFieldValue(entry, 'note'));
      break;
    }
    case 'Incorporation': {
      const capitalResult = preserveInrAmount(getFieldValue(entry, 'capital_inr'), {
        ...baseCtx,
        field: 'capital_inr',
      });
      monetary.capitalInr = capitalResult.value;
      if (capitalResult.action) actions.push(capitalResult.action);
      if (capitalResult.issue) issues.push(capitalResult.issue);

      details.directors = getStringArrayOrNull(getFieldValue(entry, 'directors'));
      break;
    }
    case 'Annual return': {
      details.shareholders = getNumberOrNull(getFieldValue(entry, 'shareholders'));
      break;
    }
    case 'Share allotment': {
      const raisedResult = preserveInrAmount(getFieldValue(entry, 'raised_inr'), {
        ...baseCtx,
        field: 'raised_inr',
      });
      monetary.raisedInr = raisedResult.value;
      if (raisedResult.action) actions.push(raisedResult.action);
      if (raisedResult.issue) issues.push(raisedResult.issue);

      details.shares = getNumberOrNull(getFieldValue(entry, 'shares'));
      break;
    }
    case 'Loan registered':
    case 'Loan repaid': {
      const amountResult = preserveInrAmount(getFieldValue(entry, 'amount_inr'), {
        ...baseCtx,
        field: 'amount_inr',
      });
      monetary.amountInr = amountResult.value;
      if (amountResult.action) actions.push(amountResult.action);
      if (amountResult.issue) issues.push(amountResult.issue);

      details.lender = getStringOrNull(getFieldValue(entry, 'lender'));
      break;
    }
    case 'Director left':
    case 'Director joined': {
      details.name = getStringOrNull(getFieldValue(entry, 'name'));
      break;
    }
    default:
      break;
  }

  const hasNormalizationError = issues.some((issue) => issue.severity === 'error');

  return {
    sourceIndex: entry.sourceIndex,
    filingId: entry.filingId,
    form: entry.form,
    validationStatus: entry.status,
    normalizationStatus: hasNormalizationError ? 'failed' : 'normalized',
    original: entry.original,
    additionalFields: entry.additionalFields,
    rawFiled,
    filedDate: filedResult.value,
    rawFinancialYear,
    financialYear: fyResult.value,
    derivedFinancialYear,
    monetary,
    details,
    actions,
    issues,
  };
}

function finalizeResult(
  validation: ValidationResult,
  dataQualityOptions?: DataQualityOptions
): ProcessedDatasetResult {
  const records: NormalizedFilingRecord[] = [];
  const actions: NormalizationAction[] = [];
  const issues: NormalizationIssue[] = [];
  let fullyUsableRecordCount = 0;
  let normalizationFailedRecordCount = 0;

  for (const entry of validation.entries) {
    const normalized = normalizeEntry(entry);
    records.push(normalized);
    actions.push(...normalized.actions);
    issues.push(...normalized.issues);
    if (normalized.normalizationStatus === 'failed') {
      normalizationFailedRecordCount += 1;
    } else if (normalized.validationStatus === 'valid') {
      fullyUsableRecordCount += 1;
    }
  }

  const dedupeResult = deduplicateFilings(records);
  const revisionResult = resolveRevisions(dedupeResult.deduplicatedRecords);
  const resolutions = [...dedupeResult.events, ...revisionResult.events];
  const dataQuality = analyzeDataQuality(
    {
      records,
      activeRecords: revisionResult.activeRecords,
      resolutions,
      actions,
    },
    dataQualityOptions
  );
  const analytics = computeFinancialAnalytics({
    activeRecords: revisionResult.activeRecords,
    ambiguousAccounts: revisionResult.ambiguousAccounts,
    revisionHistory: revisionResult.revisionHistory,
    dataQuality,
  });
  const story = buildCompanyStory({
    company: validation.company,
    activeRecords: revisionResult.activeRecords,
    analytics,
    dataQuality,
  });

  return {
    validation,
    company: validation.company,
    note: validation.note,
    additionalRootFields: validation.additionalRootFields,
    records,
    activeRecords: revisionResult.activeRecords,
    removedDuplicates: dedupeResult.removedDuplicates,
    conflictingDuplicates: dedupeResult.conflictingDuplicates,
    supersededAccounts: revisionResult.supersededAccounts,
    ambiguousAccounts: revisionResult.ambiguousAccounts,
    revisionHistory: revisionResult.revisionHistory,
    resolutions,
    dataQuality,
    analytics,
    timeline: story.timeline,
    story,
    actions,
    issues,
    summary: {
      totalRecords: records.length,
      validRecordCount: validation.summary.validCount,
      partialRecordCount: validation.summary.partialCount,
      invalidRecordCount: validation.summary.invalidCount,
      fullyUsableRecordCount,
      normalizationFailedRecordCount,
      activeRecordCount: revisionResult.activeRecords.length,
      removedDuplicateCount: dedupeResult.removedDuplicates.length,
      conflictingDuplicateCount: dedupeResult.conflictingDuplicates.length,
      supersededAccountCount: revisionResult.supersededAccounts.length,
      ambiguousAccountCount: revisionResult.ambiguousAccounts.length,
      resolutionEventCount: resolutions.length,
      actionCount: actions.length,
      normalizationIssueCount: issues.length,
      validationErrorCount: validation.summary.errorCount,
      validationWarningCount: validation.summary.warningCount,
      validationInfoCount: validation.summary.infoCount,
    },
  };
}

/**
 * Validates, normalizes, deduplicates, and resolves revised Accounts filings
 * without mutating input. Source records remain intact in `records`.
 */
export function processDataset(
  input: unknown,
  dataQualityOptions?: DataQualityOptions
): ProcessedDatasetResult {
  return finalizeResult(validateFilingsDataset(input), dataQualityOptions);
}

/**
 * Safely parses, validates, and normalizes a raw JSON corporate filing dataset.
 */
export function processDatasetJson(
  rawJson: string,
  dataQualityOptions?: DataQualityOptions
): ProcessedDatasetResult {
  return finalizeResult(validateFilingsJson(rawJson), dataQualityOptions);
}
