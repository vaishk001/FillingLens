import { FileSearch, RotateCcw, Upload } from 'lucide-react';

export interface HeaderProps {
  datasetLabel: string;
  isCustomDataset: boolean;
  onOpenAnalyzeModal: () => void;
  onResetDemo: () => void;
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
}: HeaderProps) {
  return (
    <header className="border-b border-border-subtle bg-surface-rail lg:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand-700 text-white">
            <FileSearch className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-ink-primary">FillingLens</h1>
            <p
              className="max-w-44 truncate font-mono text-[10px] text-ink-muted sm:max-w-xs"
              title={datasetLabel}
            >
              {datasetLabel}
            </p>
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenAnalyzeModal}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-brand-700 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-brand-800"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Analyze Another Company</span>
          </button>

          {isCustomDataset ? (
            <button
              type="button"
              onClick={onResetDemo}
              aria-label="Restore Sample Dataset"
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border-strong bg-white px-2 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:bg-surface-subtle"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
