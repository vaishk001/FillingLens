import { AlertTriangle } from 'lucide-react';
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
  return (
    <section id="story" aria-labelledby="story-heading" className="space-y-6">
      <SectionHeading
        id="story-heading"
        eyebrow="Plain-Language Narrative"
        title="Year-by-Year Business Story"
        description="Deterministic annual chapters grounded strictly in verified filings—no external AI speculation and no hidden caveats."
      />

      {story.chapters.length === 0 ? (
        <p className="glass-panel rounded-2xl p-6 text-sm text-ink-secondary">
          No story chapters available for this dataset.
        </p>
      ) : (
        <div className="space-y-3.5">
          {story.chapters.map((chapter) => {
            const accent = getChapterAccent(chapter);
            return (
              <article
                key={chapter.financialYear}
                className="glass-tile grid gap-3 rounded-2xl p-5 md:grid-cols-[160px_1fr] md:gap-8"
              >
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

                {/* Right Editorial Chapter Body */}
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-base font-semibold tracking-tight text-white">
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

                  <p className="max-w-3xl text-sm leading-6 text-ink-secondary">
                    {chapter.summary}
                  </p>

                  {chapter.warnings.length > 0 ? (
                    <div className="mt-2 rounded-r-xl border-l-2 border-amber-400 bg-amber-500/12 py-2 pr-3 pl-3.5 text-xs leading-5 text-amber-100">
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
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
