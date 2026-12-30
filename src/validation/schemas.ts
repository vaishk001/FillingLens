import { z } from 'zod';
import { FILING_FORMS, MONETARY_UNITS, type FilingForm } from '../types/validation';

/**
 * Reusable strict Zod field schemas.
 * - No coercion (e.g., numeric strings are rejected instead of converted).
 * - No mutation (e.g., strings are NOT trimmed so original formatting is preserved).
 * - No default zero substitution for missing financial values.
 */
export const nonEmptyStringSchema = z.string().refine((value) => value.trim().length > 0, {
  error: 'Expected a non-empty string.',
});

export const finiteNumberSchema = z.number().refine((value) => Number.isFinite(value), {
  error: 'Expected a finite number.',
});

export const nonNegativeNumberSchema = finiteNumberSchema.refine((value) => value >= 0, {
  error: 'Expected a non-negative number.',
});

export const positiveIntegerSchema = finiteNumberSchema.refine(
  (value) => Number.isInteger(value) && value > 0,
  {
    error: 'Expected a positive integer.',
  }
);

export const nonNegativeIntegerSchema = finiteNumberSchema.refine(
  (value) => Number.isInteger(value) && value >= 0,
  {
    error: 'Expected a non-negative integer.',
  }
);

export const monetaryUnitSchema = z.enum(MONETARY_UNITS);

export const filingFormSchema = z.enum(FILING_FORMS);

export const nullableFinancialYearSchema = nonEmptyStringSchema.nullable();

const baseFields = {
  id: nonEmptyStringSchema,
  filed: nonEmptyStringSchema,
  financial_year: nullableFinancialYearSchema,
};

export const incorporationFilingSchema = z.looseObject({
  ...baseFields,
  form: z.literal('Incorporation'),
  directors: z.array(nonEmptyStringSchema).min(1, {
    error: 'Expected at least one director name.',
  }),
  capital_inr: nonNegativeNumberSchema,
});

export const accountsFilingSchema = z.looseObject({
  id: nonEmptyStringSchema,
  form: z.literal('Accounts'),
  filed: nonEmptyStringSchema,
  financial_year: nonEmptyStringSchema,
  unit: monetaryUnitSchema,
  revenue: nonNegativeNumberSchema,
  profit: finiteNumberSchema,
  note: nonEmptyStringSchema.optional(),
});

export const annualReturnFilingSchema = z.looseObject({
  id: nonEmptyStringSchema,
  form: z.literal('Annual return'),
  filed: nonEmptyStringSchema,
  financial_year: nonEmptyStringSchema,
  shareholders: nonNegativeIntegerSchema,
});

export const shareAllotmentFilingSchema = z.looseObject({
  ...baseFields,
  form: z.literal('Share allotment'),
  shares: positiveIntegerSchema,
  raised_inr: nonNegativeNumberSchema,
});

export const loanRegisteredFilingSchema = z.looseObject({
  ...baseFields,
  form: z.literal('Loan registered'),
  lender: nonEmptyStringSchema,
  amount_inr: nonNegativeNumberSchema,
});

export const loanRepaidFilingSchema = z.looseObject({
  ...baseFields,
  form: z.literal('Loan repaid'),
  lender: nonEmptyStringSchema,
  amount_inr: nonNegativeNumberSchema,
});

export const directorLeftFilingSchema = z.looseObject({
  ...baseFields,
  form: z.literal('Director left'),
  name: nonEmptyStringSchema,
});

export const directorJoinedFilingSchema = z.looseObject({
  ...baseFields,
  form: z.literal('Director joined'),
  name: nonEmptyStringSchema,
});

export const FILING_SCHEMA_MAP: Record<FilingForm, z.ZodObject<z.ZodRawShape>> = {
  Incorporation: incorporationFilingSchema,
  Accounts: accountsFilingSchema,
  'Annual return': annualReturnFilingSchema,
  'Share allotment': shareAllotmentFilingSchema,
  'Loan registered': loanRegisteredFilingSchema,
  'Loan repaid': loanRepaidFilingSchema,
  'Director left': directorLeftFilingSchema,
  'Director joined': directorJoinedFilingSchema,
};

export const KNOWN_ROOT_FIELDS = ['company', 'note', 'filings'] as const;

export const KNOWN_FILING_FIELDS: Record<FilingForm, readonly string[]> = {
  Incorporation: ['id', 'form', 'filed', 'financial_year', 'directors', 'capital_inr'],
  Accounts: ['id', 'form', 'filed', 'financial_year', 'unit', 'revenue', 'profit', 'note'],
  'Annual return': ['id', 'form', 'filed', 'financial_year', 'shareholders'],
  'Share allotment': ['id', 'form', 'filed', 'financial_year', 'shares', 'raised_inr'],
  'Loan registered': ['id', 'form', 'filed', 'financial_year', 'lender', 'amount_inr'],
  'Loan repaid': ['id', 'form', 'filed', 'financial_year', 'lender', 'amount_inr'],
  'Director left': ['id', 'form', 'filed', 'financial_year', 'name'],
  'Director joined': ['id', 'form', 'filed', 'financial_year', 'name'],
};
