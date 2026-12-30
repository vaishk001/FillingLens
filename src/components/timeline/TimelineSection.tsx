import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Coins,
  FileSpreadsheet,
  FileText,
  Landmark,
  Users,
} from 'lucide-react';
import type { RevisionHistoryEntry } from '../../types/processing';
import type { TimelineEvent } from '../../types/storytelling';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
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
      return <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />;
    case 'incorporation':
      return <Building2 className="h-3.5 w-3.5" aria-hidden="true" />;
    case 'leadership':
      return <Users className="h-3.5 w-3.5" aria-hidden="true" />;
    case 'funding':
      return <Coins className="h-3.5 w-3.5" aria-hidden="true" />;
    case 'loans':
      return <Landmark className="h-3.5 w-3.5" aria-hidden="true" />;
    case 'annual_returns':
      return <FileText className="h-3.5 w-3.5" aria-hidden="true" />;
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
    <section id="timeline" aria-labelledby="timeline-heading" className="scroll-mt-16 space-y-5">
      <SectionHeading
        id="timeline-heading"
        eyebrow="Chronology"
        title="Corporate Filing Timeline"
        description="Sorted chronologically by normalized filing date. Filing dates are shown separately from financial reporting periods so event filings are never confused with annual accounts."
      />

      {/* Category Filter Bar */}
      <div
        role="group"
        aria-label="Filter timeline by filing category"
        className="flex flex-wrap items-center gap-2"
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
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? 'border-brand-700 bg-brand-700 text-white'
                  : 'border-border-subtle bg-white text-ink-secondary hover:border-border-strong hover:text-ink-primary'
              }`}
            >
              <span>{option.label}</span>
              <span
                className={`rounded-full px-1.5 py-0 text-[10px] font-semibold ${
                  isActive ? 'bg-white/20 text-white' : 'bg-surface-subtle text-ink-muted'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Timeline List */}
      {filteredEvents.length === 0 ? (
        <Card className="p-6 text-sm text-ink-secondary">
          No active filings match the selected category.
        </Card>
      ) : (
        <Card className="divide-y divide-border-subtle overflow-hidden">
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
                className={`flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:gap-5 sm:px-6 ${
                  event.hasWarning ? 'bg-amber-50/35' : 'bg-white hover:bg-surface-subtle/35'
                }`}
              >
                {/* Left Column: Filing Date (explicitly separated from FY) */}
                <div className="shrink-0 sm:w-40">
                  <p className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                    Filed Date
                  </p>
                  <p className="tabular-nums mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
                    <CalendarDays className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                    {event.filedDateIso ?? event.rawFiled ?? 'Unavailable'}
                  </p>
                  {dateWasConverted ? (
                    <p className="mt-0.5 text-[11px] text-ink-muted">Raw: {event.rawFiled}</p>
                  ) : null}
                </div>

                {/* Right Column: Filing Details, FY Period Badge, Source Link */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="info">
                        {getCategoryIcon(category)}
                        {event.form}
                      </Badge>

                      {event.financialYear ? (
                        <Badge variant={event.isFinancialYearDerived ? 'info' : 'reported'}>
                          FY {event.financialYear}{' '}
                          {event.isFinancialYearDerived ? '(derived)' : '(reported)'}
                        </Badge>
                      ) : (
                        <Badge variant="missing">No FY assigned</Badge>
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
                        className="cursor-pointer rounded border border-brand-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-brand-800 transition-colors hover:bg-brand-50"
                      >
                        [{event.filingId}]
                      </button>
                    ) : null}
                  </div>

                  <p className="mt-2 text-sm leading-6 text-ink-secondary">{event.summary}</p>
                </div>
              </div>
            );
          })}
        </Card>
      )}
    </section>
  );
}
