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
      return <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />;
    case 'incorporation':
      return <Building2 className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />;
    case 'leadership':
      return <Users className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />;
    case 'funding':
      return <Coins className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />;
    case 'loans':
      return <Landmark className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />;
    case 'annual_returns':
      return <FileText className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />;
  }
}

function getConnectorNodeClass(
  category: Exclude<TimelineCategory, 'all'>,
  hasWarning: boolean,
  isRevised: boolean
): string {
  if (hasWarning) {
    return 'border-amber-400 bg-amber-400/25 shadow-[0_0_10px_rgba(251,191,36,0.65)]';
  }
  if (isRevised) {
    return 'border-violet-400 bg-violet-400/25 shadow-[0_0_10px_rgba(167,139,250,0.6)]';
  }
  switch (category) {
    case 'financials':
      return 'border-emerald-400 bg-emerald-400/25 shadow-[0_0_10px_rgba(52,211,153,0.5)]';
    case 'incorporation':
      return 'border-cyan-400 bg-cyan-400/25 shadow-[0_0_10px_rgba(34,211,238,0.5)]';
    case 'leadership':
      return 'border-violet-300 bg-violet-300/25';
    case 'funding':
      return 'border-amber-300 bg-amber-300/25';
    case 'loans':
      return 'border-sky-400 bg-sky-400/25';
    case 'annual_returns':
      return 'border-slate-400 bg-slate-400/25';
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
    <section id="timeline" aria-labelledby="timeline-heading" className="space-y-5">
      <SectionHeading
        id="timeline-heading"
        eyebrow="Chronology"
        title="Corporate Filing Timeline"
        description="Ordered by normalized filing date, clearly separating when a form was filed from the financial period it describes."
      />

      <div
        role="group"
        aria-label="Filter timeline by filing category"
        className="glass-panel flex items-center gap-1 overflow-x-auto rounded-2xl p-1.5"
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
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium whitespace-nowrap transition-all duration-200 ${
                isActive
                  ? 'border border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                  : 'border border-transparent text-ink-secondary hover:bg-white/6 hover:text-white'
              }`}
            >
              <span>{option.label}</span>
              <span
                className={`tabular-nums rounded-full px-1.5 py-0 text-[10px] font-semibold ${
                  isActive ? 'bg-emerald-400/25 text-emerald-100' : 'bg-white/10 text-ink-muted'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Dark Glass Timeline Ledger with Vertical Connector Rail */}
      {filteredEvents.length === 0 ? (
        <p className="glass-panel rounded-2xl p-6 text-sm text-ink-secondary">
          No active filings match the selected category.
        </p>
      ) : (
        <div className="glass-panel overflow-hidden rounded-3xl">
          {filteredEvents.map((event, idx) => {
            const category = getEventCategory(event.form);
            const revision = event.filingId ? revisionByActiveId.get(event.filingId) : undefined;
            const dateWasConverted =
              event.rawFiled !== null &&
              event.filedDateIso !== null &&
              event.rawFiled !== event.filedDateIso;
            const isFirst = idx === 0;
            const isLast = idx === filteredEvents.length - 1;
            const nodeClass = getConnectorNodeClass(
              category,
              event.hasWarning,
              revision !== undefined
            );

            return (
              <div
                key={`${String(event.sourceIndex)}-${event.filingId ?? event.form}`}
                className={`grid grid-cols-[20px_1fr] gap-x-3 px-4 transition-colors sm:grid-cols-[138px_28px_1fr] sm:gap-x-4 sm:px-5 ${
                  event.hasWarning
                    ? 'border-l-[3px] border-l-amber-400 bg-amber-500/8'
                    : 'hover:bg-white/5'
                } ${!isLast ? 'border-b border-white/8' : ''}`}
              >
                {/* Date Column (desktop/tablet col 1) */}
                <div className="hidden shrink-0 py-4 text-right sm:block">
                  <p className="tabular-nums font-mono text-xs font-semibold text-white">
                    {event.filedDateIso ?? event.rawFiled ?? 'Unavailable'}
                  </p>
                  <p className="mt-0.5 text-[10px] text-ink-muted">
                    Filed date{dateWasConverted ? ` (raw: ${event.rawFiled ?? ''})` : ''}
                  </p>
                </div>

                {/* Vertical Timeline Connector Rail (col 2 on desktop, col 1 on mobile) */}
                <div className="relative flex justify-center" aria-hidden="true">
                  {/* Top connector segment ending at node center */}
                  {!isFirst ? (
                    <span className="absolute top-0 left-1/2 h-[26px] w-px -translate-x-1/2 bg-gradient-to-b from-white/15 to-white/30" />
                  ) : null}
                  {/* Bottom connector segment starting at node center */}
                  {!isLast ? (
                    <span className="absolute top-[26px] bottom-0 left-1/2 w-px -translate-x-1/2 bg-gradient-to-b from-white/30 to-white/15" />
                  ) : null}
                  {/* Glowing status node aligned with event heading */}
                  <span
                    className={`relative z-10 mt-5 h-3 w-3 shrink-0 rounded-full border-2 bg-slate-950 ${nodeClass}`}
                  />
                </div>

                {/* Filing Details Column */}
                <div className="min-w-0 py-4">
                  {/* Mobile compact date line */}
                  <p className="tabular-nums mb-1 font-mono text-[11px] font-semibold text-ink-muted sm:hidden">
                    {event.filedDateIso ?? event.rawFiled ?? 'Unavailable'}
                    {dateWasConverted ? ` (raw: ${event.rawFiled ?? ''})` : ''}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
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
                        className="cursor-pointer font-mono text-[11px] font-medium text-cyan-300 underline decoration-cyan-400/35 underline-offset-2 transition-colors hover:text-cyan-200"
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
