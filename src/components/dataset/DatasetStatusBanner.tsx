import { AlertTriangle, Info } from 'lucide-react';
import type { ProcessedDatasetResult } from '../../types/normalization';

export interface DatasetStatusBannerProps {
  dataset: ProcessedDatasetResult;
  onOpenAnalyzeModal: () => void;
}

export function DatasetStatusBanner({ dataset, onOpenAnalyzeModal }: DatasetStatusBannerProps) {
  const { validation, summary, analytics } = dataset;

  const isPartial = validation.status === 'partial' || summary.normalizationFailedRecordCount > 0;
  const isEmpty = validation.status === 'empty' || summary.totalRecords === 0;
  const hasNoAccounts = !isEmpty && analytics.latest === null;

  if (!isPartial && !isEmpty && !hasNoAccounts) {
    return null;
  }

  if (isEmpty) {
    return (
      <div
        role="status"
        className="flex flex-col gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/12 p-4 text-xs leading-5 text-amber-100 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <div>
            <p className="font-semibold text-amber-200">Empty dataset — no filings available</p>
            <p className="mt-0.5 text-amber-100/90">
              This dataset contains zero filing records. Financial summaries are withheld to avoid
              displaying misleading zeros.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenAnalyzeModal}
          className="shrink-0 cursor-pointer rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 font-medium text-amber-100 transition-colors hover:bg-amber-500/25"
        >
          Upload another file
        </button>
      </div>
    );
  }

  if (isPartial) {
    return (
      <div
        role="status"
        className="flex items-start gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-500/12 p-4 text-xs leading-5 text-amber-100 backdrop-blur-md"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
        <div>
          <p className="font-semibold text-amber-200">
            Partially valid dataset loaded ({summary.fullyUsableRecordCount} of{' '}
            {summary.totalRecords} records fully usable)
          </p>
          <p className="mt-0.5 text-amber-100/90">
            Valid records remain available across the dashboard. Invalid, incomplete, or unsupported
            records are preserved in the Filing Explorer and flagged under Data Quality.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-2xl border border-cyan-400/30 bg-cyan-500/10 p-4 text-xs leading-5 text-cyan-100 backdrop-blur-md"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
      <div>
        <p className="font-semibold text-cyan-200">No resolved Accounts filings available</p>
        <p className="mt-0.5 text-ink-secondary">
          Corporate events are shown below, while revenue, profit, and margin KPIs are marked
          unavailable rather than zero until valid Accounts filings are present.
        </p>
      </div>
    </div>
  );
}
