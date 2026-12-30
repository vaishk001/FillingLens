import { describe, expect, it } from 'vitest';
import { processDataset, processDatasetJson } from '../processing';
import { EXAMPLE_FILINGS_TEMPLATE, getExampleTemplateJson } from '../utils';

describe('reusability and resilience across independent fictional companies', () => {
  it('validates and processes the built-in downloadable JSON template cleanly', () => {
    const result = processDatasetJson(getExampleTemplateJson());
    expect(result.company).toBe(EXAMPLE_FILINGS_TEMPLATE.company);
    expect(result.validation.status).toBe('valid');
    expect(result.summary.totalRecords).toBe(9);
    expect(result.summary.fullyUsableRecordCount).toBe(9);
    expect(result.analytics.coverage.missingYears).toBe(1); // 2022-23 gap between 2021-22 and 2023-24
    expect(result.dataQuality.findings.some((f) => f.code === 'LOAN_CHRONOLOGY_CONFLICT')).toBe(
      false
    );
  });

  it('handles an event-only startup company without fabricating zero financials', () => {
    const result = processDataset({
      company: 'Aether Marine Drones Pvt Ltd',
      filings: [
        {
          id: 'AM-1',
          form: 'Incorporation',
          filed: '2025-02-14',
          financial_year: null,
          directors: ['Sana Ali', 'Vikram Roy'],
          capital_inr: 500000,
        },
        {
          id: 'AM-2',
          form: 'Share allotment',
          filed: '2025-05-01',
          financial_year: null,
          shares: 2500,
          raised_inr: 7500000,
        },
        {
          id: 'AM-3',
          form: 'Director joined',
          filed: '2025-06-15',
          financial_year: null,
          name: 'Tara Nair',
        },
      ],
    });

    expect(result.validation.status).toBe('valid');
    expect(result.analytics.latest).toBeNull();
    expect(result.analytics.coverage.completenessPct).toBeNull();
    expect(result.story.overview60s.headline).toContain('Aether Marine Drones Pvt Ltd');
    expect(result.story.overview60s.bullets[0]).toContain('No resolved Accounts');
    expect(result.timeline).toHaveLength(3);
  });

  it('keeps a partially valid dataset usable while surfacing invalid and unsupported records', () => {
    const result = processDataset({
      company: 'Delta AgroTech India',
      filings: [
        {
          id: 'DA-1',
          form: 'Accounts',
          filed: '2023-10-15',
          financial_year: '2022-23',
          unit: 'crores',
          revenue: 4.5,
          profit: 0.45,
        },
        {
          id: 'DA-2',
          form: 'Accounts',
          filed: '2024-10-15',
          financial_year: '2023-24',
          unit: 'millions', // invalid unit
          revenue: 60,
          profit: 6,
        },
        {
          id: 'DA-3',
          form: 'Board resolution', // unsupported filing type
          filed: '2024-11-01',
          financial_year: null,
          topic: 'Expand warehouse',
        },
        {
          id: 'DA-4',
          form: 'Annual return',
          filed: '2023-02-29', // impossible calendar date
          financial_year: '2022-23',
          shareholders: 4,
        },
      ],
    });

    expect(result.validation.status).toBe('partial');
    expect(result.validation.summary.isUsable).toBe(true);
    expect(result.analytics.latest?.financialYear).toBe('2022-23');
    expect(result.analytics.latest?.revenueInr).toBe(45000000);
    expect(result.summary.totalRecords).toBe(4);
    expect(result.summary.fullyUsableRecordCount).toBe(1);
    expect(
      result.dataQuality.findings.filter((f) => f.code === 'INVALID_OR_INCOMPLETE_RECORD')
    ).toHaveLength(3);
  });

  it('handles a mature multi-year company with distinct IDs, FYs, units, and clean loan lifecycle', () => {
    const result = processDataset({
      company: 'Indus Precision Foundries Ltd',
      filings: [
        {
          id: 'IPF-10',
          form: 'Accounts',
          filed: '2019-09-20',
          financial_year: '2018-2019',
          unit: 'crores',
          revenue: 18.2,
          profit: 1.9,
        },
        {
          id: 'IPF-11',
          form: 'Accounts',
          filed: '2020-09-20',
          financial_year: '2019-20',
          unit: 'crores',
          revenue: 16.0,
          profit: -0.8,
        },
        {
          id: 'IPF-12',
          form: 'Accounts',
          filed: '2021-09-20',
          financial_year: '2020-21',
          unit: 'crores',
          revenue: 22.4,
          profit: 2.5,
        },
        {
          id: 'IPF-13',
          form: 'Loan registered',
          filed: '2020-02-01',
          financial_year: null,
          lender: 'National Credit',
          amount_inr: 50000000,
        },
        {
          id: 'IPF-14',
          form: 'Loan repaid',
          filed: '2021-03-15',
          financial_year: null,
          lender: 'National Credit',
          amount_inr: 50000000,
        },
      ],
    });

    expect(result.analytics.coverage.completenessPct).toBe(100);
    expect(result.analytics.profitability).toEqual({
      profitableYears: 2,
      lossYears: 1,
      breakevenYears: 0,
      totalReportedYears: 3,
    });
    expect(result.analytics.latest?.revenueInr).toBe(224000000);
    // Genuine -142% swing from +1.9 Cr to -0.8 Cr triggers EXTREME_PROFIT_CHANGE (no false loan/unit issues)
    expect(
      result.dataQuality.findings.filter((f) => f.code === 'LOAN_CHRONOLOGY_CONFLICT')
    ).toHaveLength(0);
    expect(
      result.dataQuality.findings.filter((f) => f.code === 'SUSPECTED_UNIT_MISMATCH')
    ).toHaveLength(0);
    expect(result.dataQuality.missingFinancialYears).toEqual([]);
    expect(result.story.overview60s.headline).toContain('Indus Precision Foundries Ltd');
    expect(result.story.overview60s.summary).not.toContain('Tarangini');
  });
});
