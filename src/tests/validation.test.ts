import { describe, expect, it } from 'vitest';
import sampleDataset from '../../public/data/filings.json';
import { validateFilingsDataset, validateFilingsJson } from '../validation';

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.freeze(value);
    for (const nested of Object.values(value as Record<string, unknown>)) {
      deepFreeze(nested);
    }
  }
  return value;
}

describe('validateFilingsDataset & validateFilingsJson', () => {
  it('validates the original demonstration dataset cleanly without mutating it', () => {
    const parsed = deepFreeze(structuredClone(sampleDataset) as unknown);

    const result = validateFilingsDataset(parsed);

    expect(result.status).toBe('valid');
    expect(result.rootValid).toBe(true);
    expect(result.summary.totalFilings).toBe(19);
    expect(result.summary.validCount).toBe(19);
    expect(result.summary.partialCount).toBe(0);
    expect(result.summary.invalidCount).toBe(0);
    expect(result.summary.errorCount).toBe(0);
    expect(result.summary.isUsable).toBe(true);
    expect(result.validFilings).toHaveLength(19);
    expect(result.note).toBe('This company and every figure are made up.');

    // Source indexes and raw date formatting must remain untouched
    expect(result.entries[6]?.sourceIndex).toBe(6);
    expect(result.entries[6]?.parsed?.filed).toBe('29/10/2019');
    expect(result.entries[7]?.sourceIndex).toBe(7);
    expect(result.entries[7]?.parsed?.filed).toBe('2019-10-29');

    // Negative profits remain valid and untouched
    expect(result.entries[1]?.parsed?.form).toBe('Accounts');
    if (result.entries[1]?.parsed?.form === 'Accounts') {
      expect(result.entries[1].parsed.profit).toBe(-310000);
    }
  });

  it('supports any compatible company across all eight filing types without hardcoding', () => {
    const genericDataset = {
      company: 'Horizon BioMaterials Ltd',
      filings: [
        {
          id: 'X-01',
          form: 'Incorporation',
          filed: '2021-04-02',
          financial_year: null,
          directors: ['Ananya Sen'],
          capital_inr: 500000,
        },
        {
          id: 'X-02',
          form: 'Accounts',
          filed: '2022-09-15',
          financial_year: '2021-22',
          unit: 'crores',
          revenue: 12.5,
          profit: -1.2,
          note: 'Audited',
        },
        {
          id: 'X-03',
          form: 'Annual return',
          filed: '2022-10-10',
          financial_year: '2021-22',
          shareholders: 4,
        },
        {
          id: 'X-04',
          form: 'Share allotment',
          filed: '2022-11-05',
          financial_year: null,
          shares: 1000,
          raised_inr: 2500000,
        },
        {
          id: 'X-05',
          form: 'Loan registered',
          filed: '2023-01-12',
          financial_year: null,
          lender: 'Apex Bank',
          amount_inr: 4000000,
        },
        {
          id: 'X-06',
          form: 'Loan repaid',
          filed: '2024-02-01',
          financial_year: null,
          lender: 'Apex Bank',
          amount_inr: 4000000,
        },
        {
          id: 'X-07',
          form: 'Director left',
          filed: '2024-03-01',
          financial_year: null,
          name: 'Ananya Sen',
        },
        {
          id: 'X-08',
          form: 'Director joined',
          filed: '2024-03-01',
          financial_year: null,
          name: 'Rohan Mehta',
        },
      ],
    };

    const result = validateFilingsJson(JSON.stringify(genericDataset));
    expect(result.status).toBe('valid');
    expect(result.company).toBe('Horizon BioMaterials Ltd');
    expect(result.summary.validCount).toBe(8);
    expect(result.summary.errorCount).toBe(0);
  });

  it('handles malformed JSON strings with structured error issues', () => {
    const empty = validateFilingsJson('');
    expect(empty.status).toBe('invalid');
    expect(empty.issues[0]?.code).toBe('MALFORMED_JSON');
    expect(empty.summary.isUsable).toBe(false);

    const broken = validateFilingsJson('{ "company": "Test", ');
    expect(broken.status).toBe('invalid');
    expect(broken.rootValid).toBe(false);
    expect(broken.issues[0]?.code).toBe('MALFORMED_JSON');
    expect(broken.issues[0]?.severity).toBe('error');
  });

  it('rejects invalid root structures safely', () => {
    for (const invalidRoot of [null, 'hello', 42, []]) {
      const result = validateFilingsDataset(invalidRoot);
      expect(result.status).toBe('invalid');
      expect(result.rootValid).toBe(false);
      expect(result.issues[0]?.code).toBe('INVALID_ROOT_STRUCTURE');
    }

    const missingCompany = validateFilingsDataset({ filings: [] });
    expect(missingCompany.rootValid).toBe(false);
    expect(
      missingCompany.issues.some(
        (i) => i.code === 'MISSING_REQUIRED_FIELD' && i.field === 'company'
      )
    ).toBe(true);

    const nonArrayFilings = validateFilingsDataset({ company: 'Demo Co', filings: 'not-an-array' });
    expect(nonArrayFilings.rootValid).toBe(false);
    expect(
      nonArrayFilings.issues.some((i) => i.code === 'INVALID_ROOT_FIELD' && i.field === 'filings')
    ).toBe(true);
  });

  it('flags empty datasets with EMPTY_DATASET warning while keeping root valid', () => {
    const result = validateFilingsDataset({ company: 'Empty Co', filings: [] });
    expect(result.status).toBe('empty');
    expect(result.rootValid).toBe(true);
    expect(result.summary.totalFilings).toBe(0);
    expect(result.summary.warningCount).toBe(1);
    expect(result.issues[0]?.code).toBe('EMPTY_DATASET');
    expect(result.issues[0]?.severity).toBe('warning');
    expect(result.summary.isUsable).toBe(false);
  });

  it('uses partial validation so invalid records do not reject valid ones', () => {
    const dataset = {
      company: 'Mixed Quality Co',
      filings: [
        {
          id: 'M1',
          form: 'Annual return',
          filed: '2023-11-01',
          financial_year: '2022-23',
          shareholders: 3,
        },
        {
          id: 'M2',
          form: 'Accounts',
          filed: '2023-10-01',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: '125.5', // string instead of number — must NOT coerce!
          // profit intentionally missing — must NOT default to 0!
        },
        'not-an-object',
        {
          id: 'M4',
          form: 'Trademark registration',
          filed: '2023-08-15',
          financial_year: null,
          brand: 'ExampleMark',
        },
      ],
    };

    const result = validateFilingsDataset(dataset);

    expect(result.status).toBe('partial');
    expect(result.rootValid).toBe(true);
    expect(result.summary.isUsable).toBe(true);
    expect(result.summary.validCount).toBe(1);
    expect(result.summary.partialCount).toBe(2);
    expect(result.summary.invalidCount).toBe(1);

    // Valid record preserved with sourceIndex 0
    expect(result.validFilings[0]?.sourceIndex).toBe(0);
    expect(result.validFilings[0]?.filing.id).toBe('M1');

    // Partial Accounts record: preserves valid fields, does NOT coerce revenue or default profit to 0
    const m2 = result.entries[1];
    expect(m2?.sourceIndex).toBe(1);
    expect(m2?.status).toBe('partial');
    expect(m2?.filingId).toBe('M2');
    expect(m2?.validFields['revenue']).toBeUndefined();
    expect(m2?.validFields['profit']).toBeUndefined();
    expect(m2?.validFields['unit']).toBe('lakhs');
    expect(m2?.issues.some((i) => i.code === 'INVALID_FIELD_TYPE' && i.field === 'revenue')).toBe(
      true
    );
    expect(
      m2?.issues.some((i) => i.code === 'MISSING_REQUIRED_FIELD' && i.field === 'profit')
    ).toBe(true);

    // Non-object entry at index 2
    expect(result.entries[2]?.status).toBe('invalid');
    expect(result.entries[2]?.sourceIndex).toBe(2);
    expect(result.entries[2]?.issues[0]?.code).toBe('INVALID_FILING_RECORD');

    // Unsupported form at index 3 preserves original and extra field
    const m4 = result.entries[3];
    expect(m4?.sourceIndex).toBe(3);
    expect(m4?.additionalFields['brand']).toBe('ExampleMark');
    expect(m4?.issues.some((i) => i.code === 'UNSUPPORTED_FILING_TYPE')).toBe(true);
  });

  it('preserves additional unknown fields on root and filing records with info issues', () => {
    const dataset = {
      company: 'Extra Fields Corp',
      cin: 'U12345MH2020PTC000001',
      filings: [
        {
          id: 'E1',
          form: 'Director joined',
          filed: '2024-01-10',
          financial_year: null,
          name: 'Priya Nair',
          din: '09999999',
        },
      ],
    };

    const result = validateFilingsDataset(dataset);

    expect(result.status).toBe('valid');
    expect(result.additionalRootFields['cin']).toBe('U12345MH2020PTC000001');
    expect(result.entries[0]?.additionalFields['din']).toBe('09999999');
    expect(
      result.issues.some((i) => i.code === 'ADDITIONAL_ROOT_FIELD' && i.severity === 'info')
    ).toBe(true);
    expect(
      result.issues.some((i) => i.code === 'ADDITIONAL_FILING_FIELD' && i.severity === 'info')
    ).toBe(true);
  });

  it('rejects null financial_year on Accounts and Annual return and invalid numeric bounds', () => {
    const dataset = {
      company: 'Bounds Check Co',
      filings: [
        {
          id: 'B1',
          form: 'Accounts',
          filed: '2024-10-01',
          financial_year: null,
          unit: 'lakhs',
          revenue: -10,
          profit: Number.POSITIVE_INFINITY,
        },
        {
          id: 'B2',
          form: 'Annual return',
          filed: '2024-10-02',
          financial_year: '2023-24',
          shareholders: 2.5,
        },
        {
          id: 'B3',
          form: 'Share allotment',
          filed: '2024-10-03',
          financial_year: null,
          shares: 0,
          raised_inr: -1,
        },
      ],
    };

    const result = validateFilingsDataset(dataset);

    expect(result.status).toBe('invalid');
    expect(result.summary.validCount).toBe(0);
    expect(result.summary.partialCount).toBe(3);
    expect(
      result.entries[0]?.issues.some(
        (i) => i.field === 'financial_year' && i.code === 'INVALID_FIELD_TYPE'
      )
    ).toBe(true);
    expect(
      result.entries[0]?.issues.some(
        (i) => i.field === 'revenue' && i.code === 'INVALID_FIELD_VALUE'
      )
    ).toBe(true);
    expect(
      result.entries[0]?.issues.some(
        (i) => i.field === 'profit' && i.code === 'INVALID_FIELD_VALUE'
      )
    ).toBe(true);
    expect(
      result.entries[1]?.issues.some(
        (i) => i.field === 'shareholders' && i.code === 'INVALID_FIELD_VALUE'
      )
    ).toBe(true);
    expect(
      result.entries[2]?.issues.some(
        (i) => i.field === 'shares' && i.code === 'INVALID_FIELD_VALUE'
      )
    ).toBe(true);
    expect(
      result.entries[2]?.issues.some(
        (i) => i.field === 'raised_inr' && i.code === 'INVALID_FIELD_VALUE'
      )
    ).toBe(true);
  });
});
