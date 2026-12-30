import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  FileJson2,
  FileSpreadsheet,
  FileUp,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import type { ProcessedDatasetResult } from '../../types/normalization';
import {
  exportDataQualityCsv,
  exportFinancialLedgerCsv,
  exportReportJson,
  printCurrentReport,
} from '../../utils';

export interface ExportReportMenuProps {
  dataset: ProcessedDatasetResult | null;
  placement?: 'up' | 'down';
  compact?: boolean;
}

export function ExportReportMenu({
  dataset,
  placement = 'down',
  compact = false,
}: ExportReportMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const isDisabled = dataset === null;

  const menuItems = [
    {
      id: 'json',
      label: 'Full Report (JSON)',
      desc: 'Analytics, story, timeline & audit',
      icon: FileJson2,
      iconClass: 'text-emerald-300',
      action: () => {
        if (dataset) exportReportJson(dataset);
      },
    },
    {
      id: 'ledger-csv',
      label: 'Financial Ledger (CSV)',
      desc: 'Year-by-year normalized INR table',
      icon: FileSpreadsheet,
      iconClass: 'text-cyan-300',
      action: () => {
        if (dataset) exportFinancialLedgerCsv(dataset);
      },
    },
    {
      id: 'quality-csv',
      label: 'Data Quality Audit (CSV)',
      desc: 'All findings & handling decisions',
      icon: ShieldCheck,
      iconClass: 'text-amber-300',
      action: () => {
        if (dataset) exportDataQualityCsv(dataset);
      },
    },
    {
      id: 'print',
      label: 'Print / Save as PDF',
      desc: 'Opens browser print dialog',
      icon: Printer,
      iconClass: 'text-violet-300',
      action: () => {
        printCurrentReport();
      },
    },
  ] as const;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={isDisabled}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => {
          setIsOpen((prev) => !prev);
        }}
        className={
          compact
            ? 'inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/20 bg-slate-900/75 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-45'
            : 'inline-flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/6 px-3 py-2 text-xs font-semibold text-white transition-all duration-200 hover:border-emerald-400/40 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-45'
        }
      >
        <span className="inline-flex items-center gap-1.5">
          <FileUp className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
          <span>{compact ? 'Export' : 'Export Report'}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-ink-muted transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-emerald-300' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen ? (
        <div
          role="menu"
          aria-label="Export report options"
          className={`absolute z-40 w-60 rounded-2xl border border-white/20 bg-slate-950/95 p-1.5 shadow-2xl backdrop-blur-xl ${
            placement === 'up' ? 'bottom-full left-0 mb-2' : 'top-full right-0 mt-2'
          }`}
        >
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  item.action();
                  setIsOpen(false);
                }}
                className="flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-white/10"
              >
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${item.iconClass}`} aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white">{item.label}</p>
                  <p className="text-[10px] text-ink-muted">{item.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
