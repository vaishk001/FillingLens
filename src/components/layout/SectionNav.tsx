import {
  Activity,
  BarChart3,
  BookOpen,
  Clock,
  FileSearch,
  LayoutDashboard,
  ShieldCheck,
  Table2,
  Download,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { downloadJsonTemplate } from '../../utils';

export type NavSectionId =
  'overview' | 'financials' | 'story' | 'timeline' | 'quality' | 'explorer';

export interface NavItem {
  id: NavSectionId;
  label: string;
}

const SECTION_NAV_ITEMS: readonly NavItem[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'financials', label: 'Financials' },
  { id: 'story', label: 'Business Story' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'quality', label: 'Data Quality' },
  { id: 'explorer', label: 'Explorer' },
];

function getNavIcon(id: NavSectionId) {
  switch (id) {
    case 'overview':
      return LayoutDashboard;
    case 'financials':
      return BarChart3;
    case 'story':
      return BookOpen;
    case 'timeline':
      return Clock;
    case 'quality':
      return ShieldCheck;
    case 'explorer':
      return Table2;
  }
}

export interface SectionNavProps {
  activeSection: NavSectionId;
  onSelect: (id: NavSectionId) => void;
  qualityAlertCount: number;
  company?: string | null | undefined;
  datasetLabel?: string | undefined;
  isCustomDataset?: boolean | undefined;
  activeCount?: number | undefined;
  totalCount?: number | undefined;
  onOpenAnalyzeModal?: (() => void) | undefined;
  onRestoreSample?: (() => void) | undefined;
}

export function SectionNav({
  activeSection,
  onSelect,
  qualityAlertCount,
  company,
  datasetLabel,
  isCustomDataset = false,
  activeCount,
  totalCount,
  onOpenAnalyzeModal,
  onRestoreSample,
}: SectionNavProps) {
  return (
    <aside className="sticky top-0 z-20 shrink-0 border-b border-border-subtle bg-surface-rail lg:flex lg:h-screen lg:w-64 lg:flex-col lg:border-r lg:border-b-0">
      {/* Desktop Workspace Brand Header */}
      <div className="hidden items-center gap-2.5 border-b border-border-subtle px-5 py-4 lg:flex">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand-700 text-white">
          <FileSearch className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold tracking-tight text-ink-primary">FillingLens</p>
          <p className="text-[11px] text-ink-muted">Filing Workspace</p>
        </div>
      </div>

      {/* Desktop Active Dataset Context */}
      {company || datasetLabel ? (
        <div className="hidden border-b border-border-subtle px-5 py-3.5 lg:block">
          <p className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
            Active Company
          </p>
          <p className="mt-1 truncate text-xs font-semibold text-ink-primary" title={company ?? ''}>
            {company ?? 'Loading…'}
          </p>
          {datasetLabel ? (
            <p
              className="mt-1 truncate font-mono text-[11px] text-ink-secondary"
              title={datasetLabel}
            >
              {datasetLabel}
            </p>
          ) : null}
          {activeCount !== undefined && totalCount !== undefined ? (
            <p className="tabular-nums mt-1.5 inline-flex items-center gap-1 text-[11px] text-ink-muted">
              <Activity className="h-3 w-3 text-brand-700" aria-hidden="true" />
              {activeCount} active / {totalCount} source
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Navigation (Horizontal scrollable on mobile, vertical rail on desktop) */}
      <nav
        aria-label="Report sections"
        className="flex items-center gap-1 overflow-x-auto px-3 lg:flex-1 lg:flex-col lg:items-stretch lg:gap-0.5 lg:overflow-x-visible lg:overflow-y-auto lg:px-3 lg:py-4"
      >
        <p className="hidden px-2.5 pb-1.5 text-[10px] font-semibold tracking-wider text-ink-muted uppercase lg:block">
          Report Sections
        </p>
        {SECTION_NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          const Icon = getNavIcon(item.id);
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                onSelect(item.id);
              }}
              className={`relative inline-flex shrink-0 items-center justify-between gap-2 border-b-2 px-3 py-2.5 text-xs font-medium whitespace-nowrap transition-colors lg:rounded-md lg:border-b-0 lg:px-2.5 lg:py-2 lg:text-[13px] ${
                isActive
                  ? 'border-brand-700 text-brand-800 lg:bg-brand-50 lg:font-semibold lg:text-brand-800'
                  : 'border-transparent text-ink-secondary hover:text-ink-primary lg:hover:bg-surface-subtle'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Icon
                  className={`hidden h-4 w-4 lg:inline ${isActive ? 'text-brand-700' : 'text-ink-muted'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </span>
              {item.id === 'quality' && qualityAlertCount > 0 ? (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                  {qualityAlertCount}
                </span>
              ) : null}
            </a>
          );
        })}
      </nav>

      {/* Desktop Bottom Actions */}
      {onOpenAnalyzeModal ? (
        <div className="hidden flex-col gap-2 border-t border-border-subtle px-4 py-4 lg:flex">
          <button
            type="button"
            onClick={onOpenAnalyzeModal}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-brand-700 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-brand-800"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Analyze Another Company
          </button>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                downloadJsonTemplate();
              }}
              className="inline-flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download JSON Template
            </button>
            {isCustomDataset && onRestoreSample ? (
              <button
                type="button"
                onClick={onRestoreSample}
                className="inline-flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-brand-800 transition-colors hover:bg-brand-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Restore Sample Dataset
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </aside>
  );
}
