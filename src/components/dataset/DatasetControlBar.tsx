import { Building2, Download, FileSpreadsheet, RotateCcw, Upload } from 'lucide-react';
import { downloadJsonTemplate } from '../../utils';
import { Badge } from '../ui/Badge';

export interface DatasetControlBarProps {
  company: string | null;
  sourceLabel: string;
  isCustomDataset: boolean;
  activeCount: number;
  totalCount: number;
  onOpenAnalyzeModal: () => void;
  onRestoreSample: () => void;
}

export function DatasetControlBar({
  company,
  sourceLabel,
  isCustomDataset,
  activeCount,
  totalCount,
  onOpenAnalyzeModal,
  onRestoreSample,
}: DatasetControlBarProps) {
  return (
    <div className="rounded-xl border border-border-subtle bg-white px-4 py-3 shadow-[0_1px_2px_rgba(26,21,40,0.03)] sm:px-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
            <span>
              Company:{' '}
              <strong className="font-semibold text-ink-primary">
                {company ?? 'Unnamed Company'}
              </strong>
            </span>
          </span>

          <span className="inline-flex items-center gap-1.5">
            <Badge variant={isCustomDataset ? 'revised' : 'info'}>
              {isCustomDataset ? 'Uploaded' : 'Sample'}
            </Badge>
            <span className="font-mono text-[11px] text-ink-primary">{sourceLabel}</span>
          </span>

          <span className="inline-flex items-center gap-1.5">
            <FileSpreadsheet className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
            <span className="tabular-nums">
              <strong className="font-semibold text-ink-primary">{activeCount}</strong> active /{' '}
              {totalCount} source filings
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              downloadJsonTemplate();
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface-subtle/60 px-2.5 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:border-border-strong hover:bg-surface-subtle"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download Template
          </button>

          {isCustomDataset ? (
            <button
              type="button"
              onClick={onRestoreSample}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-strong bg-white px-2.5 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:bg-surface-subtle"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restore Sample Dataset
            </button>
          ) : null}

          <button
            type="button"
            onClick={onOpenAnalyzeModal}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-brand-700 bg-brand-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-brand-800"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Analyze Another Company
          </button>
        </div>
      </div>
    </div>
  );
}
