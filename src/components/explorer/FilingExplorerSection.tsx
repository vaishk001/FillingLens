import { useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import type { NormalizedFilingRecord, ProcessedDatasetResult } from '../../types/normalization';
import { formatInrCompact } from '../../utils';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { SectionHeading } from '../ui/SectionHeading';

export interface FilingExplorerSectionProps {
  dataset: ProcessedDatasetResult;
}

type RecordExplorerStatus =
  | 'active'
  | 'removed_duplicate'
  | 'superseded_revision'
  | 'conflicting_duplicate'
  | 'ambiguous_competing'
  | 'invalid_or_partial';

const STATUS_OPTIONS: ReadonlyArray<{ value: 'all' | RecordExplorerStatus; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'removed_duplicate', label: 'Removed duplicate' },
  { value: 'superseded_revision', label: 'Superseded revision' },
  { value: 'conflicting_duplicate', label: 'Conflicting duplicate' },
  { value: 'ambiguous_competing', label: 'Ambiguous competing' },
  { value: 'invalid_or_partial', label: 'Invalid / partial' },
];

const PAGE_SIZES = [10, 25, 50] as const;

function getStatusBadgeMeta(status: RecordExplorerStatus): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case 'active':
      return { label: 'Active', variant: 'reported' };
    case 'removed_duplicate':
      return { label: 'Duplicate removed', variant: 'resolved' };
    case 'superseded_revision':
      return { label: 'Superseded', variant: 'revised' };
    case 'conflicting_duplicate':
      return { label: 'Duplicate conflict', variant: 'suspicious' };
    case 'ambiguous_competing':
      return { label: 'Ambiguous', variant: 'suspicious' };
    case 'invalid_or_partial':
      return { label: 'Invalid / partial', variant: 'suspicious' };
  }
}

function getEffectiveFyLabel(record: NormalizedFilingRecord): string {
  return record.financialYear?.label ?? record.derivedFinancialYear?.label ?? 'none';
}

function buildSearchText(record: NormalizedFilingRecord): string {
  const parts = [
    record.filingId ?? '',
    record.form ?? '',
    record.rawFiled ?? '',
    record.filedDate?.iso ?? '',
    record.financialYear?.label ?? '',
    record.derivedFinancialYear?.label ?? '',
    record.details.lender ?? '',
    record.details.name ?? '',
    record.details.note ?? '',
    ...(record.details.directors ?? []),
    JSON.stringify(record.original),
  ];
  return parts.join(' ').toLowerCase();
}

