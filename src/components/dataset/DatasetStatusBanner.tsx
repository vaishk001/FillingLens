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
        className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs leading-5 text-amber-950 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <p className="font-semibold">Empty dataset — no filings available</p>
            <p className="mt-0.5 text-amber-900">
              This dataset contains zero filing records. Financial summaries are withheld to avoid
              displaying misleading zeros.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenAnalyzeModal}
          className="shrink-0 cursor-pointer rounded-lg border border-amber-400 bg-white px-3 py-1.5 font-medium text-amber-950 transition-colors hover:bg-amber-100"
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
        className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs leading-5 text-amber-950"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <div>
          <p className="font-semibold">
            Partially valid dataset loaded ({summary.fullyUsableRecordCount} of{' '}
            {summary.totalRecords} records fully usable)
          </p>
          <p className="mt-0.5 text-amber-900">
            Valid records remain available across the dashboard. Invalid, incomplete, or unsupported
            records are preserved in the{' '}
            <a href="#explorer" className="font-semibold underline">
              Filing Explorer
            </a>{' '}
            and flagged under{' '}
            <a href="#quality" className="font-semibold underline">
              Data Quality
            </a>
            .
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-xl border border-brand-200 bg-brand-50 p-4 text-xs leading-5 text-brand-950"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
      <div>
        <p className="font-semibold">No resolved Accounts filings available</p>
        <p className="mt-0.5 text-ink-secondary">
          Corporate events are shown below, while revenue, profit, and margin KPIs are marked
          unavailable rather than zero until valid Accounts filings are present.
        </p>
      </div>
    </div>
  );
}
