import { describe, expect, it } from 'vitest';
import sampleDataset from '../../public/data/filings.json';
import {
  deriveIndianFinancialYear,
  normalizeDate,
  normalizeFinancialYear,
  normalizeMonetaryAmount,
  preserveInrAmount,
} from '../normalization';
import { processDataset, processDatasetJson } from '../processing';

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.freeze(value);
    for (const nested of Object.values(value as Record<string, unknown>)) {
      deepFreeze(nested);
    }
  }
  return value;
}

describe('normalizeDate', () => {
  it('accepts valid YYYY-MM-DD and DD/MM/YYYY dates and logs conversion action', () => {
    const iso = normalizeDate('2024-02-29', { field: 'filed' });
    expect(iso.value).toEqual({
      iso: '2024-02-29',
      original: '2024-02-29',
      format: 'YYYY-MM-DD',
      wasConverted: false,
    });
    expect(iso.action).toBeNull();
    expect(iso.issue).toBeNull();

    const dmy = normalizeDate('29/10/2019', { field: 'filed', sourceIndex: 6, filingId: 'S1081' });
    expect(dmy.value).toEqual({
      iso: '2019-10-29',
      original: '29/10/2019',
      format: 'DD/MM/YYYY',
      wasConverted: true,
    });
    expect(dmy.action?.code).toBe('DATE_FORMAT_NORMALIZED');
    expect(dmy.issue).toBeNull();
  });

  it('rejects impossible calendar dates and unsupported formats', () => {
    expect(normalizeDate('2023-02-29').issue?.code).toBe('IMPOSSIBLE_CALENDAR_DATE');
    expect(normalizeDate('31/04/2020').issue?.code).toBe('IMPOSSIBLE_CALENDAR_DATE');
    expect(normalizeDate('2020-13-01').issue?.code).toBe('IMPOSSIBLE_CALENDAR_DATE');
    expect(normalizeDate('10-29-2019').issue?.code).toBe('INVALID_DATE_FORMAT');
    expect(normalizeDate('2019/10/29').issue?.code).toBe('INVALID_DATE_FORMAT');
  });

  it('preserves missing dates as null', () => {
    expect(normalizeDate(null)).toEqual({ value: null, action: null, issue: null });
    expect(normalizeDate(undefined)).toEqual({ value: null, action: null, issue: null });
  });
});

describe('normalizeFinancialYear & deriveIndianFinancialYear', () => {
  it('normalizes YYYY-YY and YYYY-YYYY formats and handles century rollover', () => {
    const short = normalizeFinancialYear('2016-17');
    expect(short.value).toEqual({
      label: '2016-17',
      startYear: 2016,
      endYear: 2017,
      original: '2016-17',
      derived: false,
    });
    expect(short.action).toBeNull();

    const full = normalizeFinancialYear('2021-2022');
    expect(full.value?.label).toBe('2021-22');
    expect(full.action?.code).toBe('FINANCIAL_YEAR_NORMALIZED');

    const rollover = normalizeFinancialYear('1999-00');
    expect(rollover.value).toMatchObject({ label: '1999-00', startYear: 1999, endYear: 2000 });
  });

  it('rejects non-consecutive and malformed financial years', () => {
    expect(normalizeFinancialYear('2016-18').issue?.code).toBe('NON_CONSECUTIVE_FINANCIAL_YEAR');
    expect(normalizeFinancialYear('2020-19').issue?.code).toBe('NON_CONSECUTIVE_FINANCIAL_YEAR');
    expect(normalizeFinancialYear('FY2020').issue?.code).toBe('INVALID_FINANCIAL_YEAR_FORMAT');
    expect(normalizeFinancialYear(null)).toEqual({ value: null, action: null, issue: null });
  });

  it('derives Indian financial year accurately across the March/April boundary', () => {
    expect(deriveIndianFinancialYear('2020-03-31').value?.label).toBe('2019-20');
    expect(deriveIndianFinancialYear('2020-04-01').value?.label).toBe('2020-21');
    const derived = deriveIndianFinancialYear('2016-07-11');
    expect(derived.value?.derived).toBe(true);
    expect(derived.value?.original).toBeNull();
    expect(derived.action?.code).toBe('FINANCIAL_YEAR_DERIVED');
  });
});

