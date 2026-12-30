/**
 * Normalization layer public API.
 * Provides pure, reusable functions for date, financial year, and monetary normalization.
 */

export {
  isValidCalendarDate,
  normalizeDate,
  type FieldNormalizationContext,
} from './normalizeDate';
export { deriveIndianFinancialYear, normalizeFinancialYear } from './normalizeFinancialYear';
export {
  UNIT_MULTIPLIERS,
  UNIT_POWERS_OF_TEN,
  isSupportedMonetaryUnit,
  normalizeMonetaryAmount,
  preserveInrAmount,
} from './normalizeMoney';
