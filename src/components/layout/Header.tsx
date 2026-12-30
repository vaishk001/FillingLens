import { FileSearch, RotateCcw, Upload } from 'lucide-react';
import type { ProcessedDatasetResult } from '../../types/normalization';
import { ExportReportMenu } from '../ui/ExportReportMenu';

export interface HeaderProps {
  datasetLabel: string;
  isCustomDataset: boolean;
  onOpenAnalyzeModal: () => void;
  onResetDemo: () => void;
  dataset?: ProcessedDatasetResult | null | undefined;
}

/**
 * Compact mobile/tablet top bar. Hidden on desktop (lg+) where the workspace
 * sidebar owns branding, active dataset context, and upload controls.
 */
export function Header({
  datasetLabel,
  isCustomDataset,
  onOpenAnalyzeModal,
  onResetDemo,
  dataset = null,
}: HeaderProps) {
  return (
    <header className="glass-rail border-b lg:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 via-cyan-400 to-indigo-500 text-slate-950">
            <FileSearch className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white">FillingLens</h1>
            <p
              className="max-w-44 truncate font-mono text-[10px] text-ink-muted sm:max-w-xs"
              title={datasetLabel}
            >
              {datasetLabel}
            </p>
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-1.5">
          <ExportReportMenu dataset={dataset} compact placement="down" />

          <button
            type="button"
            onClick={onOpenAnalyzeModal}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 transition-all hover:brightness-110"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Analyze Another Company</span>
          </button>

          {isCustomDataset ? (
            <button
              type="button"
              onClick={onResetDemo}
              aria-label="Restore Sample Dataset"
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/20 bg-slate-900/70 px-2 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/10"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
