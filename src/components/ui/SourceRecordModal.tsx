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
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-primary/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-border-subtle bg-white shadow-xl sm:rounded-2xl"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
          <div className="flex items-center gap-2">
            <h3
              id="source-inspector-title"
              className="text-sm font-semibold tracking-tight text-ink-primary"
            >
              Source Filing Reference
            </h3>
            <Badge variant="source">[{filingId}]</Badge>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close source filing inspector"
            className="cursor-pointer rounded-lg p-1.5 text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          {matching.length === 0 ? (
            <p className="text-sm text-ink-secondary">
              No source records found matching filing ID <strong>{filingId}</strong>.
            </p>
          ) : (
            matching.map((record) => (
              <div
                key={`${String(record.sourceIndex)}-${filingId}`}
                className="space-y-3 rounded-xl border border-border-subtle bg-surface-subtle/40 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink-primary">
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
                    <dd className="tabular-nums mt-0.5 font-medium text-ink-primary">
                      {record.filedDate?.iso ?? 'Unavailable'}
                      {record.filedDate?.wasConverted ? ` (raw: ${record.rawFiled ?? ''})` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">Financial Year</dt>
                    <dd className="tabular-nums mt-0.5 font-medium text-ink-primary">
                      {record.financialYear?.label ??
                        (record.derivedFinancialYear
                          ? `${record.derivedFinancialYear.label} (derived)`
                          : 'null')}
                    </dd>
                  </div>
                  {record.monetary.revenue ? (
                    <div>
                      <dt className="text-ink-muted">Normalized Revenue</dt>
                      <dd className="tabular-nums mt-0.5 font-medium text-ink-primary">
                        {formatInrCompact(record.monetary.revenue.valueInr)}
                      </dd>
                    </div>
                  ) : null}
                  {record.monetary.profit ? (
                    <div>
                      <dt className="text-ink-muted">Normalized Profit</dt>
                      <dd className="tabular-nums mt-0.5 font-medium text-ink-primary">
                        {formatInrCompact(record.monetary.profit.valueInr)}
                      </dd>
                    </div>
                  ) : null}
                  {record.monetary.capitalInr ? (
                    <div>
                      <dt className="text-ink-muted">Capital (INR)</dt>
                      <dd className="tabular-nums mt-0.5 font-medium text-ink-primary">
                        {formatInrCompact(record.monetary.capitalInr.valueInr)}
                      </dd>
                    </div>
                  ) : null}
                  {record.monetary.raisedInr ? (
                    <div>
                      <dt className="text-ink-muted">Raised (INR)</dt>
                      <dd className="tabular-nums mt-0.5 font-medium text-ink-primary">
                        {formatInrCompact(record.monetary.raisedInr.valueInr)}
                      </dd>
                    </div>
                  ) : null}
                  {record.monetary.amountInr ? (
                    <div>
                      <dt className="text-ink-muted">Loan Amount (INR)</dt>
                      <dd className="tabular-nums mt-0.5 font-medium text-ink-primary">
                        {formatInrCompact(record.monetary.amountInr.valueInr)}
                      </dd>
                    </div>
                  ) : null}
                </dl>

                <div>
                  <p className="mb-1 text-[11px] font-medium tracking-wide text-ink-muted uppercase">
                    Original Unmodified JSON
                  </p>
                  <pre className="overflow-x-auto rounded-lg border border-border-subtle bg-white p-3 font-mono text-[11px] leading-5 text-ink-primary">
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
