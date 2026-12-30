import type { NormalizedFieldResult, NormalizedFinancialYear } from '../types/normalization';
import type { FieldNormalizationContext } from './normalizeDate';

const FY_SHORT_PATTERN = /^(\d{4})-(\d{2})$/;
const FY_FULL_PATTERN = /^(\d{4})-(\d{4})$/;
const ISO_DATE_PREFIX_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function formatFinancialYearLabel(startYear: number, endYear: number): string {
  const endSuffix = String(endYear % 100).padStart(2, '0');
  return `${String(startYear)}-${endSuffix}`;
}

/**
 * Normalizes a financial year string (YYYY-YY or YYYY-YYYY) into a consistent
 * label, startYear, and endYear, validating that the period is consecutive.
 * Preserves missing values (null/undefined) as null.
 */
export function normalizeFinancialYear(
  rawValue: unknown,
  context: FieldNormalizationContext = { field: 'financial_year' }
): NormalizedFieldResult<NormalizedFinancialYear> {
  const sourceIndex = context.sourceIndex ?? null;
  const filingId = context.filingId ?? null;

  if (rawValue === null || rawValue === undefined) {
    return { value: null, action: null, issue: null };
  }

  if (typeof rawValue !== 'string' || rawValue.trim().length === 0) {
    return {
      value: null,
      action: null,
      issue: {
        code: 'INVALID_FINANCIAL_YEAR_FORMAT',
        severity: 'error',
        field: context.field,
        sourceIndex,
        filingId,
        originalValue: rawValue,
        message: `Field "${context.field}" must be a financial year string like YYYY-YY or YYYY-YYYY.`,
      },
    };
  }

  let startYear: number;
  let endYear: number;

  const shortMatch = FY_SHORT_PATTERN.exec(rawValue);
  const fullMatch = FY_FULL_PATTERN.exec(rawValue);

  if (shortMatch) {
    startYear = Number(shortMatch[1]);
    const shortEnd = Number(shortMatch[2]);
    const centuryBase = Math.floor(startYear / 100) * 100;
    const expectedRollover = startYear % 100 === 99 && shortEnd === 0;
    endYear = expectedRollover ? centuryBase + 100 : centuryBase + shortEnd;
  } else if (fullMatch) {
    startYear = Number(fullMatch[1]);
    endYear = Number(fullMatch[2]);
  } else {
    return {
      value: null,
      action: null,
      issue: {
        code: 'INVALID_FINANCIAL_YEAR_FORMAT',
        severity: 'error',
        field: context.field,
        sourceIndex,
        filingId,
        originalValue: rawValue,
        message: `Unsupported financial year format "${rawValue}". Expected YYYY-YY or YYYY-YYYY.`,
      },
    };
  }

  if (endYear !== startYear + 1) {
    return {
      value: null,
      action: null,
      issue: {
        code: 'NON_CONSECUTIVE_FINANCIAL_YEAR',
        severity: 'error',
        field: context.field,
        sourceIndex,
        filingId,
        originalValue: rawValue,
        message: `Financial year "${rawValue}" does not represent consecutive years (${String(startYear)} to ${String(endYear)}).`,
      },
    };
  }

  const label = formatFinancialYearLabel(startYear, endYear);
  const wasConverted = rawValue !== label;

  return {
    value: {
      label,
      startYear,
      endYear,
      original: rawValue,
      derived: false,
    },
    action: wasConverted
      ? {
          code: 'FINANCIAL_YEAR_NORMALIZED',
          field: context.field,
          sourceIndex,
          filingId,
          originalValue: rawValue,
          normalizedValue: label,
          message: `Normalized financial year "${rawValue}" to "${label}".`,
        }
      : null,
    issue: null,
  };
}

/**
 * Derives an Indian Financial Year (April 1 to March 31) from a normalized ISO date.
 * Used as contextual attribution when event filings legitimately have financial_year: null.
 */
export function deriveIndianFinancialYear(
  isoDate: string | null | undefined,
  context: FieldNormalizationContext = { field: 'financial_year' }
): NormalizedFieldResult<NormalizedFinancialYear> {
  const sourceIndex = context.sourceIndex ?? null;
  const filingId = context.filingId ?? null;

  if (isoDate === null || isoDate === undefined) {
    return { value: null, action: null, issue: null };
  }

  const match = ISO_DATE_PREFIX_PATTERN.exec(isoDate);
  if (!match) {
    return {
      value: null,
      action: null,
      issue: {
        code: 'INVALID_DATE_FORMAT',
        severity: 'error',
        field: context.field,
        sourceIndex,
        filingId,
        originalValue: isoDate,
        message: `Cannot derive financial year from non-ISO date "${isoDate}".`,
      },
    };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const startYear = month >= 4 ? year : year - 1;
  const endYear = startYear + 1;
  const label = formatFinancialYearLabel(startYear, endYear);

  return {
    value: {
      label,
      startYear,
      endYear,
      original: null,
      derived: true,
    },
    action: {
      code: 'FINANCIAL_YEAR_DERIVED',
      field: context.field,
      sourceIndex,
      filingId,
      originalValue: null,
      normalizedValue: label,
      message: `Derived Indian financial year "${label}" from filing date "${isoDate}".`,
    },
    issue: null,
  };
}
