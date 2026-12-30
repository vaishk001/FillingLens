import { describe, expect, it } from 'vitest';
import sampleDataset from '../../public/data/filings.json';
import { processDataset } from '../processing';

describe('data quality intelligence engine', () => {
  it('detects all expected findings in the original dataset without altering suspicious figures', () => {
    const result = processDataset(structuredClone(sampleDataset));
    const dq = result.dataQuality;

    // Missing FY 2020-21 detected with concurrent director events noted
    expect(dq.missingFinancialYears).toEqual(['2020-21']);
    const missingFy = dq.findings.find((f) => f.code === 'MISSING_FINANCIAL_YEAR');
    expect(missingFy?.status).toBe('needs_verification');
    expect(missingFy?.filingIds).toEqual(expect.arrayContaining(['S1130', 'S1131']));

    // Resolved duplicate & revision findings classified as 'resolved'
    expect(
      dq.findings.some((f) => f.code === 'DUPLICATE_RESOLVED' && f.status === 'resolved')
    ).toBe(true);
    expect(dq.findings.some((f) => f.code === 'REVISION_RESOLVED' && f.status === 'resolved')).toBe(
      true
    );

    // Suspected 100x unit mismatch on S1239 flagged without rewriting values
    const unitMismatch = dq.findings.find((f) => f.code === 'SUSPECTED_UNIT_MISMATCH');
    expect(unitMismatch?.status).toBe('needs_verification');
    expect(unitMismatch?.financialYear).toBe('2023-24');
    expect(unitMismatch?.filingIds).toContain('S1239');
    expect(unitMismatch?.evidence['hypothesizedUnit']).toBe('crores');
    const s1239 = result.activeRecords.find((r) => r.filingId === 'S1239');
    expect(s1239?.monetary.revenue?.valueInr).toBe(891000);
    expect(s1239?.monetary.profit?.valueInr).toBe(77000);

    // Extreme revenue & profit changes flagged for 2023-24 and 2024-25 (NOT early scaling 2017-18)
    const extremeRev = dq.findings.filter((f) => f.code === 'EXTREME_REVENUE_CHANGE');
    expect(extremeRev.map((f) => f.financialYear)).toEqual(['2023-24', '2024-25']);

    // Loan chronology conflict detected (204 days before registration) without inferring loan status
    const loanConflict = dq.findings.find((f) => f.code === 'LOAN_CHRONOLOGY_CONFLICT');
    expect(loanConflict?.status).toBe('needs_verification');
    expect(loanConflict?.filingIds).toEqual(['S1102', 'S1190']);
    expect(loanConflict?.evidence['daysRepaidBeforeRegistered']).toBe(204);
    expect(loanConflict?.handlingDecision).toContain('Did NOT infer');

    // Informational findings: mixed units, normalized date, valid negative profits
    expect(
      dq.findings.some((f) => f.code === 'MIXED_MONETARY_UNITS' && f.status === 'informational')
    ).toBe(true);
    expect(
      dq.findings.some((f) => f.code === 'DATE_FORMAT_NORMALIZED' && f.status === 'informational')
    ).toBe(true);
    const negProfits = dq.findings.filter((f) => f.code === 'NEGATIVE_PROFIT_RECORDED');
    expect(negProfits.map((f) => f.financialYear)).toEqual(['2016-17', '2019-20']);
    expect(negProfits.every((f) => f.status === 'informational')).toBe(true);
  });

  it('respects configurable extreme-change thresholds on synthetic datasets', () => {
    const synthetic = {
      company: 'Threshold Test Ltd',
      filings: [
        {
          id: 'T1',
          form: 'Accounts',
          filed: '2023-10-01',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 100,
          profit: 10,
        },
        {
          id: 'T2',
          form: 'Accounts',
          filed: '2024-10-01',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 250, // +150%
          profit: 4, // -60%
        },
      ],
    };

    const defaultResult = processDataset(synthetic);
    expect(
      defaultResult.dataQuality.findings.filter((f) => f.code === 'EXTREME_REVENUE_CHANGE')
    ).toHaveLength(0);
    expect(
      defaultResult.dataQuality.findings.filter((f) => f.code === 'EXTREME_PROFIT_CHANGE')
    ).toHaveLength(0);

    const strictResult = processDataset(synthetic, {
      extremeRevenueJumpRatio: 1.0,
      extremeProfitDropRatio: -0.5,
    });
    expect(strictResult.dataQuality.findings.some((f) => f.code === 'EXTREME_REVENUE_CHANGE')).toBe(
      true
    );
    expect(strictResult.dataQuality.findings.some((f) => f.code === 'EXTREME_PROFIT_CHANGE')).toBe(
      true
    );
  });

  it('surfaces unresolved duplicate conflicts, revision conflicts, and invalid/incomplete records', () => {
    const synthetic = {
      company: 'Quality Edge Cases Corp',
      filings: [
        // Conflicting duplicate ID
        {
          id: 'Q1',
          form: 'Annual return',
          filed: '2023-11-01',
          financial_year: '2022-23',
          shareholders: 2,
        },
        {
          id: 'Q1',
          form: 'Annual return',
          filed: '2023-11-01',
          financial_year: '2022-23',
          shareholders: 5,
        },
        // Competing Accounts without "Revised" note
        {
          id: 'Q2',
          form: 'Accounts',
          filed: '2023-10-01',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 50,
          profit: 5,
        },
        {
          id: 'Q3',
          form: 'Accounts',
          filed: '2023-11-01',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 55,
          profit: 6,
        },
        // Invalid/incomplete record
        {
          id: 'Q4',
          form: 'Accounts',
          filed: '2024-02-30', // impossible calendar date
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 80,
          // profit missing
        },
      ],
    };

    const dq = processDataset(synthetic).dataQuality;
    expect(
      dq.findings.some(
        (f) => f.code === 'UNRESOLVED_DUPLICATE_CONFLICT' && f.status === 'needs_verification'
      )
    ).toBe(true);
    expect(
      dq.findings.some(
        (f) => f.code === 'UNRESOLVED_REVISION_CONFLICT' && f.status === 'needs_verification'
      )
    ).toBe(true);
    expect(
      dq.findings.some(
        (f) => f.code === 'INVALID_OR_INCOMPLETE_RECORD' && f.status === 'needs_verification'
      )
    ).toBe(true);
  });

  it('BUG-1 regression: does not raise false-positive chronology conflicts on valid sequential repeat loans', () => {
    const result = processDataset({
      company: 'Repeat Borrower Ltd',
      filings: [
        {
          id: 'L1',
          form: 'Loan registered',
          filed: '2020-01-01',
          financial_year: null,
          lender: 'Unity Bank',
          amount_inr: 1000000,
        },
        {
          id: 'L2',
          form: 'Loan repaid',
          filed: '2020-06-01',
          financial_year: null,
          lender: 'Unity Bank',
          amount_inr: 1000000,
        },
        {
          id: 'L3',
          form: 'Loan registered',
          filed: '2021-01-01',
          financial_year: null,
          lender: 'Unity Bank',
          amount_inr: 1000000,
        },
        {
          id: 'L4',
          form: 'Loan repaid',
          filed: '2021-06-01',
          financial_year: null,
          lender: 'Unity Bank',
          amount_inr: 1000000,
        },
      ],
    });

    expect(
      result.dataQuality.findings.filter((f) => f.code === 'LOAN_CHRONOLOGY_CONFLICT')
    ).toHaveLength(0);
  });
});
