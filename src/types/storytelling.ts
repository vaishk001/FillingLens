export interface TimelineEvent {
  sourceIndex: number;
  filingId: string | null;
  form: string;
  filedDateIso: string | null;
  rawFiled: string | null;
  financialYear: string | null;
  isFinancialYearDerived: boolean;
  summary: string;
  hasWarning: boolean;
}

export interface StorySection {
  headline: string;
  summary: string;
  bullets: string[];
  filingIds: string[];
  hasUncertainty: boolean;
  warnings: string[];
}

export interface YearlyStoryChapter {
  financialYear: string;
  status: 'reported' | 'missing' | 'unresolved' | 'events_only';
  headline: string;
  summary: string;
  events: TimelineEvent[];
  filingIds: string[];
  hasUncertainty: boolean;
  warnings: string[];
}

export interface CompanyStory {
  overview60s: StorySection;
  chapters: YearlyStoryChapter[];
  timeline: TimelineEvent[];
}
