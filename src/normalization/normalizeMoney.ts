import { MONETARY_UNITS, type MonetaryUnit } from '../types/validation';
import type { NormalizedFieldResult, NormalizedMonetaryValue } from '../types/normalization';
import type { FieldNormalizationContext } from './normalizeDate';

export const UNIT_POWERS_OF_TEN: Record<MonetaryUnit, number> = {
  rupees: 0,
  lakhs: 5,
  crores: 7,
};

export const UNIT_MULTIPLIERS: Record<MonetaryUnit, number> = {
  rupees: 1,
  lakhs: 100_000,
  crores: 10_000_000,
};

const SUPPORTED_UNIT_SET = new Set<string>(MONETARY_UNITS);

function normalizeNegativeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

/**
 * Shifts a finite decimal number by a non-negative integer power of 10 using
 * string decimal manipulation to avoid binary floating-point artifacts
 * (e.g. 4.1 * 100000 => 410000 instead of 409999.99999999994).
 */
function scaleByPowerOfTen(value: number, powerOfTen: number): number {
  if (powerOfTen === 0) {
    return normalizeNegativeZero(value);
  }

  const isNegative = value < 0;
  const absStr = Math.abs(value).toString();

  // Handle scientific notation if JavaScript emits it (e.g. 1e-7 or 1.5e+21)
  const expParts = absStr.toLowerCase().split('e');
  const mantissa = expParts[0] ?? '0';
  const baseExponent = expParts[1] !== undefined ? Number(expParts[1]) : 0;
  const totalExponent = baseExponent + powerOfTen;

  const dotIndex = mantissa.indexOf('.');
  const digits =
    dotIndex === -1 ? mantissa : mantissa.slice(0, dotIndex) + mantissa.slice(dotIndex + 1);
  const fractionalLength = dotIndex === -1 ? 0 : mantissa.length - dotIndex - 1;
  const shift = totalExponent - fractionalLength;

  let unsignedResultStr: string;
  if (shift >= 0) {
    unsignedResultStr = digits + '0'.repeat(shift);
  } else {
    const insertAt = digits.length + shift;
    if (insertAt > 0) {
      unsignedResultStr = `${digits.slice(0, insertAt)}.${digits.slice(insertAt)}`;
    } else {
      unsignedResultStr = `0.${'0'.repeat(-insertAt)}${digits}`;
    }
  }

  const signed = Number(isNegative ? `-${unsignedResultStr}` : unsignedResultStr);
  return normalizeNegativeZero(signed);
}

function isSafeMonetaryNumber(value: number): boolean {
  if (!Number.isFinite(value)) return false;
  return Math.abs(value) <= Number.MAX_SAFE_INTEGER;
}

export function isSupportedMonetaryUnit(unit: unknown): unit is MonetaryUnit {
  return typeof unit === 'string' && SUPPORTED_UNIT_SET.has(unit);
}

/**
 * Converts a monetary amount denominated in rupees, lakhs, or crores into INR.
 * - Preserves negative values, zero, and legitimate decimals.
 * - Preserves missing values (null/undefined) as null, never 0.
 * - Flags unsupported units, non-finite numbers, and unsafe calculations.
 */
export function normalizeMonetaryAmount(
  rawValue: unknown,
  rawUnit: unknown,
  context: FieldNormalizationContext
): NormalizedFieldResult<NormalizedMonetaryValue> {
  const sourceIndex = context.sourceIndex ?? null;
  const filingId = context.filingId ?? null;

  if (rawValue === null || rawValue === undefined) {
    return { value: null, action: null, issue: null };
  }

  if (typeof rawValue !== 'number' || !Number.isFinite(rawValue)) {
    return {
      value: null,
      action: null,
      issue: {
        code: 'NON_FINITE_MONETARY_VALUE',
        severity: 'error',
        field: context.field,
        sourceIndex,
        filingId,
        originalValue: rawValue,
        message: `Field "${context.field}" must be a finite number for monetary conversion.`,
      },
    };
  }

  if (!isSupportedMonetaryUnit(rawUnit)) {
    return {
      value: null,
      action: null,
      issue: {
        code: 'UNSUPPORTED_MONETARY_UNIT',
        severity: 'error',
        field: context.field,
        sourceIndex,
        filingId,
        originalValue: rawUnit,
        message: `Unsupported monetary unit "${String(rawUnit)}". Supported units: ${MONETARY_UNITS.join(', ')}.`,
      },
    };
  }

  const power = UNIT_POWERS_OF_TEN[rawUnit];
  const multiplier = UNIT_MULTIPLIERS[rawUnit];
  const valueInr = scaleByPowerOfTen(rawValue, power);

  if (!isSafeMonetaryNumber(valueInr)) {
    return {
      value: null,
      action: null,
      issue: {
        code: 'UNSAFE_MONETARY_CALCULATION',
        severity: 'error',
        field: context.field,
        sourceIndex,
        filingId,
        originalValue: rawValue,
        message: `Converting ${String(rawValue)} ${rawUnit} to INR exceeds safe numeric bounds.`,
      },
    };
  }

  const wasConverted = multiplier !== 1;
  const normalizedOriginal = normalizeNegativeZero(rawValue);

  return {
    value: {
      valueInr,
      originalValue: normalizedOriginal,
      originalUnit: rawUnit,
      multiplier,
      wasConverted,
    },
    action: wasConverted
      ? {
          code: 'MONETARY_UNIT_CONVERTED',
          field: context.field,
          sourceIndex,
          filingId,
          originalValue: normalizedOriginal,
          normalizedValue: valueInr,
          message: `Converted "${context.field}" from ${String(normalizedOriginal)} ${rawUnit} to ${String(valueInr)} INR (×${String(multiplier)}).`,
        }
      : null,
    issue: null,
  };
}

/**
 * Preserves corporate monetary values that are already expressed in INR
 * (e.g., capital_inr, raised_inr, amount_inr) without applying any multiplier.
 */
export function preserveInrAmount(
  rawValue: unknown,
  context: FieldNormalizationContext
): NormalizedFieldResult<NormalizedMonetaryValue> {
  const sourceIndex = context.sourceIndex ?? null;
  const filingId = context.filingId ?? null;

  if (rawValue === null || rawValue === undefined) {
    return { value: null, action: null, issue: null };
  }

  if (typeof rawValue !== 'number' || !Number.isFinite(rawValue)) {
    return {
      value: null,
      action: null,
      issue: {
        code: 'NON_FINITE_MONETARY_VALUE',
        severity: 'error',
        field: context.field,
        sourceIndex,
        filingId,
        originalValue: rawValue,
        message: `Field "${context.field}" must be a finite number already denominated in INR.`,
      },
    };
  }

  const normalized = normalizeNegativeZero(rawValue);
  if (!isSafeMonetaryNumber(normalized)) {
    return {
      value: null,
      action: null,
      issue: {
        code: 'UNSAFE_MONETARY_CALCULATION',
        severity: 'error',
        field: context.field,
        sourceIndex,
        filingId,
        originalValue: rawValue,
        message: `INR value ${String(rawValue)} on "${context.field}" exceeds safe numeric bounds.`,
      },
    };
  }

  return {
    value: {
      valueInr: normalized,
      originalValue: normalized,
      originalUnit: 'inr_native',
      multiplier: 1,
      wasConverted: false,
    },
    action: {
      code: 'INR_VALUE_PRESERVED',
      field: context.field,
      sourceIndex,
      filingId,
      originalValue: normalized,
      normalizedValue: normalized,
      message: `Preserved native INR value ${String(normalized)} on "${context.field}" without applying a multiplier.`,
    },
    issue: null,
  };
}
