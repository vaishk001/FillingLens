import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Coins,
  FileSpreadsheet,
  FileText,
  Landmark,
  Users,
} from 'lucide-react';
import type { RevisionHistoryEntry } from '../../types/processing';
import type { TimelineEvent } from '../../types/storytelling';
import { Badge } from '../ui/Badge';
import { SectionHeading } from '../ui/SectionHeading';

export interface TimelineSectionProps {
  timeline: TimelineEvent[];
  revisionHistory: RevisionHistoryEntry[];
  onSelectSource: (filingId: string) => void;
}

type TimelineCategory =
  'all' | 'financials' | 'incorporation' | 'leadership' | 'funding' | 'loans' | 'annual_returns';

const CATEGORY_OPTIONS: ReadonlyArray<{ id: TimelineCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'financials', label: 'Financial Results' },
  { id: 'incorporation', label: 'Incorporation' },
  { id: 'leadership', label: 'Leadership' },
  { id: 'funding', label: 'Funding' },
  { id: 'loans', label: 'Loans' },
  { id: 'annual_returns', label: 'Annual Returns' },
];

function getEventCategory(form: string): Exclude<TimelineCategory, 'all'> {
  switch (form) {
    case 'Accounts':
      return 'financials';
    case 'Incorporation':
      return 'incorporation';
    case 'Director left':
    case 'Director joined':
      return 'leadership';
    case 'Share allotment':
      return 'funding';
    case 'Loan registered':
    case 'Loan repaid':
      return 'loans';
    case 'Annual return':
      return 'annual_returns';
    default:
      return 'financials';
  }
}

function getCategoryIcon(category: Exclude<TimelineCategory, 'all'>) {
  switch (category) {
    case 'financials':
      return <FileSpreadsheet className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />;
    case 'incorporation':
      return <Building2 className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />;
    case 'leadership':
      return <Users className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />;
    case 'funding':
      return <Coins className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />;
    case 'loans':
      return <Landmark className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />;
    case 'annual_returns':
      return <FileText className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />;
  }
}

export function TimelineSection({
  timeline,
  revisionHistory,
  onSelectSource,
}: TimelineSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<TimelineCategory>('all');

  const revisionByActiveId = useMemo(() => {
    const map = new Map<string, RevisionHistoryEntry>();
    for (const entry of revisionHistory) {
      if (entry.status === 'resolved' && entry.activeFilingId !== null) {
        map.set(entry.activeFilingId, entry);
      }
    }
    return map;
  }, [revisionHistory]);

  const categoryCounts = useMemo(() => {
    const counts: Record<TimelineCategory, number> = {
      all: timeline.length,
      financials: 0,
      incorporation: 0,
      leadership: 0,
      funding: 0,
      loans: 0,
      annual_returns: 0,
    };
    for (const event of timeline) {
      const cat = getEventCategory(event.form);
      counts[cat] += 1;
    }
    return counts;
  }, [timeline]);

  const filteredEvents = useMemo(() => {
    if (selectedCategory === 'all') return timeline;
    return timeline.filter((event) => getEventCategory(event.form) === selectedCategory);
  }, [timeline, selectedCategory]);

  return (
    <section
      id="timeline"
      aria-labelledby="timeline-heading"
      className="scroll-mt-16 space-y-5 border-t border-border-subtle pt-10"
    >
      <SectionHeading
        id="timeline-heading"
        eyebrow="Chronology"
        title="Corporate Filing Timeline"
        description="Ordered by normalized filing date, clearly separating when a form was filed from the financial period it describes."
      />

      {/* Clean Underline Category Tabs */}
      <div
        role="group"
        aria-label="Filter timeline by filing category"
        className="flex items-center gap-1 overflow-x-auto border-b border-border-subtle"
      >
        {CATEGORY_OPTIONS.map((option) => {
          const isActive = selectedCategory === option.id;
          const count = categoryCounts[option.id];
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                setSelectedCategory(option.id);
              }}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? 'border-brand-700 text-brand-800'
                  : 'border-transparent text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <span>{option.label}</span>
              <span className="tabular-nums text-[11px] text-ink-muted">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Flush Ledger Timeline Rows */}
      {filteredEvents.length === 0 ? (
        <p className="py-6 text-sm text-ink-secondary">
          No active filings match the selected category.
        </p>
      ) : (
        <div className="divide-y divide-border-subtle border-b border-border-subtle">
          {filteredEvents.map((event) => {
            const category = getEventCategory(event.form);
            const revision = event.filingId ? revisionByActiveId.get(event.filingId) : undefined;
            const dateWasConverted =
              event.rawFiled !== null &&
              event.filedDateIso !== null &&
              event.rawFiled !== event.filedDateIso;

            return (
              <div
                key={`${String(event.sourceIndex)}-${event.filingId ?? event.form}`}
                className={`grid gap-2 py-3.5 sm:grid-cols-[150px_1fr] sm:items-start sm:gap-6 ${
                  event.hasWarning
                    ? 'border-l-2 border-l-amber-500 bg-amber-50/35 pl-3'
                    : 'hover:bg-surface-subtle/40'
                }`}
              >
                <div className="shrink-0">
                  <p className="tabular-nums font-mono text-xs font-semibold text-ink-primary">
                    {event.filedDateIso ?? event.rawFiled ?? 'Unavailable'}
                  </p>
                  <p className="text-[10px] text-ink-muted">
                    Filed date{dateWasConverted ? ` (raw: ${event.rawFiled ?? ''})` : ''}
                  </p>
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
                        {getCategoryIcon(category)}
                        {event.form}
                      </span>

                      {event.financialYear ? (
                        <span className="text-xs text-ink-muted">
                          FY {event.financialYear}{' '}
                          {event.isFinancialYearDerived ? '(derived)' : '(reported)'}
                        </span>
                      ) : (
                        <span className="text-xs text-ink-muted">No FY assigned</span>
                      )}

                      {revision ? (
                        <Badge variant="revised">
                          Revised (supersedes{' '}
                          {revision.supersededRecords
                            .map((r) => r.filingId ?? `#${String(r.sourceIndex)}`)
                            .join(', ')}
                          )
                        </Badge>
                      ) : null}

                      {event.hasWarning ? (
                        <Badge variant="suspicious">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          Needs review
                        </Badge>
                      ) : null}
                    </div>

                    {event.filingId ? (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSource(event.filingId ?? '');
                        }}
                        className="cursor-pointer font-mono text-[11px] font-medium text-brand-700 underline decoration-brand-200 underline-offset-2 transition-colors hover:text-brand-950"
                      >
                        [{event.filingId}]
                      </button>
                    ) : null}
                  </div>

                  <p className="mt-1 text-sm leading-6 text-ink-secondary">{event.summary}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
