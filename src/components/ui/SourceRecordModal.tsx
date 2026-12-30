import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { NormalizedFilingRecord } from '../../types/normalization';
import { formatInrCompact } from '../../utils';
import { Badge } from './Badge';

export interface SourceRecordModalProps {
  records: NormalizedFilingRecord[];
  filingId: string | null;
  onClose: () => void;
}

export function SourceRecordModal({ records, filingId, onClose }: SourceRecordModalProps) {
  useEffect(() => {
    if (filingId === null) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [filingId, onClose]);

  if (filingId === null) return null;

  const matching = records.filter((record) => record.filingId === filingId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="source-inspector-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="glass-hero flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <div className="flex items-center justify-between border-b border-white/12 px-5 py-4">
          <div className="flex items-center gap-2">
            <h3
              id="source-inspector-title"
              className="text-sm font-semibold tracking-tight text-white"
            >
              Source Filing Reference
            </h3>
            <Badge variant="source">[{filingId}]</Badge>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close source filing inspector"
            className="cursor-pointer rounded-lg p-1.5 text-ink-secondary transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          {matching.length === 0 ? (
            <p className="text-sm text-ink-secondary">
              No source records found matching filing ID{' '}
              <strong className="text-white">{filingId}</strong>.
            </p>
          ) : (
            matching.map((record) => (
              <div
                key={`${String(record.sourceIndex)}-${filingId}`}
                className="space-y-3 rounded-2xl border border-white/12 bg-slate-950/60 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white">
                      {record.form ?? 'Unknown Form'}
                    </span>
                    <Badge variant="info">sourceIndex {record.sourceIndex}</Badge>
                    <Badge
                      variant={
                        record.validationStatus === 'valid' &&
                        record.normalizationStatus === 'normalized'
                          ? 'reported'
                          : 'suspicious'
                      }
                    >
                      {record.validationStatus} / {record.normalizationStatus}
                    </Badge>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-ink-muted">Filed Date (ISO)</dt>
                    <dd className="tabular-nums mt-0.5 font-medium text-white">
                      {record.filedDate?.iso ?? 'Unavailable'}
                      {record.filedDate?.wasConverted ? ` (raw: ${record.rawFiled ?? ''})` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">Financial Year</dt>
                    <dd className="tabular-nums mt-0.5 font-medium text-white">
                      {record.financialYear?.label ??
                        (record.derivedFinancialYear
                          ? `${record.derivedFinancialYear.label} (derived)`
                          : 'null')}
                    </dd>
                  </div>
                  {record.monetary.revenue ? (
                    <div>
                      <dt className="text-ink-muted">Normalized Revenue</dt>
                      <dd className="tabular-nums mt-0.5 font-medium text-white">
                        {formatInrCompact(record.monetary.revenue.valueInr)}
                      </dd>
                    </div>
                  ) : null}
                  {record.monetary.profit ? (
                    <div>
                      <dt className="text-ink-muted">Normalized Profit</dt>
                      <dd className="tabular-nums mt-0.5 font-medium text-white">
                        {formatInrCompact(record.monetary.profit.valueInr)}
                      </dd>
                    </div>
                  ) : null}
                  {record.monetary.capitalInr ? (
                    <div>
                      <dt className="text-ink-muted">Capital (INR)</dt>
                      <dd className="tabular-nums mt-0.5 font-medium text-white">
                        {formatInrCompact(record.monetary.capitalInr.valueInr)}
                      </dd>
                    </div>
                  ) : null}
                  {record.monetary.raisedInr ? (
                    <div>
                      <dt className="text-ink-muted">Raised (INR)</dt>
                      <dd className="tabular-nums mt-0.5 font-medium text-white">
                        {formatInrCompact(record.monetary.raisedInr.valueInr)}
                      </dd>
                    </div>
                  ) : null}
                  {record.monetary.amountInr ? (
                    <div>
                      <dt className="text-ink-muted">Loan Amount (INR)</dt>
                      <dd className="tabular-nums mt-0.5 font-medium text-white">
                        {formatInrCompact(record.monetary.amountInr.valueInr)}
                      </dd>
                    </div>
                  ) : null}
                </dl>

                <div>
                  <p className="mb-1 text-[11px] font-medium tracking-wide text-ink-muted uppercase">
                    Original Unmodified JSON
                  </p>
                  <pre className="overflow-x-auto rounded-xl border border-white/10 bg-slate-950/90 p-3 font-mono text-[11px] leading-5 text-emerald-100/90">
                    {JSON.stringify(record.original, null, 2)}
                  </pre>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
