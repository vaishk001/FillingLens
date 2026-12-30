import { describe, expect, it } from 'vitest';
import sampleDataset from '../../public/data/filings.json';
import { processDataset } from '../processing';

describe('financial analytics engine', () => {
  it('computes expected KPIs, margins, gaps, coverage, and source links for filings.json', () => {
    const { analytics } = processDataset(structuredClone(sampleDataset));

    expect(analytics.coverage).toEqual({
      firstFinancialYear: '2016-17',
      lastFinancialYear: '2024-25',
      expectedYears: 9,
      reportedYears: 8,
      missingYears: 1,
      unresolvedYears: 0,
      completenessPct: 88.89,
    });

    expect(analytics.profitability).toEqual({
      profitableYears: 6,
      lossYears: 2,
      breakevenYears: 0,
      totalReportedYears: 8,
    });

    expect(analytics.latest?.financialYear).toBe('2024-25');
    expect(analytics.latest?.revenueInr).toBe(112460000);
    expect(analytics.latest?.profitInr).toBe(10230000);
    expect(analytics.latest?.profitMarginPct).toBe(9.1);
    expect(analytics.latest?.source?.filingId).toBe('S1266');

    const fy = (label: string) => analytics.timeline.find((p) => p.financialYear === label);

    expect(fy('2016-17')?.profitMarginPct).toBe(-16.85);
    expect(fy('2016-17')?.yoyRevenueGrowthPct).toBeNull();
    expect(fy('2017-18')?.yoyRevenueGrowthPct).toBe(423.91);
    expect(fy('2018-19')?.yoyRevenueGrowthPct).toBe(122.72);
    expect(fy('2019-20')?.yoyRevenueGrowthPct).toBe(-7.64);
    expect(fy('2019-20')?.yoyProfitTrend).toBe('turnaround_to_loss');

    // Missing FY 2020-21 preserved as null gap; 2021-22 must NOT bridge YoY across gap
    expect(fy('2020-21')?.status).toBe('missing');
    expect(fy('2020-21')?.isMissing).toBe(true);
    expect(fy('2020-21')?.revenueInr).toBeNull();
    expect(fy('2021-22')?.yoyRevenueGrowthPct).toBeNull();
    expect(fy('2021-22')?.source?.filingId).toBe('S1171');
    expect(fy('2021-22')?.source?.wasRevised).toBe(true);

    // 2022-23 YoY vs revised 2021-22
    expect(fy('2022-23')?.yoyRevenueGrowthPct).toBe(54.52);

    // Flagged S1239 preserves as-reported values and attaches deduplicated anomaly warnings
    expect(fy('2023-24')?.revenueInr).toBe(891000);
    expect(fy('2023-24')?.profitMarginPct).toBe(8.64);
    expect(fy('2023-24')?.hasAnomalyWarning).toBe(true);
    expect(fy('2023-24')?.warningCodes).toContain('SUSPECTED_UNIT_MISMATCH');
    expect(fy('2023-24')?.warningCodes.filter((c) => c === 'EXTREME_REVENUE_CHANGE')).toHaveLength(
      1
    );

    // BUG-1 & BUG-3 regressions: no warning bleed-through to neighbor years or Accounts from loan events
    expect(fy('2018-19')?.hasAnomalyWarning).toBe(false);
    expect(fy('2018-19')?.warningCodes).toEqual([]);
    expect(fy('2019-20')?.warningCodes).not.toContain('LOAN_CHRONOLOGY_CONFLICT');
    expect(fy('2022-23')?.hasAnomalyWarning).toBe(false);
    expect(fy('2022-23')?.warningCodes).toEqual([]);
    expect(fy('2024-25')?.warningCodes).not.toContain('SUSPECTED_UNIT_MISMATCH');

    expect(analytics.trends.peakRevenueYear).toBe('2024-25');
    expect(analytics.trends.lowestProfitYear).toBe('2019-20');
  });

  it('handles zero denominators, negative-to-positive turnarounds, and unresolved FY gaps safely', () => {
    const { analytics } = processDataset({
      company: 'Zero & Gap Co',
      filings: [
        {
          id: 'Z1',
          form: 'Accounts',
          filed: '2021-10-01',
          financial_year: '2020-21',
          unit: 'lakhs',
          revenue: 0,
          profit: -5,
        },
        {
          id: 'Z2',
          form: 'Accounts',
          filed: '2022-10-01',
          financial_year: '2021-22',
          unit: 'lakhs',
          revenue: 20,
          profit: 4,
        },
        // Unresolved competing filings for FY 2022-23
        {
          id: 'Z3',
          form: 'Accounts',
          filed: '2023-10-01',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 30,
          profit: 5,
        },
        {
          id: 'Z4',
          form: 'Accounts',
          filed: '2023-11-01',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 35,
          profit: 6,
        },
        {
          id: 'Z5',
          form: 'Accounts',
          filed: '2024-10-01',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 50,
          profit: 0,
        },
      ],
    });

    const fy = (label: string) => analytics.timeline.find((p) => p.financialYear === label);

    expect(fy('2020-21')?.profitMarginPct).toBeNull(); // zero revenue denominator
    expect(fy('2021-22')?.yoyRevenueGrowthPct).toBeNull(); // previous revenue was zero
    expect(fy('2021-22')?.yoyProfitTrend).toBe('turnaround_to_profit');
    expect(fy('2022-23')?.status).toBe('unresolved');
    expect(fy('2022-23')?.isUnresolved).toBe(true);
    expect(fy('2023-24')?.yoyRevenueGrowthPct).toBeNull(); // blocked by unresolved FY 2022-23
    expect(fy('2023-24')?.profitMarginPct).toBe(0);
    expect(analytics.profitability.breakevenYears).toBe(1);
    expect(analytics.coverage.unresolvedYears).toBe(1);
  });

  it('returns an empty safe report when no resolved Accounts exist', () => {
    const { analytics } = processDataset({ company: 'No Accounts Co', filings: [] });
    expect(analytics.timeline).toEqual([]);
    expect(analytics.latest).toBeNull();
    expect(analytics.coverage.completenessPct).toBeNull();
  });
});
