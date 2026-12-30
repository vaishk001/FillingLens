import type { NormalizedFilingRecord } from '../types/normalization';
import type { DeduplicationResult, ResolutionEvent } from '../types/processing';

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
}

/**
 * Produces a canonical semantic fingerprint from normalized values so that
 * records differing only in input date formatting (e.g., DD/MM/YYYY vs YYYY-MM-DD)
 * or equivalent monetary units (e.g., 412.9 lakhs vs 4.129 crores) match accurately.
 */
function buildSemanticFingerprint(record: NormalizedFilingRecord): string {
  return stableStringify({
    form: record.form,
    filed: record.filedDate?.iso ?? record.rawFiled,
    financialYear: record.financialYear?.label ?? record.rawFinancialYear,
    revenueInr: record.monetary.revenue?.valueInr ?? null,
    profitInr: record.monetary.profit?.valueInr ?? null,
    capitalInr: record.monetary.capitalInr?.valueInr ?? null,
    raisedInr: record.monetary.raisedInr?.valueInr ?? null,
    amountInr: record.monetary.amountInr?.valueInr ?? null,
    directors: record.details.directors,
    shareholders: record.details.shareholders,
    shares: record.details.shares,
    lender: record.details.lender,
    name: record.details.name,
    note: record.details.note,
    additionalFields: record.additionalFields,
  });
}

function selectCanonicalDuplicate(group: NormalizedFilingRecord[]): NormalizedFilingRecord {
  const isoNative = group.find(
    (record) => record.filedDate !== null && !record.filedDate.wasConverted
  );
  if (isoNative) {
    return isoNative;
  }
  return [...group].sort((a, b) => a.sourceIndex - b.sourceIndex)[0] as NormalizedFilingRecord;
}

/**
 * Reusable, company-agnostic deduplication over normalized filings.
 * - Semantically identical duplicates sharing a filing ID are collapsed to a single
 *   canonical record in `deduplicatedRecords`, while removed copies stay preserved.
 * - Conflicting duplicates sharing a filing ID are NEVER arbitrarily resolved;
 *   all conflicting copies are flagged and excluded from `deduplicatedRecords`.
 * - Records with `filingId === null` pass through unchanged.
 */
export function deduplicateFilings(records: NormalizedFilingRecord[]): DeduplicationResult {
  const idGroups = new Map<string, NormalizedFilingRecord[]>();

  for (const record of records) {
    if (record.filingId === null) continue;
    const existing = idGroups.get(record.filingId);
    if (existing) {
      existing.push(record);
    } else {
      idGroups.set(record.filingId, [record]);
    }
  }

  const excludedSourceIndexes = new Set<number>();
  const removedDuplicates: NormalizedFilingRecord[] = [];
  const conflictingDuplicates: NormalizedFilingRecord[] = [];
  const events: ResolutionEvent[] = [];

  for (const [filingId, group] of idGroups.entries()) {
    if (group.length <= 1) continue;

    const fingerprints = new Set(group.map((record) => buildSemanticFingerprint(record)));
    const sourceIndexes = group.map((record) => record.sourceIndex);
    const financialYear = group[0]?.financialYear?.label ?? null;

    if (fingerprints.size === 1) {
      const canonical = selectCanonicalDuplicate(group);
      const removed = group.filter((record) => record.sourceIndex !== canonical.sourceIndex);
      const removedIndexes = removed.map((record) => record.sourceIndex);

      for (const record of removed) {
        excludedSourceIndexes.add(record.sourceIndex);
        removedDuplicates.push(record);
      }

      const preferenceNote =
        canonical.filedDate !== null && !canonical.filedDate.wasConverted
          ? 'preferred native ISO date record'
          : 'preferred earliest source index';

      events.push({
        code: 'DUPLICATE_REMOVED',
        severity: 'info',
        financialYear,
        filingIds: [filingId],
        sourceIndexes,
        selectedSourceIndex: canonical.sourceIndex,
        supersededSourceIndexes: removedIndexes,
        message: `Removed ${String(removed.length)} semantically identical duplicate(s) for filing ID "${filingId}" (kept sourceIndex ${String(canonical.sourceIndex)}; ${preferenceNote}).`,
        deltas: null,
      });
    } else {
      for (const record of group) {
        excludedSourceIndexes.add(record.sourceIndex);
        conflictingDuplicates.push(record);
      }

      events.push({
        code: 'DUPLICATE_CONFLICT',
        severity: 'error',
        financialYear,
        filingIds: [filingId],
        sourceIndexes,
        selectedSourceIndex: null,
        supersededSourceIndexes: [],
        message: `Conflicting duplicate filing ID "${filingId}" found across sourceIndexes [${sourceIndexes.join(', ')}]. No record was arbitrarily selected; excluded from active results pending review.`,
        deltas: null,
      });
    }
  }

  const deduplicatedRecords = records.filter(
    (record) => !excludedSourceIndexes.has(record.sourceIndex)
  );

  return {
    deduplicatedRecords,
    removedDuplicates,
    conflictingDuplicates,
    events,
  };
}
