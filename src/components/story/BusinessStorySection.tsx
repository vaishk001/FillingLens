import { useState } from 'react';
import { AlertTriangle, ChevronDown } from 'lucide-react';
import type { CompanyStory, YearlyStoryChapter } from '../../types/storytelling';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { SectionHeading } from '../ui/SectionHeading';

export interface BusinessStorySectionProps {
  story: CompanyStory;
  onSelectSource: (filingId: string) => void;
}

function getChapterAccent(chapter: YearlyStoryChapter): {
  dotClass: string;
  badgeLabel: string;
  badgeVariant: BadgeVariant;
} {
  if (chapter.status === 'missing') {
    return { dotClass: 'bg-slate-400', badgeLabel: 'Missing Accounts', badgeVariant: 'missing' };
  }
  if (chapter.status === 'unresolved') {
    return { dotClass: 'bg-amber-400', badgeLabel: 'Unresolved', badgeVariant: 'suspicious' };
  }
  if (chapter.hasUncertainty) {
    return { dotClass: 'bg-amber-400', badgeLabel: 'Needs review', badgeVariant: 'suspicious' };
  }
  if (chapter.status === 'events_only') {
    return { dotClass: 'bg-cyan-400', badgeLabel: 'Corporate events', badgeVariant: 'info' };
  }
  return { dotClass: 'bg-emerald-400', badgeLabel: 'Reported', badgeVariant: 'reported' };
}

export function BusinessStorySection({ story, onSelectSource }: BusinessStorySectionProps) {
  const [expandedYears, setExpandedYears] = useState<Set<string>>(() => new Set());

  const allExpanded = story.chapters.length > 0 && expandedYears.size === story.chapters.length;

  const toggleYear = (fy: string) => {
    setExpandedYears((prev) => {
      const next = new Set(prev);
      if (next.has(fy)) {
        next.delete(fy);
      } else {
        next.add(fy);
      }
      return next;
    });
  };

  const toggleAll = () => {
    if (allExpanded) {
      setExpandedYears(new Set());
    } else {
      setExpandedYears(new Set(story.chapters.map((chapter) => chapter.financialYear)));
    }
  };

  return (
    <section id="story" aria-labelledby="story-heading" className="space-y-6">
      <SectionHeading
        id="story-heading"
        eyebrow="Plain-Language Narrative"
        title="Year-by-Year Business Story"
        description="Deterministic annual chapters grounded strictly in verified filings—no external AI speculation and no hidden caveats."
        action={
          story.chapters.length > 0 ? (
            <button
              type="button"
              onClick={toggleAll}
              className="cursor-pointer rounded-xl border border-white/15 bg-slate-950/60 px-3 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-emerald-400/35 hover:text-white"
            >
              {allExpanded ? 'Collapse all' : 'Expand all'}
            </button>
          ) : undefined
        }
      />

      {story.chapters.length === 0 ? (
        <p className="glass-panel rounded-2xl p-6 text-sm text-ink-secondary">
          No story chapters available for this dataset.
        </p>
      ) : (
        <div className="space-y-3.5">
          {story.chapters.map((chapter) => {
            const accent = getChapterAccent(chapter);
            const isExpanded = expandedYears.has(chapter.financialYear);
            const panelId = `story-panel-${chapter.financialYear}`;

            return (
              <article
                key={chapter.financialYear}
                className="glass-tile overflow-hidden rounded-2xl"
              >
                {/* Horizontal Card Row */}
                <div className="grid gap-3 p-5 md:grid-cols-[160px_1fr] md:items-center md:gap-8">
                  {/* Left FY Index Column */}
                  <div className="flex flex-wrap items-center gap-2 md:flex-col md:items-start md:gap-1.5">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${accent.dotClass}`}
                        aria-hidden="true"
                      />
                      <span className="tabular-nums">FY {chapter.financialYear}</span>
                    </span>
                    <Badge variant={accent.badgeVariant}>{accent.badgeLabel}</Badge>
                  </div>

                  {/* Right Horizontal Header + Source IDs + Dropdown Button */}
                  <div className="flex min-w-0 items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2">
                      <h3 className="min-w-0 text-base font-semibold tracking-tight text-white">
                        {chapter.headline}
                      </h3>

                      {chapter.filingIds.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {chapter.filingIds.map((id) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => {
                                onSelectSource(id);
                              }}
                              className="cursor-pointer font-mono text-[11px] font-medium text-cyan-300 underline decoration-cyan-400/35 underline-offset-2 transition-colors hover:text-cyan-200"
                            >
                              [{id}]
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-controls={panelId}
                      aria-label={
                        isExpanded
                          ? `Collapse FY ${chapter.financialYear} story details`
                          : `Expand FY ${chapter.financialYear} story details`
                      }
                      onClick={() => {
                        toggleYear(chapter.financialYear);
                      }}
                      className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-all duration-200 ${
                        isExpanded
                          ? 'border-emerald-400/45 bg-emerald-500/18 text-emerald-200'
                          : 'border-white/15 bg-white/6 text-ink-secondary hover:border-white/25 hover:bg-white/12 hover:text-white'
                      }`}
                    >
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>

                {/* Collapsible Dropdown Narrative Content */}
                {isExpanded ? (
                  <div
                    id={panelId}
                    className="grid gap-3 border-t border-white/10 bg-slate-950/45 px-5 py-4 md:grid-cols-[160px_1fr] md:gap-8"
                  >
                    <div className="hidden md:block">
                      <span className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                        Chapter Details
                      </span>
                    </div>
                    <div className="min-w-0 space-y-3">
                      <p className="max-w-3xl text-sm leading-6 text-ink-secondary">
                        {chapter.summary}
                      </p>

                      {chapter.warnings.length > 0 ? (
                        <div className="rounded-r-xl border-l-2 border-amber-400 bg-amber-500/12 py-2 pr-3 pl-3.5 text-xs leading-5 text-amber-100">
                          <p className="inline-flex items-center gap-1.5 font-semibold text-amber-200">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            Verification needed
                          </p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4">
                            {chapter.warnings.map((warning) => (
                              <li key={warning}>{warning}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
