import type { NormalizedFilingRecord } from '../types/normalization';
import type {
  ResolutionEvent,
  RevisionDeltas,
  RevisionHistoryEntry,
  RevisionResolutionResult,
} from '../types/processing';

const EXPLICIT_REVISION_PATTERN = /\brevised\b/i;
const NEGATED_REVISION_PATTERN = /\b(?:not|never|no|non[-\s]?)\s*revised\b/i;

function isExplicitlyRevised(record: NormalizedFilingRecord): boolean {
  const note = record.details.note;
  if (note === null) return false;
  if (NEGATED_REVISION_PATTERN.test(note)) return false;
  return EXPLICIT_REVISION_PATTERN.test(note);
}

function collectFilingIds(records: NormalizedFilingRecord[]): string[] {
  const ids = new Set<string>();
  for (const record of records) {
    if (record.filingId !== null) ids.add(record.filingId);
  }
  return [...ids];
}

function computeDeltas(
  active: NormalizedFilingRecord,
  previous: NormalizedFilingRecord | undefined
): RevisionDeltas {
  const activeRev = active.monetary.revenue?.valueInr ?? null;
  const prevRev = previous?.monetary.revenue?.valueInr ?? null;
  const activeProfit = active.monetary.profit?.valueInr ?? null;
  const prevProfit = previous?.monetary.profit?.valueInr ?? null;

  return {
    revenueInr: activeRev !== null && prevRev !== null ? activeRev - prevRev : null,
    profitInr: activeProfit !== null && prevProfit !== null ? activeProfit - prevProfit : null,
  };
}

/**
 * Reusable, company-agnostic revision resolver for normalized `Accounts` filings.
 * - Resolves multiple `Accounts` filings for the same FY ONLY when there is a
 *   unique explicitly revised filing with a strictly newer normalized filing date.
 * - Preserves superseded accounts and full revision history with revenue/profit deltas.
 * - Flags competing accounts without clear revision evidence or tied/missing dates
 *   and excludes them from `activeRecords` instead of picking arbitrarily.
 */
export function resolveRevisions(records: NormalizedFilingRecord[]): RevisionResolutionResult {
  const accountsByFy = new Map<string, NormalizedFilingRecord[]>();

  for (const record of records) {
    if (record.form !== 'Accounts' || record.financialYear === null) {
      continue;
    }
    const fyLabel = record.financialYear.label;
    const existing = accountsByFy.get(fyLabel);
    if (existing) {
      existing.push(record);
    } else {
      accountsByFy.set(fyLabel, [record]);
    }
  }

  const excludedSourceIndexes = new Set<number>();
  const supersededAccounts: NormalizedFilingRecord[] = [];
  const ambiguousAccounts: NormalizedFilingRecord[] = [];
  const revisionHistory: RevisionHistoryEntry[] = [];
  const events: ResolutionEvent[] = [];

  for (const [financialYear, group] of accountsByFy.entries()) {
    if (group.length <= 1) continue;

    const filingIds = collectFilingIds(group);
    const sourceIndexes = group.map((record) => record.sourceIndex);
    const allHaveDates = group.every((record) => record.filedDate !== null);

    if (!allHaveDates) {
      for (const record of group) {
        excludedSourceIndexes.add(record.sourceIndex);
        ambiguousAccounts.push(record);
      }

      const explanation = `Multiple Accounts filings (${filingIds.join(', ')}) exist for FY ${financialYear}, but one or more lack a valid normalized filing date. No record was arbitrarily selected.`;
      revisionHistory.push({
        financialYear,
        status: 'ambiguous',
        activeSourceIndex: null,
        activeFilingId: null,
        supersededRecords: [],
        competingRecords: group,
        deltas: null,
        explanation,
      });
      events.push({
        code: 'COMPETING_ACCOUNTS_CONFLICT',
        severity: 'error',
        financialYear,
        filingIds,
        sourceIndexes,
        selectedSourceIndex: null,
        supersededSourceIndexes: [],
        message: explanation,
        deltas: null,
      });
      continue;
    }

    const sortedByDate = [...group].sort((a, b) => {
      const dateCmp = (a.filedDate?.iso ?? '').localeCompare(b.filedDate?.iso ?? '');
      return dateCmp !== 0 ? dateCmp : a.sourceIndex - b.sourceIndex;
    });

    const latest = sortedByDate[sortedByDate.length - 1] as NormalizedFilingRecord;
    const earlier = sortedByDate.slice(0, -1);
    const latestIso = latest.filedDate?.iso ?? '';
    const strictlyLatest = earlier.every((record) => (record.filedDate?.iso ?? '') < latestIso);

    if (strictlyLatest && isExplicitlyRevised(latest)) {
      const immediatelyPreceding = earlier[earlier.length - 1];
      const deltas = computeDeltas(latest, immediatelyPreceding);
      const supersededIndexes = earlier.map((record) => record.sourceIndex);

      for (const record of earlier) {
        excludedSourceIndexes.add(record.sourceIndex);
        supersededAccounts.push(record);
      }

      const explanation = `Selected explicitly revised Accounts filing "${latest.filingId ?? 'unknown'}" (filed ${latestIso}) over ${earlier.map((r) => `"${r.filingId ?? 'unknown'}" (filed ${r.filedDate?.iso ?? 'unknown'})`).join(', ')} for FY ${financialYear}.`;

      revisionHistory.push({
        financialYear,
        status: 'resolved',
        activeSourceIndex: latest.sourceIndex,
        activeFilingId: latest.filingId,
        supersededRecords: earlier,
        competingRecords: [],
        deltas,
        explanation,
      });
      events.push({
        code: 'REVISED_ACCOUNT_SELECTED',
        severity: 'info',
        financialYear,
        filingIds,
        sourceIndexes,
        selectedSourceIndex: latest.sourceIndex,
        supersededSourceIndexes: supersededIndexes,
        message: explanation,
        deltas,
      });
    } else {
      for (const record of group) {
        excludedSourceIndexes.add(record.sourceIndex);
        ambiguousAccounts.push(record);
      }

      const reason = !strictlyLatest
        ? 'multiple filings share the latest filing date'
        : 'the latest filing is not explicitly marked as revised';
      const explanation = `Competing Accounts filings (${filingIds.join(', ')}) exist for FY ${financialYear}, and ${reason}. No record was arbitrarily selected; excluded from active results pending review.`;

      revisionHistory.push({
        financialYear,
        status: 'ambiguous',
        activeSourceIndex: null,
        activeFilingId: null,
        supersededRecords: [],
        competingRecords: group,
        deltas: null,
        explanation,
      });
      events.push({
        code: 'COMPETING_ACCOUNTS_CONFLICT',
        severity: 'error',
        financialYear,
        filingIds,
        sourceIndexes,
        selectedSourceIndex: null,
        supersededSourceIndexes: [],
        message: explanation,
        deltas: null,
      });
    }
  }

  const activeRecords = records.filter((record) => !excludedSourceIndexes.has(record.sourceIndex));

  return {
    activeRecords,
    supersededAccounts,
    ambiguousAccounts,
    revisionHistory,
    events,
  };
}