export function FilingExplorerSection({ dataset }: FilingExplorerSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [formFilter, setFormFilter] = useState<string>('all');
  const [fyFilter, setFyFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | RecordExplorerStatus>('all');
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [expandedIndexes, setExpandedIndexes] = useState<Set<number>>(() => new Set());

  const statusBySourceIndex = useMemo(() => {
    const map = new Map<number, RecordExplorerStatus>();
    for (const r of dataset.records) {
      map.set(
        r.sourceIndex,
        r.validationStatus !== 'valid' || r.normalizationStatus === 'failed'
          ? 'invalid_or_partial'
          : 'active'
      );
    }
    for (const r of dataset.removedDuplicates) {
      map.set(r.sourceIndex, 'removed_duplicate');
    }
    for (const r of dataset.supersededAccounts) {
      map.set(r.sourceIndex, 'superseded_revision');
    }
    for (const r of dataset.conflictingDuplicates) {
      map.set(r.sourceIndex, 'conflicting_duplicate');
    }
    for (const r of dataset.ambiguousAccounts) {
      map.set(r.sourceIndex, 'ambiguous_competing');
    }
    return map;
  }, [dataset]);

  const formOptions = useMemo(() => {
    const forms = new Set<string>();
    for (const r of dataset.records) {
      if (r.form) forms.add(r.form);
    }
    return [...forms].sort((a, b) => a.localeCompare(b));
  }, [dataset.records]);

  const fyOptions = useMemo(() => {
    const fys = new Set<string>();
    for (const r of dataset.records) {
      fys.add(getEffectiveFyLabel(r));
    }
    return [...fys].sort((a, b) => {
      if (a === 'none') return 1;
      if (b === 'none') return -1;
      return a.localeCompare(b);
    });
  }, [dataset.records]);

  const searchIndex = useMemo(() => {
    const map = new Map<number, string>();
    for (const record of dataset.records) {
      map.set(record.sourceIndex, buildSearchText(record));
    }
    return map;
  }, [dataset.records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.records.filter((record) => {
      const recordStatus = statusBySourceIndex.get(record.sourceIndex) ?? 'active';
      if (formFilter !== 'all' && record.form !== formFilter) return false;
      if (fyFilter !== 'all' && getEffectiveFyLabel(record) !== fyFilter) return false;
      if (statusFilter !== 'all' && recordStatus !== statusFilter) return false;
      if (q.length === 0) return true;
      return (searchIndex.get(record.sourceIndex) ?? '').includes(q);
    });
  }, [
    dataset.records,
    formFilter,
    fyFilter,
    statusFilter,
    searchQuery,
    statusBySourceIndex,
    searchIndex,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startOffset = (safePage - 1) * pageSize;
  const pageRecords = filteredRecords.slice(startOffset, startOffset + pageSize);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    formFilter !== 'all' ||
    fyFilter !== 'all' ||
    statusFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setFormFilter('all');
    setFyFilter('all');
    setStatusFilter('all');
    setCurrentPage(1);
  };

  const toggleExpand = (sourceIndex: number) => {
    setExpandedIndexes((prev) => {
      const next = new Set(prev);
      if (next.has(sourceIndex)) next.delete(sourceIndex);
      else next.add(sourceIndex);
      return next;
    });
  };

  return (
    <section
      id="explorer"
      aria-labelledby="explorer-heading"
      className="scroll-mt-16 space-y-5 border-t border-border-subtle pt-10"
    >
      <SectionHeading
        id="explorer-heading"
        eyebrow="Full Record Traceability"
        title="Filing Explorer"
        description="Search and filter every source record—including removed duplicates, superseded revisions, and flagged filings. Expand any row to compare normalized vs. original values."
      />

      {/* Integrated Toolbar (No outer floating card) */}
      <div className="space-y-3">
        <div className="grid gap-2.5 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search ID, form, lender, director, FY, or note…"
              aria-label="Search filings"
              className="w-full rounded-lg border border-border-subtle bg-surface-canvas py-2 pr-3 pl-9 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={formFilter}
            onChange={(event) => {
              setFormFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter by filing category"
            className="rounded-lg border border-border-subtle bg-white px-3 py-2 text-xs font-medium text-ink-primary sm:text-sm md:col-span-2"
          >
            <option value="all">All categories</option>
            {formOptions.map((form) => (
              <option key={form} value={form}>
                {form}
              </option>
            ))}
          </select>

          <select
            value={fyFilter}
            onChange={(event) => {
              setFyFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter by financial year"
            className="rounded-lg border border-border-subtle bg-white px-3 py-2 text-xs font-medium text-ink-primary sm:text-sm md:col-span-2"
          >
            <option value="all">All years</option>
            {fyOptions.map((fy) => (
              <option key={fy} value={fy}>
                {fy === 'none' ? 'No FY' : `FY ${fy}`}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value as 'all' | RecordExplorerStatus);
              setCurrentPage(1);
            }}
            aria-label="Filter by record status"
            className="rounded-lg border border-border-subtle bg-white px-3 py-2 text-xs font-medium text-ink-primary sm:text-sm md:col-span-3"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
          <span>
            Showing{' '}
            <strong className="font-semibold text-ink-primary">
              {filteredRecords.length === 0 ? 0 : startOffset + 1}–
              {Math.min(startOffset + pageSize, filteredRecords.length)}
            </strong>{' '}
            of <strong className="font-semibold text-ink-primary">{filteredRecords.length}</strong>{' '}
            matching record(s) ({dataset.records.length} total source records)
          </span>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex cursor-pointer items-center gap-1 font-medium text-brand-700 hover:text-brand-900"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear filters
            </button>
          ) : null}
        </div>
      </div>

      {/* Flush Expandable Records Ledger */}
      <div className="overflow-hidden border-y border-border-subtle">
        {pageRecords.length === 0 ? (
          <p className="p-8 text-center text-sm text-ink-secondary">
            No filings match your current search and filter criteria.
          </p>
        ) : (
          <div className="divide-y divide-border-subtle">
            {pageRecords.map((record) => {
              const status = statusBySourceIndex.get(record.sourceIndex) ?? 'active';
              const statusMeta = getStatusBadgeMeta(status);
              const isExpanded = expandedIndexes.has(record.sourceIndex);
              const fyLabel = record.financialYear?.label ?? record.derivedFinancialYear?.label;
              const isFyDerived =
                record.financialYear === null && record.derivedFinancialYear !== null;

              const relatedRevisions = dataset.revisionHistory.filter(
                (entry) =>
                  entry.activeSourceIndex === record.sourceIndex ||
                  entry.supersededRecords.some((r) => r.sourceIndex === record.sourceIndex) ||
                  entry.competingRecords.some((r) => r.sourceIndex === record.sourceIndex)
              );

              const relatedResolutions = dataset.resolutions.filter((event) =>
                event.sourceIndexes.includes(record.sourceIndex)
              );

              return (
                <div key={`${String(record.sourceIndex)}-${record.filingId ?? 'noid'}`}>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => {
                      toggleExpand(record.sourceIndex);
                    }}
                    className={`flex w-full cursor-pointer flex-col gap-2 px-4 py-3.5 text-left transition-colors sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                      isExpanded ? 'bg-brand-50/40' : 'bg-white hover:bg-surface-subtle/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-ink-muted transition-transform ${
                          isExpanded ? 'rotate-180 text-brand-700' : ''
                        }`}
                        aria-hidden="true"
                      />
                      <span className="font-mono text-xs font-semibold text-brand-800">
                        {record.filingId ?? `#${String(record.sourceIndex)}`}
                      </span>
                      <span className="text-sm font-medium text-ink-primary">
                        {record.form ?? 'Unknown Form'}
                      </span>
                      <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      {fyLabel ? (
                        <Badge variant="info">
                          FY {fyLabel}
                          {isFyDerived ? ' (derived)' : ''}
                        </Badge>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pl-6 text-xs text-ink-secondary sm:pl-0">
                      <span className="tabular-nums">
                        Filed: {record.filedDate?.iso ?? record.rawFiled ?? '—'}
                      </span>
                      <span className="font-mono text-[11px] text-ink-muted">
                        idx {record.sourceIndex}
                      </span>
                    </div>
                  </button>

                  {isExpanded ? (
                    <div className="space-y-4 border-t border-border-subtle bg-surface-subtle/40 px-4 py-4 sm:px-6">
                      {/* Normalized vs Original Comparison */}
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-lg border border-border-subtle bg-white p-3.5 text-xs">
                          <p className="text-[11px] font-semibold tracking-wider text-brand-700 uppercase">
                            Normalized Values
                          </p>
                          <dl className="mt-2 space-y-1.5">
                            <div className="flex justify-between gap-2">
                              <dt className="text-ink-secondary">Filed Date (ISO)</dt>
                              <dd className="tabular-nums font-medium text-ink-primary">
                                {record.filedDate?.iso ?? 'Unavailable'}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                              <dt className="text-ink-secondary">Financial Year</dt>
                              <dd className="tabular-nums font-medium text-ink-primary">
                                {record.financialYear?.label ??
                                  (record.derivedFinancialYear
                                    ? `${record.derivedFinancialYear.label} (derived)`
                                    : 'Unavailable')}
                              </dd>
                            </div>
                            {record.monetary.revenue ? (
                              <div className="flex justify-between gap-2">
                                <dt className="text-ink-secondary">Revenue (INR)</dt>
                                <dd className="tabular-nums font-medium text-ink-primary">
                                  {formatInrCompact(record.monetary.revenue.valueInr)}
                                </dd>
                              </div>
                            ) : null}
                            {record.monetary.profit ? (
                              <div className="flex justify-between gap-2">
                                <dt className="text-ink-secondary">Profit (INR)</dt>
                                <dd className="tabular-nums font-medium text-ink-primary">
                                  {formatInrCompact(record.monetary.profit.valueInr)}
                                </dd>
                              </div>
                            ) : null}
                            {record.monetary.capitalInr ? (
                              <div className="flex justify-between gap-2">
                                <dt className="text-ink-secondary">Capital (INR)</dt>
                                <dd className="tabular-nums font-medium text-ink-primary">
                                  {formatInrCompact(record.monetary.capitalInr.valueInr)}
                                </dd>
                              </div>
                            ) : null}
                            {record.monetary.raisedInr ? (
                              <div className="flex justify-between gap-2">
                                <dt className="text-ink-secondary">Raised (INR)</dt>
                                <dd className="tabular-nums font-medium text-ink-primary">
                                  {formatInrCompact(record.monetary.raisedInr.valueInr)}
                                </dd>
                              </div>
                            ) : null}
                            {record.monetary.amountInr ? (
                              <div className="flex justify-between gap-2">
                                <dt className="text-ink-secondary">Loan Amount (INR)</dt>
                                <dd className="tabular-nums font-medium text-ink-primary">
                                  {formatInrCompact(record.monetary.amountInr.valueInr)}
                                </dd>
                              </div>
                            ) : null}
                          </dl>
                        </div>

                        <div className="rounded-lg border border-border-subtle bg-white p-3.5 text-xs">
                          <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                            Original Source JSON
                          </p>
                          <pre className="mt-2 max-h-48 overflow-auto font-mono text-[11px] leading-5 text-ink-primary">
                            {JSON.stringify(record.original, null, 2)}
                          </pre>
                        </div>
                      </div>

                      {/* Duplicate / Revision History Links */}
                      {relatedResolutions.length > 0 || relatedRevisions.length > 0 ? (
                        <div className="rounded-lg border border-brand-200 bg-brand-50/50 p-3.5 text-xs">
                          <p className="font-semibold text-brand-950">
                            Duplicate &amp; Revision History
                          </p>
                          <ul className="mt-1.5 space-y-1 text-ink-secondary">
                            {relatedResolutions.map((event) => (
                              <li key={`${event.code}-${event.sourceIndexes.join(',')}`}>
                                <strong className="font-mono text-[11px] text-brand-800">
                                  {event.code}:
                                </strong>{' '}
                                {event.message}
                              </li>
                            ))}
                            {relatedRevisions.map((rev) =>
                              rev.deltas ? (
                                <li key={`delta-${rev.financialYear}`}>
                                  Revision delta vs superseded filing:{' '}
                                  <span className="tabular-nums font-medium text-ink-primary">
                                    Revenue{' '}
                                    {rev.deltas.revenueInr !== null
                                      ? formatInrCompact(rev.deltas.revenueInr)
                                      : '—'}
                                    , Profit{' '}
                                    {rev.deltas.profitInr !== null
                                      ? formatInrCompact(rev.deltas.profitInr)
                                      : '—'}
                                  </span>
                                </li>
                              ) : null
                            )}
                          </ul>
                        </div>
                      ) : null}

                      {/* Normalization Issues if any */}
                      {record.issues.length > 0 ? (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                          <p className="font-semibold text-amber-900">Normalization Issues</p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-5">
                            {record.issues.map((issue) => (
                              <li key={`${issue.code}-${issue.field}`}>{issue.message}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Controls */}
        <div className="flex flex-col gap-3 border-t border-border-subtle bg-white px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-2 text-ink-secondary">
            <span>Rows per page:</span>
            <select
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setCurrentPage(1);
              }}
              aria-label="Rows per page"
              className="rounded border border-border-subtle bg-white px-2 py-1 font-medium text-ink-primary"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="tabular-nums text-ink-secondary">
              Page <strong className="font-semibold text-ink-primary">{safePage}</strong> of{' '}
              <strong className="font-semibold text-ink-primary">{totalPages}</strong>
            </span>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => {
                setCurrentPage((page) => Math.max(1, page - 1));
              }}
              aria-label="Previous page"
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border-subtle bg-white px-2.5 py-1 font-medium text-ink-primary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => {
                setCurrentPage((page) => Math.min(totalPages, page + 1));
              }}
              aria-label="Next page"
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border-subtle bg-white px-2.5 py-1 font-medium text-ink-primary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-45"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
