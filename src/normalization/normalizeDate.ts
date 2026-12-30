import type {
  DateInputFormat,
  NormalizedDate,
  NormalizedFieldResult,
} from '../types/normalization';

export interface FieldNormalizationContext {
  field: string;
  sourceIndex?: number | null;
  filingId?: string | null;
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DMY_SLASH_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function getDaysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1 || month < 1 || month > 12 || day < 1) {
    return false;
  }
  return day <= getDaysInMonth(year, month);
}

function formatIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Pure date normalizer.
 * Explicitly supports YYYY-MM-DD and DD/MM/YYYY formats, normalizes to YYYY-MM-DD,
 * rejects impossible calendar dates, and preserves missing values as null.
 */
export function normalizeDate(
  rawValue: unknown,
  context: FieldNormalizationContext = { field: 'filed' }
): NormalizedFieldResult<NormalizedDate> {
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
        code: 'INVALID_DATE_FORMAT',
        severity: 'error',
        field: context.field,
        sourceIndex,
        filingId,
        originalValue: rawValue,
        message: `Field "${context.field}" must be a non-empty date string in YYYY-MM-DD or DD/MM/YYYY format.`,
      },
    };
  }

  let year: number;
  let month: number;
  let day: number;
  let format: DateInputFormat;

  const isoMatch = ISO_DATE_PATTERN.exec(rawValue);
  const dmyMatch = DMY_SLASH_PATTERN.exec(rawValue);

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
    format = 'YYYY-MM-DD';
  } else if (dmyMatch) {
    day = Number(dmyMatch[1]);
    month = Number(dmyMatch[2]);
    year = Number(dmyMatch[3]);
    format = 'DD/MM/YYYY';
  } else {
    return {
      value: null,
      action: null,
      issue: {
        code: 'INVALID_DATE_FORMAT',
        severity: 'error',
        field: context.field,
        sourceIndex,
        filingId,
        originalValue: rawValue,
        message: `Unsupported date format "${rawValue}". Expected YYYY-MM-DD or DD/MM/YYYY.`,
      },
    };
  }

  if (!isValidCalendarDate(year, month, day)) {
    return {
      value: null,
      action: null,
      issue: {
        code: 'IMPOSSIBLE_CALENDAR_DATE',
        severity: 'error',
        field: context.field,
        sourceIndex,
        filingId,
        originalValue: rawValue,
        message: `Date "${rawValue}" is not a valid calendar date.`,
      },
    };
  }

  const iso = formatIsoDate(year, month, day);
  const wasConverted = rawValue !== iso;

  return {
    value: {
      iso,
      original: rawValue,
      format,
      wasConverted,
    },
    action: wasConverted
      ? {
          code: 'DATE_FORMAT_NORMALIZED',
          field: context.field,
          sourceIndex,
          filingId,
          originalValue: rawValue,
          normalizedValue: iso,
          message: `Normalized date "${rawValue}" (${format}) to ISO format "${iso}".`,
        }
      : null,
    issue: null,
  };
}
