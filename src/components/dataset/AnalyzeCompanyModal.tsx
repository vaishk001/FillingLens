import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Download,
  FileJson2,
  UploadCloud,
  X,
} from 'lucide-react';
import { processDatasetJson } from '../../processing';
import type { ProcessedDatasetResult } from '../../types/normalization';
import { downloadJsonTemplate, getExampleTemplateJson } from '../../utils';
import { Badge } from '../ui/Badge';

export interface AnalyzeCompanyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDatasetLoaded: (result: ProcessedDatasetResult, sourceLabel: string) => void;
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB client-side guard

interface UploadFeedback {
  kind: 'error' | 'warning' | 'success';
  title: string;
  message: string;
  details: string[];
}

export function AnalyzeCompanyModal({
  isOpen,
  onClose,
  onDatasetLoaded,
}: AnalyzeCompanyModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [feedback, setFeedback] = useState<UploadFeedback | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const processUploadedFile = async (file: File) => {
    setIsProcessing(true);
    setFeedback(null);

    if (file.size > MAX_UPLOAD_BYTES) {
      setFeedback({
        kind: 'error',
        title: 'File too large — current company preserved',
        message: `"${file.name}" is ${(file.size / (1024 * 1024)).toFixed(2)} MB, which exceeds the 10 MB client-side limit.`,
        details: ['Split or filter the dataset to keep browser processing responsive.'],
      });
      setIsProcessing(false);
      return;
    }

    if (!file.name.toLowerCase().endsWith('.json') && file.type !== 'application/json') {
      setFeedback({
        kind: 'error',
        title: 'Unsupported file type',
        message: `"${file.name}" is not a JSON file. Your current dataset remains active.`,
        details: ['Please select a valid .json file matching the FillingLens filing format.'],
      });
      setIsProcessing(false);
      return;
    }

    try {
      const rawText = await file.text();
      const result = processDatasetJson(rawText);

      if (!result.validation.rootValid || !result.validation.summary.isUsable) {
        const errorDetails = result.validation.issues
          .filter((issue) => issue.severity === 'error' || issue.severity === 'warning')
          .slice(0, 6)
          .map((issue) =>
            issue.sourceIndex !== null
              ? `[Row ${String(issue.sourceIndex)}] ${issue.message}`
              : issue.message
          );

        setFeedback({
          kind: 'error',
          title: 'Dataset rejected — current company preserved',
          message:
            result.validation.status === 'empty'
              ? `"${file.name}" contains an empty filings array. Your current dataset remains active.`
              : `"${file.name}" did not contain enough valid filings to analyze. Your current dataset remains active.`,
          details:
            errorDetails.length > 0
              ? errorDetails
              : ['Check that the file contains "company" and a non-empty "filings" array.'],
        });
        setIsProcessing(false);
        return;
      }

      onDatasetLoaded(result, file.name);

      if (result.validation.status === 'partial' || result.summary.normalizationIssueCount > 0) {
        setFeedback({
          kind: 'warning',
          title: `Loaded "${result.company ?? file.name}" with warnings`,
          message: `${String(result.summary.fullyUsableRecordCount)} of ${String(result.summary.totalRecords)} record(s) normalized cleanly. Review Data Quality and Explorer for details.`,
          details: [
            `Validation errors: ${String(result.summary.validationErrorCount)}`,
            `Normalization issues: ${String(result.summary.normalizationIssueCount)}`,
          ],
        });
      } else {
        setFeedback({
          kind: 'success',
          title: `Loaded "${result.company ?? file.name}"`,
          message: `All ${String(result.summary.totalRecords)} filings validated and processed locally in your browser.`,
          details: [],
        });
      }
    } catch (error) {
      setFeedback({
        kind: 'error',
        title: 'Unable to read file — current company preserved',
        message: error instanceof Error ? error.message : 'Unexpected file read error.',
        details: [],
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void processUploadedFile(file);
    }
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) {
      void processUploadedFile(file);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="analyze-company-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-primary/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-border-subtle bg-white shadow-xl sm:rounded-2xl"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
          <div>
            <h3
              id="analyze-company-title"
              className="text-base font-semibold tracking-tight text-ink-primary"
            >
              Analyze Another Company
            </h3>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Processed 100% locally in your browser. No files are uploaded to any server.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Analyze Another Company dialog"
            className="cursor-pointer rounded-lg p-1.5 text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto px-5 py-5">
          {/* Drag and Drop Zone */}
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => {
              setIsDragging(false);
            }}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
              isDragging
                ? 'border-brand-600 bg-brand-50'
                : 'border-border-strong bg-surface-canvas hover:border-brand-500'
            }`}
          >
            <UploadCloud className="h-9 w-9 text-brand-700" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-ink-primary">
              {isProcessing
                ? 'Validating and normalizing locally…'
                : 'Drop a compatible filings .json file here'}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              If validation fails, your current company dataset remains safely intact.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileInput}
              className="sr-only"
              aria-label="Choose filings JSON file"
            />
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-brand-700 bg-brand-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-brand-800 disabled:opacity-50"
            >
              <FileJson2 className="h-3.5 w-3.5" aria-hidden="true" />
              Select JSON File
            </button>
          </div>

          {/* Validation Feedback */}
          {feedback ? (
            <div
              role="status"
              className={`rounded-xl border p-4 text-xs leading-5 ${
                feedback.kind === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-950'
                  : feedback.kind === 'warning'
                    ? 'border-amber-300 bg-amber-50 text-amber-950'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-950'
              }`}
            >
              <div className="flex items-start gap-2">
                {feedback.kind === 'success' ? (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      feedback.kind === 'error' ? 'text-rose-700' : 'text-amber-700'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0">
                  <p className="font-semibold">{feedback.title}</p>
                  <p className="mt-0.5">{feedback.message}</p>
                  {feedback.details.length > 0 ? (
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-4 font-mono text-[11px]">
                      {feedback.details.map((detail) => (
                        <li key={detail}>{detail}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {/* Upload Instructions + Template Download */}
          <div className="rounded-xl border border-border-subtle bg-surface-subtle/50 p-4 text-xs">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-ink-primary">Quick Upload Instructions</p>
                <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-ink-secondary">
                  <li>
                    Include root keys <code className="font-mono text-brand-800">company</code> and{' '}
                    <code className="font-mono text-brand-800">filings[]</code>.
                  </li>
                  <li>
                    Supported units: <code className="font-mono">rupees</code>,{' '}
                    <code className="font-mono">lakhs</code>, or{' '}
                    <code className="font-mono">crores</code>.
                  </li>
                  <li>
                    Supported dates: <code className="font-mono">YYYY-MM-DD</code> or{' '}
                    <code className="font-mono">DD/MM/YYYY</code>.
                  </li>
                </ol>
              </div>
              <button
                type="button"
                onClick={() => {
                  downloadJsonTemplate();
                }}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border-strong bg-white px-3 py-2 text-xs font-medium text-ink-primary transition-colors hover:bg-brand-50 hover:text-brand-800"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download JSON Template
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {[
                'Incorporation',
                'Accounts',
                'Annual return',
                'Share allotment',
                'Loan registered',
                'Loan repaid',
                'Director left',
                'Director joined',
              ].map((form) => (
                <Badge key={form} variant="info">
                  {form}
                </Badge>
              ))}
            </div>

            <details className="group mt-3">
              <summary className="inline-flex cursor-pointer list-none items-center gap-1 font-medium text-brand-800 hover:text-brand-950">
                <ChevronDown
                  className="h-3.5 w-3.5 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
                View compatible example JSON structure
              </summary>
              <pre className="mt-2 max-h-56 overflow-auto rounded-lg border border-border-subtle bg-white p-3 font-mono text-[11px] leading-5 text-ink-primary">
                {getExampleTemplateJson()}
              </pre>
            </details>
          </div>
        </div>
      </div>
    </div>
  );
}
