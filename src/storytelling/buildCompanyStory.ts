import type { FinancialAnalyticsReport, YearlyFinancialPoint } from '../types/analytics';
import type { DataQualityReport } from '../types/intelligence';
import type { NormalizedFilingRecord } from '../types/normalization';
import type { CompanyStory, TimelineEvent, YearlyStoryChapter } from '../types/storytelling';
import { formatInrCompact, formatSignedPct } from '../utils';

export interface StoryInput {
  company: string | null;
  activeRecords: NormalizedFilingRecord[];
  analytics: FinancialAnalyticsReport;
  dataQuality: DataQualityReport;
}

function getEffectiveFy(record: NormalizedFilingRecord): {
  label: string | null;
  derived: boolean;
} {
  if (record.financialYear !== null) {
    return { label: record.financialYear.label, derived: false };
  }
  if (record.derivedFinancialYear !== null) {
    return { label: record.derivedFinancialYear.label, derived: true };
  }
  return { label: null, derived: false };
}

function parseFyStartYear(label: string): number {
  const match = /^(\d{4})-/.exec(label);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

function collectUniqueIds(ids: Array<string | null>): string[] {
  const unique: string[] = [];
  for (const id of ids) {
    if (id !== null && !unique.includes(id)) {
      unique.push(id);
    }
  }
  return unique.sort((a, b) => a.localeCompare(b));
}

function describeRecord(record: NormalizedFilingRecord, hasLoanConflict: boolean): string {
  const idRef = record.filingId !== null ? ` [${record.filingId}]` : '';
  switch (record.form) {
    case 'Incorporation': {
      const directors = record.details.directors?.join(', ') ?? 'unspecified directors';
      const capital =
        record.monetary.capitalInr !== null
          ? formatInrCompact(record.monetary.capitalInr.valueInr)
          : 'unspecified capital';
      return `Incorporated with initial capital of ${capital} and founding director(s): ${directors}${idRef}.`;
    }
    case 'Accounts': {
      const rev =
        record.monetary.revenue !== null
          ? formatInrCompact(record.monetary.revenue.valueInr)
          : 'unavailable revenue';
      const profit =
        record.monetary.profit !== null
          ? formatInrCompact(record.monetary.profit.valueInr)
          : 'unavailable profit';
      const revisedNote = record.details.note !== null ? ` (${record.details.note})` : '';
      return `Reported revenue of ${rev} and profit of ${profit}${revisedNote}${idRef}.`;
    }
    case 'Annual return': {
      const shareholders =
        record.details.shareholders !== null ? String(record.details.shareholders) : 'unspecified';
      return `Annual return reported ${shareholders} shareholder(s)${idRef}.`;
    }
    case 'Share allotment': {
      const shares =
        record.details.shares !== null
          ? record.details.shares.toLocaleString('en-IN')
          : 'unspecified';
      const raised =
        record.monetary.raisedInr !== null
          ? formatInrCompact(record.monetary.raisedInr.valueInr)
          : 'unspecified amount';
      return `Allotted ${shares} shares, raising ${raised}${idRef}.`;
    }
    case 'Loan registered': {
      const lender = record.details.lender ?? 'unspecified lender';
      const amount =
        record.monetary.amountInr !== null
          ? formatInrCompact(record.monetary.amountInr.valueInr)
          : 'unspecified amount';
      const caveat = hasLoanConflict
        ? ' (date conflicts with a repayment filing; loan status not inferred)'
        : '';
      return `Registered loan of ${amount} from ${lender}${caveat}${idRef}.`;
    }
    case 'Loan repaid': {
      const lender = record.details.lender ?? 'unspecified lender';
      const amount =
        record.monetary.amountInr !== null
          ? formatInrCompact(record.monetary.amountInr.valueInr)
          : 'unspecified amount';
      const caveat = hasLoanConflict
        ? ' (date precedes matching loan registration; loan status not inferred)'
        : '';
      return `Recorded loan repayment of ${amount} to ${lender}${caveat}${idRef}.`;
    }
    case 'Director left':
      return `Director ${record.details.name ?? 'unspecified'} resigned/left${idRef}.`;
    case 'Director joined':
      return `Director ${record.details.name ?? 'unspecified'} joined${idRef}.`;
    default:
      return `${record.form ?? 'Filing'} recorded${idRef}.`;
  }
}

function buildTimeline(
  activeRecords: NormalizedFilingRecord[],
  dataQuality: DataQualityReport
): TimelineEvent[] {
  const warningFilingIds = new Set<string>();
  const loanConflictIds = new Set<string>();

  for (const finding of dataQuality.findings) {
    if (finding.status === 'needs_verification' && finding.code !== 'MISSING_FINANCIAL_YEAR') {
      for (const id of finding.filingIds) {
        // Scope account-comparison warnings only to the finding's own financial year,
        // avoiding neighbor bleed-through onto adjacent healthy filings.
        warningFilingIds.add(id);
        if (finding.code === 'LOAN_CHRONOLOGY_CONFLICT') {
          loanConflictIds.add(id);
        }
      }
    }
  }

  const events: TimelineEvent[] = activeRecords.map((record) => {
    const fy = getEffectiveFy(record);
    const hasLoanConflict = record.filingId !== null && loanConflictIds.has(record.filingId);
    const hasDirectWarning = dataQuality.findings.some((finding) => {
      if (finding.status !== 'needs_verification') return false;
      if (finding.code === 'MISSING_FINANCIAL_YEAR') return false;
      if (record.filingId === null || !finding.filingIds.includes(record.filingId)) return false;
      if (finding.code === 'LOAN_CHRONOLOGY_CONFLICT') return true;
      if (finding.code === 'SUSPECTED_UNIT_MISMATCH') {
        return finding.financialYear === fy.label;
      }
      return finding.financialYear === null || finding.financialYear === fy.label;
    });

    return {
      sourceIndex: record.sourceIndex,
      filingId: record.filingId,
      form: record.form ?? 'Unknown',
      filedDateIso: record.filedDate?.iso ?? null,
      rawFiled: record.rawFiled,
      financialYear: fy.label,
      isFinancialYearDerived: fy.derived,
      summary: describeRecord(record, hasLoanConflict),
      hasWarning: hasDirectWarning && warningFilingIds.has(record.filingId ?? ''),
    };
  });

  // Deterministic chronological ordering regardless of input array order
  return events.sort((a, b) => {
    if (a.filedDateIso !== null && b.filedDateIso !== null) {
      const dateCmp = a.filedDateIso.localeCompare(b.filedDateIso);
      if (dateCmp !== 0) return dateCmp;
    } else if (a.filedDateIso !== null) {
      return -1;
    } else if (b.filedDateIso !== null) {
      return 1;
    }
    const idCmp = (a.filingId ?? '').localeCompare(b.filingId ?? '');
    if (idCmp !== 0) return idCmp;
    return a.sourceIndex - b.sourceIndex;
  });
}

function buildChapterHeadline(
  fyLabel: string,
  point: YearlyFinancialPoint | undefined,
  events: TimelineEvent[]
): string {
  if (!point) {
    return `FY ${fyLabel}: Corporate filings recorded`;
  }
  if (point.status === 'missing') {
    return events.length > 0
      ? `FY ${fyLabel}: Accounts missing; corporate activity recorded`
      : `FY ${fyLabel}: Accounts filing missing`;
  }
  if (point.status === 'unresolved') {
    return `FY ${fyLabel}: Competing Accounts filings require verification`;
  }
  if (point.warningCodes.includes('SUSPECTED_UNIT_MISMATCH')) {
    return `FY ${fyLabel}: Potential unit mismatch flagged for verification`;
  }
  if (point.yoyProfitTrend === 'turnaround_to_loss') {
    return `FY ${fyLabel}: Swung to a net loss`;
  }
  if (point.yoyProfitTrend === 'turnaround_to_profit') {
    return `FY ${fyLabel}: Returned to profitability`;
  }
  if (point.profitInr !== null && point.profitInr < 0) {
    return `FY ${fyLabel}: Net loss reported`;
  }
  if (point.yoyRevenueGrowthPct !== null && point.yoyRevenueGrowthPct > 0) {
    return `FY ${fyLabel}: Revenue grew ${formatSignedPct(point.yoyRevenueGrowthPct)}`;
  }
  if (point.yoyRevenueGrowthPct !== null && point.yoyRevenueGrowthPct < 0) {
    return `FY ${fyLabel}: Revenue declined ${formatSignedPct(point.yoyRevenueGrowthPct)}`;
  }
  return `FY ${fyLabel}: Financial accounts reported`;
}

function buildChapterSummary(
  fyLabel: string,
  point: YearlyFinancialPoint | undefined,
  events: TimelineEvent[],
  warnings: string[]
): string {
  const sentences: string[] = [];

  if (point) {
    if (point.status === 'missing') {
      sentences.push(
        `No resolved Accounts filing is available for FY ${fyLabel}, so revenue and profit are treated as unavailable rather than zero.`
      );
    } else if (point.status === 'unresolved') {
      sentences.push(
        `Multiple competing Accounts filings exist for FY ${fyLabel} without clear revision evidence, so figures are withheld pending verification.`
      );
    } else {
      const revText =
        point.revenueInr !== null ? formatInrCompact(point.revenueInr) : 'unavailable';
      const profitText =
        point.profitInr !== null ? formatInrCompact(point.profitInr) : 'unavailable';
      const marginText =
        point.profitMarginPct !== null ? ` (${point.profitMarginPct.toFixed(2)}% net margin)` : '';
      const revisedText = point.source?.wasRevised ? ' based on the revised Accounts filing' : '';
      const idRef = point.source?.filingId ? ` [${point.source.filingId}]` : '';

      sentences.push(
        `As reported${revisedText}, revenue was ${revText} and net profit was ${profitText}${marginText}${idRef}.`
      );

      if (point.yoyRevenueGrowthPct !== null) {
        const direction =
          point.yoyRevenueGrowthPct > 0
            ? 'up'
            : point.yoyRevenueGrowthPct < 0
              ? 'down'
              : 'unchanged';
        sentences.push(
          `Compared with the prior year, revenue was ${direction} (${formatSignedPct(point.yoyRevenueGrowthPct)}).`
        );
      }
    }
  }

  const nonAccountEvents = events.filter((e) => e.form !== 'Accounts');
  for (const event of nonAccountEvents) {
    sentences.push(event.summary);
  }

  for (const warning of warnings) {
    sentences.push(`Note: ${warning}`);
  }

  return sentences.join(' ');
}

/**
 * Deterministic, rule-based corporate story generator.
 * - Zero external AI APIs, zero invented explanations, zero company-specific hardcoding.
 * - Every factual claim is anchored to source filing IDs and resolved analytics.
 */
export function buildCompanyStory(input: StoryInput): CompanyStory {
  const companyName = input.company ?? 'This company';
  const timeline = buildTimeline(input.activeRecords, input.dataQuality);

  const eventsByFy = new Map<string, TimelineEvent[]>();
  for (const event of timeline) {
    if (event.financialYear === null) continue;
    const list = eventsByFy.get(event.financialYear);
    if (list) list.push(event);
    else eventsByFy.set(event.financialYear, [event]);
  }

  const pointsByFy = new Map<string, YearlyFinancialPoint>();
  for (const point of input.analytics.timeline) {
    pointsByFy.set(point.financialYear, point);
  }

  const allFyLabels = [...new Set([...pointsByFy.keys(), ...eventsByFy.keys()])].sort(
    (a, b) => parseFyStartYear(a) - parseFyStartYear(b)
  );

  const chapters: YearlyStoryChapter[] = allFyLabels.map((fyLabel) => {
    const point = pointsByFy.get(fyLabel);
    const events = eventsByFy.get(fyLabel) ?? [];
    const fyFindings = input.dataQuality.findings.filter(
      (f) => f.status === 'needs_verification' && f.financialYear === fyLabel
    );
    const warningMessages = fyFindings.map((f) => f.explanation);
    const filingIds = collectUniqueIds([
      ...events.map((e) => e.filingId),
      point?.source?.filingId ?? null,
      ...fyFindings.flatMap((f) => f.filingIds),
    ]);

    return {
      financialYear: fyLabel,
      status: point?.status ?? 'events_only',
      headline: buildChapterHeadline(fyLabel, point, events),
      summary: buildChapterSummary(fyLabel, point, events, warningMessages),
      events,
      filingIds,
      hasUncertainty:
        fyFindings.length > 0 || point?.status === 'missing' || point?.status === 'unresolved',
      warnings: warningMessages,
    };
  });

  // Build concise 60-second overview
  const { coverage, profitability, latest } = input.analytics;
  const overviewBullets: string[] = [];
  const overviewWarnings: string[] = [];

  if (latest !== null && latest.revenueInr !== null && latest.profitInr !== null) {
    const margin =
      latest.profitMarginPct !== null
        ? `${latest.profitMarginPct.toFixed(2)}% margin`
        : 'margin unavailable';
    overviewBullets.push(
      `Latest reported accounts (FY ${latest.financialYear}): ${formatInrCompact(latest.revenueInr)} revenue and ${formatInrCompact(latest.profitInr)} profit (${margin}).`
    );
  } else {
    overviewBullets.push(
      'No resolved Accounts filings are available yet to report latest revenue or profit.'
    );
  }

  if (coverage.expectedYears > 0) {
    overviewBullets.push(
      `Financial coverage: ${String(coverage.reportedYears)} of ${String(coverage.expectedYears)} years reported between FY ${coverage.firstFinancialYear ?? ''} and FY ${coverage.lastFinancialYear ?? ''} (${String(profitability.profitableYears)} profitable, ${String(profitability.lossYears)} loss).`
    );
  }

  const fundingEvents = timeline.filter((e) => e.form === 'Share allotment');
  if (fundingEvents.length > 0) {
    overviewBullets.push(
      `Equity funding: ${String(fundingEvents.length)} share allotment filing(s) recorded.`
    );
  }

  const directorEvents = timeline.filter(
    (e) => e.form === 'Director joined' || e.form === 'Director left'
  );
  if (directorEvents.length > 0) {
    overviewBullets.push(
      `Leadership updates: ${String(directorEvents.length)} director change filing(s) recorded.`
    );
  }

  const needsVerification = input.dataQuality.findings.filter(
    (f) => f.status === 'needs_verification'
  );
  for (const finding of needsVerification) {
    overviewWarnings.push(finding.title);
  }

  const overviewParts: string[] = [];
  if (coverage.firstFinancialYear !== null && coverage.lastFinancialYear !== null) {
    overviewParts.push(
      `${companyName} has ${String(coverage.reportedYears)} resolved annual Accounts filing(s) spanning FY ${coverage.firstFinancialYear} to FY ${coverage.lastFinancialYear}.`
    );
  } else {
    overviewParts.push(
      `${companyName} has ${String(input.activeRecords.length)} active filing(s) available for review.`
    );
  }

  if (latest !== null && latest.revenueInr !== null && latest.profitInr !== null) {
    overviewParts.push(
      `In FY ${latest.financialYear}, as-reported revenue was ${formatInrCompact(latest.revenueInr)} with profit of ${formatInrCompact(latest.profitInr)}.`
    );
  }

  if (needsVerification.length > 0) {
    overviewParts.push(
      `${String(needsVerification.length)} data-quality item(s) require manual verification and were kept unchanged without silent correction.`
    );
  }

  const overviewFilingIds = collectUniqueIds(timeline.map((e) => e.filingId));

  return {
    overview60s: {
      headline: `${companyName} — 60-Second Filing Summary`,
      summary: overviewParts.join(' '),
      bullets: overviewBullets,
      filingIds: overviewFilingIds,
      hasUncertainty: needsVerification.length > 0,
      warnings: overviewWarnings,
    },
    chapters,
    timeline,
  };
}
