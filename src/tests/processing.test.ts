import { describe, expect, it } from 'vitest';
import sampleDataset from '../../public/data/filings.json';
import { processDataset } from '../processing';

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.freeze(value);
    for (const nested of Object.values(value as Record<string, unknown>)) {
      deepFreeze(nested);
    }
  }
  return value;
}

describe('deduplication and revision resolution', () => {
  it('resolves S1081 duplicate and S1166/S1171 revision in the original dataset while keeping all 19 source records', () => {
    const frozen = deepFreeze(structuredClone(sampleDataset) as unknown);
    const result = processDataset(frozen);

    // Source traceability: all 19 normalized source records preserved intact
    expect(result.records).toHaveLength(19);
    expect(result.summary.totalRecords).toBe(19);
    expect(result.summary.activeRecordCount).toBe(17);
    expect(result.summary.removedDuplicateCount).toBe(1);
    expect(result.summary.conflictingDuplicateCount).toBe(0);
    expect(result.summary.supersededAccountCount).toBe(1);
    expect(result.summary.ambiguousAccountCount).toBe(0);
    expect(result.summary.resolutionEventCount).toBe(2);

    // S1081 deduplication: native ISO record (index 7) kept, DD/MM/YYYY copy (index 6) removed
    expect(result.removedDuplicates[0]?.sourceIndex).toBe(6);
    expect(result.removedDuplicates[0]?.filingId).toBe('S1081');
    expect(result.activeRecords.some((r) => r.sourceIndex === 7 && r.filingId === 'S1081')).toBe(
      true
    );
    expect(result.activeRecords.some((r) => r.sourceIndex === 6)).toBe(false);

    const dedupeEvent = result.resolutions.find((e) => e.code === 'DUPLICATE_REMOVED');
    expect(dedupeEvent).toBeDefined();
    expect(dedupeEvent?.selectedSourceIndex).toBe(7);
    expect(dedupeEvent?.supersededSourceIndexes).toEqual([6]);

    // S1166 vs S1171 revision resolution for FY 2021-22
    expect(result.supersededAccounts[0]?.filingId).toBe('S1166');
    expect(result.activeRecords.some((r) => r.filingId === 'S1171')).toBe(true);
    expect(result.activeRecords.some((r) => r.filingId === 'S1166')).toBe(false);

    expect(result.revisionHistory).toHaveLength(1);
    expect(result.revisionHistory[0]?.status).toBe('resolved');
    expect(result.revisionHistory[0]?.financialYear).toBe('2021-22');
    expect(result.revisionHistory[0]?.activeFilingId).toBe('S1171');
    expect(result.revisionHistory[0]?.deltas).toEqual({
      revenueInr: 1000000,
      profitInr: -170000,
    });

    // Suspicious S1239 remains untouched as-reported
    const s1239 = result.activeRecords.find((r) => r.filingId === 'S1239');
    expect(s1239?.monetary.revenue?.valueInr).toBe(891000);
    expect(s1239?.monetary.profit?.valueInr).toBe(77000);
  });

  it('collapses semantically identical duplicates expressed in equivalent monetary units', () => {
    const result = processDataset({
      company: 'Equivalence Holdings Ltd',
      filings: [
        {
          id: 'EQ-1',
          form: 'Accounts',
          filed: '15/10/2024',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 412.9,
          profit: 29.8,
        },
        {
          id: 'EQ-1',
          form: 'Accounts',
          filed: '2024-10-15',
          financial_year: '2023-2024',
          unit: 'crores',
          revenue: 4.129,
          profit: 0.298,
        },
      ],
    });

    expect(result.summary.removedDuplicateCount).toBe(1);
    expect(result.summary.conflictingDuplicateCount).toBe(0);
    expect(result.summary.activeRecordCount).toBe(1);
    expect(result.activeRecords[0]?.sourceIndex).toBe(1);
    expect(result.resolutions[0]?.code).toBe('DUPLICATE_REMOVED');
  });

  it('flags conflicting duplicate IDs without arbitrarily selecting a record', () => {
    const result = processDataset({
      company: 'Conflict Test Corp',
      filings: [
        {
          id: 'CF-10',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 100,
          profit: 10,
        },
        {
          id: 'CF-10',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 100,
          profit: 15, // conflicting figure
        },
        {
          id: 'CF-11',
          form: 'Annual return',
          filed: '2024-11-10',
          financial_year: '2023-24',
          shareholders: 3,
        },
      ],
    });

    expect(result.summary.conflictingDuplicateCount).toBe(2);
    expect(result.summary.activeRecordCount).toBe(1);
    expect(result.activeRecords[0]?.filingId).toBe('CF-11');

    const conflictEvent = result.resolutions.find((e) => e.code === 'DUPLICATE_CONFLICT');
    expect(conflictEvent?.severity).toBe('error');
    expect(conflictEvent?.selectedSourceIndex).toBeNull();
    expect(conflictEvent?.sourceIndexes).toEqual([0, 1]);
  });

  it('flags competing Accounts without clear revision evidence or with tied/missing dates', () => {
    const result = processDataset({
      company: 'Ambiguous Accounts Co',
      filings: [
        // No explicit "Revised" note
        {
          id: 'AA-1',
          form: 'Accounts',
          filed: '2023-10-01',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 50,
          profit: 5,
        },
        {
          id: 'AA-2',
          form: 'Accounts',
          filed: '2023-11-01',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 52,
          profit: 6,
        },
        // Tied filing date despite "Revised" note
        {
          id: 'AA-3',
          form: 'Accounts',
          filed: '2024-10-01',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 70,
          profit: 7,
        },
        {
          id: 'AA-4',
          form: 'Accounts',
          filed: '2024-10-01',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 72,
          profit: 8,
          note: 'Revised',
        },
      ],
    });

    expect(result.summary.ambiguousAccountCount).toBe(4);
    expect(result.summary.activeRecordCount).toBe(0);
    expect(result.revisionHistory).toHaveLength(2);
    expect(result.revisionHistory.every((h) => h.status === 'ambiguous')).toBe(true);
    expect(result.resolutions.filter((e) => e.code === 'COMPETING_ACCOUNTS_CONFLICT')).toHaveLength(
      2
    );
  });

  it('flags competing Accounts when a filing lacks a valid normalized date', () => {
    const result = processDataset({
      company: 'Missing Date Compete Co',
      filings: [
        {
          id: 'MD-1',
          form: 'Accounts',
          filed: '2023-02-29', // impossible calendar date -> filedDate: null
          financial_year: '2021-22',
          unit: 'lakhs',
          revenue: 20,
          profit: 2,
        },
        {
          id: 'MD-2',
          form: 'Accounts',
          filed: '2023-03-10',
          financial_year: '2021-22',
          unit: 'lakhs',
          revenue: 21,
          profit: 2.5,
          note: 'Revised',
        },
      ],
    });

    expect(result.summary.ambiguousAccountCount).toBe(2);
    expect(result.summary.activeRecordCount).toBe(0);
    expect(result.resolutions[0]?.code).toBe('COMPETING_ACCOUNTS_CONFLICT');
  });

  it('BUG-2 regression: does not treat negated notes like "Not revised" as explicit revisions', () => {
    const result = processDataset({
      company: 'Negated Note Co',
      filings: [
        {
          id: 'NN-1',
          form: 'Accounts',
          filed: '2024-10-01',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 50,
          profit: 5,
        },
        {
          id: 'NN-2',
          form: 'Accounts',
          filed: '2024-11-01',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 55,
          profit: 6,
          note: 'Not revised',
        },
      ],
    });

    expect(result.revisionHistory[0]?.status).toBe('ambiguous');
    expect(result.revisionHistory[0]?.activeFilingId).toBeNull();
    expect(result.resolutions[0]?.code).toBe('COMPETING_ACCOUNTS_CONFLICT');
  });
});