describe('normalizeMonetaryAmount & preserveInrAmount', () => {
  it('converts rupees, lakhs, and crores cleanly with decimal precision and signs', () => {
    expect(normalizeMonetaryAmount(1840000, 'rupees', { field: 'revenue' }).value?.valueInr).toBe(
      1840000
    );
    expect(normalizeMonetaryAmount(4.1, 'lakhs', { field: 'profit' }).value?.valueInr).toBe(410000);
    expect(normalizeMonetaryAmount(-22.6, 'lakhs', { field: 'profit' }).value?.valueInr).toBe(
      -2260000
    );
    expect(normalizeMonetaryAmount(6.38, 'crores', { field: 'revenue' }).value?.valueInr).toBe(
      63800000
    );
    expect(normalizeMonetaryAmount(0.000015, 'lakhs', { field: 'revenue' }).value?.valueInr).toBe(
      1.5
    );
    expect(normalizeMonetaryAmount(-0, 'rupees', { field: 'profit' }).value?.valueInr).toBe(0);
  });

  it('flags unsupported units, non-finite numbers, and unsafe overflow calculations', () => {
    expect(normalizeMonetaryAmount(10, 'millions', { field: 'revenue' }).issue?.code).toBe(
      'UNSUPPORTED_MONETARY_UNIT'
    );
    expect(normalizeMonetaryAmount(Number.NaN, 'lakhs', { field: 'revenue' }).issue?.code).toBe(
      'NON_FINITE_MONETARY_VALUE'
    );
    expect(normalizeMonetaryAmount(1e12, 'crores', { field: 'revenue' }).issue?.code).toBe(
      'UNSAFE_MONETARY_CALCULATION'
    );
  });

  it('preserves missing values as null and never applies a multiplier to native INR fields', () => {
    expect(normalizeMonetaryAmount(null, 'lakhs', { field: 'profit' })).toEqual({
      value: null,
      action: null,
      issue: null,
    });
    const preserved = preserveInrAmount(4500000, { field: 'raised_inr' });
    expect(preserved.value).toEqual({
      valueInr: 4500000,
      originalValue: 4500000,
      originalUnit: 'inr_native',
      multiplier: 1,
      wasConverted: false,
    });
    expect(preserved.action?.code).toBe('INR_VALUE_PRESERVED');
  });
});

