import { FileSearch, RotateCcw, Upload } from 'lucide-react';

export interface HeaderProps {
  datasetLabel: string;
  isCustomDataset: boolean;
  onOpenAnalyzeModal: () => void;
  onResetDemo: () => void;
}

export function Header({
  datasetLabel,
  isCustomDataset,
  onOpenAnalyzeModal,
  onResetDemo,
}: HeaderProps) {
  return (
    <header className="border-b border-border-subtle bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-700 text-white">
            <FileSearch className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-ink-primary">FillingLens</h1>
              <span className="rounded border border-brand-200 bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-brand-800 uppercase">
                Client-Side
              </span>
            </div>
            <p className="text-xs text-ink-secondary">
              Corporate filing intelligence &amp; data-quality brief
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            className="max-w-full min-w-0 truncate rounded-md border border-border-subtle bg-surface-subtle px-2.5 py-1.5 text-xs font-medium text-ink-secondary sm:max-w-xs"
            title={datasetLabel}
          >
            Source: <strong className="font-semibold text-ink-primary">{datasetLabel}</strong>
          </span>

          <button
            type="button"
            onClick={onOpenAnalyzeModal}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-brand-700 bg-brand-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-brand-800"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Analyze Another Company
          </button>

          {isCustomDataset ? (
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-strong bg-white px-3 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:bg-surface-subtle"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restore Sample
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
