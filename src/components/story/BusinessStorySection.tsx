import { AlertTriangle, BookOpen, Calendar } from 'lucide-react';
import type { CompanyStory, YearlyStoryChapter } from '../../types/storytelling';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Card } from '../ui/Card';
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
    return {
      dotClass: 'bg-slate-400',
      badgeLabel: 'Missing Accounts',
      badgeVariant: 'missing',
    };
  }
  if (chapter.status === 'unresolved') {
    return {
      dotClass: 'bg-amber-500',
      badgeLabel: 'Unresolved',
      badgeVariant: 'suspicious',
    };
  }
  if (chapter.hasUncertainty) {
    return {
      dotClass: 'bg-amber-500',
      badgeLabel: 'Needs review',
      badgeVariant: 'suspicious',
    };
  }
  if (chapter.status === 'events_only') {
    return {
      dotClass: 'bg-brand-500',
      badgeLabel: 'Corporate events',
      badgeVariant: 'info',
    };
  }
  return {
    dotClass: 'bg-brand-700',
    badgeLabel: 'Reported',
    badgeVariant: 'reported',
  };
}

export function BusinessStorySection({ story, onSelectSource }: BusinessStorySectionProps) {
  return (
    <section id="story" aria-labelledby="story-heading" className="scroll-mt-16 space-y-6">
      <SectionHeading
        id="story-heading"
        eyebrow="Plain-Language Narrative"
        title="Year-by-Year Business Story"
        description="A deterministic, rule-based summary of each financial year built directly from verified filings—no external AI speculation and no hidden warnings."
      />

      {story.chapters.length === 0 ? (
        <Card className="p-6 text-sm text-ink-secondary">
          No story chapters available for this dataset.
        </Card>
      ) : (
        <div className="relative space-y-4 pl-6 before:absolute before:top-2 before:bottom-2 before:left-[7px] before:w-px before:bg-border-strong sm:pl-8">
          {story.chapters.map((chapter) => {
            const accent = getChapterAccent(chapter);
            return (
              <article key={chapter.financialYear} className="relative">
                <span
                  className={`absolute top-5 -left-6 h-3.5 w-3.5 rounded-full border-2 border-surface-canvas sm:-left-8 ${accent.dotClass}`}
                  aria-hidden="true"
                />

                <Card
                  className={`p-5 ${
                    chapter.hasUncertainty ? 'border-amber-200 bg-amber-50/25' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800">
                        <Calendar className="h-3 w-3" aria-hidden="true" />
                        FY {chapter.financialYear}
                      </span>
                      <Badge variant={accent.badgeVariant}>{accent.badgeLabel}</Badge>
                    </div>

                    {chapter.filingIds.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1">
                        {chapter.filingIds.map((id) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              onSelectSource(id);
                            }}
                            className="cursor-pointer rounded border border-brand-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-brand-800 transition-colors hover:bg-brand-50"
                          >
                            [{id}]
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <h3 className="mt-3 flex items-start gap-2 text-base font-semibold tracking-tight text-ink-primary">
                    <BookOpen
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-700"
                      aria-hidden="true"
                    />
                    <span>{chapter.headline}</span>
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-ink-secondary">{chapter.summary}</p>

                  {chapter.warnings.length > 0 ? (
                    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-5 text-amber-950">
                      <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        Data caveat / verification needed
                      </div>
                      <ul className="mt-1 list-disc space-y-0.5 pl-5">
                        {chapter.warnings.map((warning) => (
                          <li key={warning}>{warning}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </Card>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
