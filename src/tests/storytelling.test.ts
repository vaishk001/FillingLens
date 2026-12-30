import { describe, expect, it } from 'vitest';
import sampleDataset from '../../public/data/filings.json';
import { processDataset, processDatasetJson } from '../processing';

describe('end-to-end storytelling & unified pipeline', () => {
  it('generates a grounded, deterministic story and chronological timeline for filings.json', () => {
    const result = processDataset(structuredClone(sampleDataset));
    const { story, timeline } = result;

    // 60-second overview grounded in actual dataset facts
    expect(story.overview60s.headline).toContain('Tarangini Packaging Private Limited');
    expect(story.overview60s.summary).toContain('8 resolved annual Accounts filing(s)');
    expect(story.overview60s.summary).toContain('₹11.25 Cr');
    expect(story.overview60s.hasUncertainty).toBe(true);

    // No invented external explanations
    const combinedText = [
      story.overview60s.summary,
      ...story.overview60s.bullets,
      ...story.chapters.map((c) => c.summary),
    ]
      .join(' ')
      .toLowerCase();
    expect(combinedText).not.toContain('covid');
    expect(combinedText).not.toContain('pandemic');
    expect(combinedText).not.toContain('inflation');

    // Chapters cover FY 2016-17 through FY 2024-25 in order
    expect(story.chapters.map((c) => c.financialYear)).toEqual([
      '2016-17',
      '2017-18',
      '2018-19',
      '2019-20',
      '2020-21',
      '2021-22',
      '2022-23',
      '2023-24',
      '2024-25',
    ]);

    const chapter = (fy: string) => story.chapters.find((c) => c.financialYear === fy);

    // Missing FY 2020-21 explicitly reported with director swap events
    expect(chapter('2020-21')?.status).toBe('missing');
    expect(chapter('2020-21')?.hasUncertainty).toBe(true);
    expect(chapter('2020-21')?.filingIds).toEqual(['S1130', 'S1131']);
    expect(chapter('2020-21')?.summary).toContain('unavailable rather than zero');

    // FY 2023-24 preserves as-reported ₹8.91 L and flags unit mismatch uncertainty
    expect(chapter('2023-24')?.hasUncertainty).toBe(true);
    expect(chapter('2023-24')?.summary).toContain('₹8.91 L');
    expect(chapter('2023-24')?.summary).toContain('S1239');

    // FY 2019-20 notes net loss & loan chronology conflict without inferring loan status
    expect(chapter('2019-20')?.summary).toContain('S1102');
    expect(chapter('2019-20')?.summary).toContain('S1190');
    expect(chapter('2019-20')?.summary).toContain('loan status not inferred');

    // Timeline is strictly sorted by normalized ISO date
    expect(timeline).toHaveLength(17);
    expect(timeline[0]?.filingId).toBe('S1001');
    expect(timeline[timeline.length - 1]?.filingId).toBe('S1266');

    // BUG-2 regression: valid director swap events must NOT be flagged with warning badges
    expect(timeline.find((e) => e.filingId === 'S1130')?.hasWarning).toBe(false);
    expect(timeline.find((e) => e.filingId === 'S1131')?.hasWarning).toBe(false);
    // Healthy 2022-23 chapter must NOT claim unit mismatch headline
    expect(chapter('2022-23')?.headline).not.toContain('unit mismatch');
    expect(chapter('2024-25')?.headline).not.toContain('unit mismatch');

    // Order invariance: reversing input filings yields identical timeline IDs & overview
    const reversed = processDataset({
      ...sampleDataset,
      filings: [...sampleDataset.filings].reverse(),
    });
    expect(reversed.timeline.map((e) => e.filingId)).toEqual(timeline.map((e) => e.filingId));
    expect(reversed.story.overview60s.summary).toBe(story.overview60s.summary);
    expect(reversed.story.chapters.map((c) => c.headline)).toEqual(
      story.chapters.map((c) => c.headline)
    );
  });

  it('produces accurate narratives for an independent synthetic company', () => {
    const result = processDataset({
      company: 'Vayu Robotics Pvt Ltd',
      filings: [
        {
          id: 'VR-1',
          form: 'Incorporation',
          filed: '2022-05-10',
          financial_year: null,
          directors: ['Isha Rao'],
          capital_inr: 200000,
        },
        {
          id: 'VR-2',
          form: 'Accounts',
          filed: '2023-10-12',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 50,
          profit: -8,
        },
        {
          id: 'VR-3',
          form: 'Accounts',
          filed: '2024-10-12',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 120,
          profit: 15,
        },
      ],
    });

    expect(result.story.overview60s.headline).toContain('Vayu Robotics Pvt Ltd');
    expect(result.story.chapters.map((c) => c.financialYear)).toEqual(['2022-23', '2023-24']);
    expect(result.story.chapters[0]?.summary).toContain('₹2.00 L');
    expect(result.story.chapters[1]?.headline).toContain('Returned to profitability');
    expect(result.story.overview60s.hasUncertainty).toBe(false);
  });

  it('handles malformed, empty, incomplete, conflicting, and large inputs safely', () => {
    const malformed = processDatasetJson('{not valid json');
    expect(malformed.validation.status).toBe('invalid');
    expect(malformed.story.chapters).toEqual([]);

    const empty = processDataset({ company: 'Empty Co', filings: [] });
    expect(empty.validation.status).toBe('empty');
    expect(empty.timeline).toEqual([]);
    expect(empty.story.chapters).toEqual([]);

    const conflicting = processDataset({
      company: 'Conflict Co',
      filings: [
        {
          id: 'C1',
          form: 'Accounts',
          filed: '2024-10-01',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 10,
          profit: 1,
        },
        {
          id: 'C1',
          form: 'Accounts',
          filed: '2024-10-01',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 20,
          profit: 2,
        },
      ],
    });
    expect(conflicting.story.overview60s.hasUncertainty).toBe(true);
    expect(conflicting.timeline).toHaveLength(0);

    const largeFilings = Array.from({ length: 1000 }, (_, i) => ({
      id: `LG-${String(i)}`,
      form: 'Annual return',
      filed: '2024-11-01',
      financial_year: '2023-24',
      shareholders: 3,
    }));
    const large = processDataset({ company: 'Large Scale Co', filings: largeFilings });
    expect(large.timeline).toHaveLength(1000);
    expect(large.story.chapters).toHaveLength(1);
  });
});