describe('processDataset & processDatasetJson', () => {
  it('normalizes the demonstration dataset without deduplicating, selecting revisions, or altering suspicious values', () => {
    const frozen = deepFreeze(structuredClone(sampleDataset) as unknown);
    const result = processDataset(frozen);

    // All 19 records remain — NO deduplication of S1081 and NO removal of S1166
    expect(result.summary.totalRecords).toBe(19);
    expect(result.summary.normalizationIssueCount).toBe(0);
    expect(result.summary.validationErrorCount).toBe(0);

    const byIndex = (idx: number) => result.records[idx];

    // S1081 duplicate #1: DD/MM/YYYY normalized to ISO
    expect(byIndex(6)?.filingId).toBe('S1081');
    expect(byIndex(6)?.rawFiled).toBe('29/10/2019');
    expect(byIndex(6)?.filedDate?.iso).toBe('2019-10-29');
    expect(byIndex(6)?.actions.some((a) => a.code === 'DATE_FORMAT_NORMALIZED')).toBe(true);

    // S1081 duplicate #2 remains present
    expect(byIndex(7)?.filingId).toBe('S1081');
    expect(byIndex(7)?.filedDate?.iso).toBe('2019-10-29');

    // Exact normalized Accounts values matching docs/DATA_QUALITY.md
    expect(byIndex(1)?.monetary.revenue?.valueInr).toBe(1840000);
    expect(byIndex(1)?.monetary.profit?.valueInr).toBe(-310000);
    expect(byIndex(3)?.monetary.revenue?.valueInr).toBe(9640000);
    expect(byIndex(3)?.monetary.profit?.valueInr).toBe(410000);
    expect(byIndex(6)?.monetary.revenue?.valueInr).toBe(21470000);
    expect(byIndex(6)?.monetary.profit?.valueInr).toBe(1820000);
    expect(byIndex(9)?.monetary.revenue?.valueInr).toBe(19830000);
    expect(byIndex(9)?.monetary.profit?.valueInr).toBe(-2260000);
    expect(byIndex(12)?.monetary.revenue?.valueInr).toBe(40290000); // S1166 kept
    expect(byIndex(13)?.monetary.revenue?.valueInr).toBe(41290000); // S1171 kept
    expect(byIndex(15)?.monetary.revenue?.valueInr).toBe(63800000); // S1204 crores
    expect(byIndex(18)?.monetary.revenue?.valueInr).toBe(112460000); // S1266 lakhs

    // Suspicious S1239 MUST remain unchanged as-reported (lakhs)
    expect(byIndex(17)?.filingId).toBe('S1239');
    expect(byIndex(17)?.monetary.revenue?.originalUnit).toBe('lakhs');
    expect(byIndex(17)?.monetary.revenue?.valueInr).toBe(891000);
    expect(byIndex(17)?.monetary.profit?.valueInr).toBe(77000);

    // Native INR corporate fields preserved without extra multiplier
    expect(byIndex(0)?.monetary.capitalInr?.valueInr).toBe(100000);
    expect(byIndex(0)?.monetary.capitalInr?.multiplier).toBe(1);
    expect(byIndex(5)?.monetary.raisedInr?.valueInr).toBe(4500000);
    expect(byIndex(8)?.monetary.amountInr?.valueInr).toBe(12000000);

    // Event filings preserve rawFinancialYear: null and derive contextual FY
    expect(byIndex(0)?.rawFinancialYear).toBeNull();
    expect(byIndex(0)?.financialYear).toBeNull();
    expect(byIndex(0)?.derivedFinancialYear?.label).toBe('2016-17');
    expect(byIndex(14)?.derivedFinancialYear?.label).toBe('2019-20'); // S1190 2019-06-30
  });

  it('handles independent synthetic datasets with partial records and invalid dates/FYs', () => {
    const synthetic = {
      company: 'Nova Grid Systems Pvt Ltd',
      filings: [
        {
          id: 'N-100',
          form: 'Incorporation',
          filed: '05/04/2020',
          financial_year: null,
          directors: ['Kabir Das'],
          capital_inr: 250000,
        },
        {
          id: 'N-101',
          form: 'Accounts',
          filed: '31/02/2021', // impossible calendar date
          financial_year: '2020-2021',
          unit: 'crores',
          revenue: 3.75,
          // profit missing — must stay null!
        },
        {
          id: 'N-102',
          form: 'Annual return',
          filed: '2022-11-10',
          financial_year: '2020-22', // non-consecutive FY
          shareholders: 6,
        },
      ],
    };

    const result = processDatasetJson(JSON.stringify(synthetic));
    expect(result.company).toBe('Nova Grid Systems Pvt Ltd');
    expect(result.summary.totalRecords).toBe(3);

    expect(result.records[0]?.filedDate?.iso).toBe('2020-04-05');
    expect(result.records[0]?.derivedFinancialYear?.label).toBe('2020-21');
    expect(result.records[0]?.monetary.capitalInr?.valueInr).toBe(250000);

    // Partial Accounts record: valid revenue normalized, missing profit stays null, impossible date flagged
    expect(result.records[1]?.filedDate).toBeNull();
    expect(result.records[1]?.financialYear?.label).toBe('2020-21');
    expect(result.records[1]?.monetary.revenue?.valueInr).toBe(37500000);
    expect(result.records[1]?.monetary.profit).toBeNull();
    expect(result.records[1]?.issues.some((i) => i.code === 'IMPOSSIBLE_CALENDAR_DATE')).toBe(true);

    // Non-consecutive FY flagged
    expect(result.records[2]?.financialYear).toBeNull();
    expect(result.records[2]?.issues.some((i) => i.code === 'NON_CONSECUTIVE_FINANCIAL_YEAR')).toBe(
      true
    );
  });

  it('BUG-1 regression: preserves original invalid unit in diagnostics with zero redundant normalization errors', () => {
    const result = processDataset({
      company: 'Invalid Unit Co',
      filings: [
        {
          id: 'U1',
          form: 'Accounts',
          filed: '2024-10-01',
          financial_year: '2023-24',
          unit: 'millions',
          revenue: 50,
          profit: 5,
        },
      ],
    });

    // Exactly one validation error citing the actual received unit "millions"
    const unitErrors = result.validation.issues.filter((i) => i.field === 'unit');
    expect(unitErrors).toHaveLength(1);
    expect(unitErrors[0]?.code).toBe('INVALID_FIELD_VALUE');
    expect(unitErrors[0]?.message).toContain('"millions"');

    // No redundant UNSUPPORTED_MONETARY_UNIT errors claiming "undefined"
    expect(result.issues.filter((i) => i.code === 'UNSUPPORTED_MONETARY_UNIT')).toHaveLength(0);
    expect(result.records[0]?.monetary.revenue).toBeNull();
    expect(result.records[0]?.monetary.profit).toBeNull();
  });

  it('BUG-2 regression: distinguishes schema-valid records from fully usable normalized records', () => {
    const result = processDataset({
      company: 'Summary Accuracy Co',
      filings: [
        {
          id: 'D1',
          form: 'Accounts',
          filed: '2023-02-29', // impossible date (passes string schema, fails normalization)
          financial_year: '2022-24', // non-consecutive FY (passes string schema, fails normalization)
          unit: 'lakhs',
          revenue: 10,
          profit: 1,
        },
        {
          id: 'D2',
          form: 'Annual return',
          filed: '2024-11-10',
          financial_year: '2023-24',
          shareholders: 4,
        },
      ],
    });

    expect(result.summary.totalRecords).toBe(2);
    expect(result.summary.validRecordCount).toBe(2); // both schema-valid
    expect(result.summary.normalizationFailedRecordCount).toBe(1); // D1 failed normalization
    expect(result.summary.fullyUsableRecordCount).toBe(1); // only D2 fully usable
    expect(result.records[0]?.normalizationStatus).toBe('failed');
    expect(result.records[1]?.normalizationStatus).toBe('normalized');
  });

  it('covers century leap years, 2099-00 rollover, unsupported extra fields, and 10k-record scale', () => {
    expect(normalizeDate('1900-02-29').issue?.code).toBe('IMPOSSIBLE_CALENDAR_DATE');
    expect(normalizeDate('2000-02-29').value?.iso).toBe('2000-02-29');
    expect(normalizeFinancialYear('2099-00').value).toMatchObject({
      label: '2099-00',
      startYear: 2099,
      endYear: 2100,
    });

    const unsup = processDataset({
      company: 'Unsup Co',
      filings: [
        {
          id: 'X1',
          form: 'Audit report',
          filed: '2024-01-01',
          financial_year: '2023-24',
          auditor: 'Example Auditors LLP',
        },
      ],
    });
    expect(unsup.records[0]?.additionalFields['auditor']).toBe('Example Auditors LLP');
    expect(unsup.validation.issues.some((i) => i.code === 'UNSUPPORTED_FILING_TYPE')).toBe(true);

    const largeFilings = Array.from({ length: 10000 }, (_, i) => ({
      id: `L${String(i)}`,
      form: 'Accounts',
      filed: '2024-10-30',
      financial_year: '2023-24',
      unit: i % 3 === 0 ? 'lakhs' : i % 3 === 1 ? 'crores' : 'rupees',
      revenue: 12.34,
      profit: i % 5 === 0 ? -1.2 : 2.3,
    }));
    const largeResult = processDataset({ company: 'Scale Test Ltd', filings: largeFilings });
    expect(largeResult.summary.totalRecords).toBe(10000);
    expect(largeResult.summary.fullyUsableRecordCount).toBe(10000);
  });
});
