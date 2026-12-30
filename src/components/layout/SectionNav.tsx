import {
  Activity,
  BarChart3,
  BookOpen,
  Clock,
  Download,
  FileSearch,
  LayoutDashboard,
  RotateCcw,
  ShieldCheck,
  Table2,
  Upload,
} from 'lucide-react';
import type { ProcessedDatasetResult } from '../../types/normalization';
import { downloadJsonTemplate } from '../../utils';
import { ExportReportMenu } from '../ui/ExportReportMenu';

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
  dataset?: ProcessedDatasetResult | null | undefined;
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
  dataset = null,
}: SectionNavProps) {
  return (
    <aside className="glass-rail sticky top-0 z-20 shrink-0 border-b lg:flex lg:h-screen lg:w-64 lg:flex-col lg:border-r lg:border-b-0">
      {/* Desktop Workspace Brand Header */}
      <div className="hidden items-center gap-3 border-b border-white/10 px-5 py-4 lg:flex">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 via-cyan-400 to-indigo-500 text-slate-950 shadow-[0_6px_20px_-4px_rgba(52,211,153,0.5)]">
          <FileSearch className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold tracking-tight text-white">FillingLens</p>
          <p className="text-[11px] font-medium text-emerald-300">Filing Workspace</p>
        </div>
      </div>

      {/* Desktop Active Dataset Context */}
      {company || datasetLabel ? (
        <div className="mx-3 mt-3 hidden rounded-xl border border-white/12 bg-slate-900/60 p-3.5 lg:block">
          <p className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
            Active Company
          </p>
          <p className="mt-1 truncate text-xs font-semibold text-white" title={company ?? ''}>
            {company ?? 'Loading…'}
          </p>
          {datasetLabel ? (
            <p
              className="mt-0.5 truncate font-mono text-[10px] text-ink-muted"
              title={datasetLabel}
            >
              {datasetLabel}
            </p>
          ) : null}
          {activeCount !== undefined && totalCount !== undefined ? (
            <p className="tabular-nums mt-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
              <Activity className="h-3 w-3" aria-hidden="true" />
              {activeCount} active / {totalCount} source
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Section View Switcher */}
      <nav
        aria-label="Report sections"
        className="flex items-center gap-1 overflow-x-auto px-3 py-1.5 lg:flex-1 lg:flex-col lg:items-stretch lg:gap-1 lg:overflow-x-visible lg:overflow-y-auto lg:px-3 lg:py-4"
      >
        <p className="hidden px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-ink-muted uppercase lg:block">
          Workspace Views
        </p>
        {SECTION_NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          const Icon = getNavIcon(item.id);
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={(event) => {
                event.preventDefault();
                onSelect(item.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`group relative inline-flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-medium whitespace-nowrap transition-all duration-200 lg:px-3 lg:py-2.5 lg:text-[13px] ${
                isActive
                  ? 'border border-emerald-400/35 bg-gradient-to-r from-emerald-500/22 via-cyan-500/15 to-indigo-500/15 text-white shadow-[0_6px_18px_-8px_rgba(52,211,153,0.55)]'
                  : 'border border-transparent text-ink-secondary hover:border-white/10 hover:bg-white/6 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon
                  className={`hidden h-4 w-4 transition-transform duration-200 group-hover:scale-105 lg:inline ${
                    isActive ? 'text-emerald-300' : 'text-ink-muted group-hover:text-emerald-300'
                  }`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </span>
              {item.id === 'quality' && qualityAlertCount > 0 ? (
                <span
                  className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                    isActive
                      ? 'bg-amber-400/25 text-amber-200'
                      : 'border border-amber-400/35 bg-amber-500/15 text-amber-200'
                  }`}
                >
                  {qualityAlertCount}
                </span>
              ) : null}
            </a>
          );
        })}
      </nav>

      {/* Desktop Bottom Actions */}
      {onOpenAnalyzeModal ? (
        <div className="hidden flex-col gap-2 border-t border-white/10 px-3.5 py-4 lg:flex">
          <button
            type="button"
            onClick={onOpenAnalyzeModal}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-3 py-2.5 text-xs font-bold text-slate-950 shadow-[0_8px_22px_-8px_rgba(52,211,153,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Analyze Another Company
          </button>
          <ExportReportMenu dataset={dataset} placement="up" />
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                downloadJsonTemplate();
              }}
              className="inline-flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-secondary transition-colors hover:bg-white/6 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download JSON Template
            </button>
            {isCustomDataset && onRestoreSample ? (
              <button
                type="button"
                onClick={onRestoreSample}
                className="inline-flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/10"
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
