import type { ProcessedDatasetResult } from '../types/normalization';

function slugifyCompanyName(company: string | null): string {
  const base = (company ?? 'company')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base.length > 0 ? base : 'company';
}

function escapeCsvCell(value: unknown): string {
  const raw =
    value === null || value === undefined
      ? ''
      : typeof value === 'string'
        ? value
        : typeof value === 'number' || typeof value === 'boolean'
          ? String(value)
          : JSON.stringify(value);

  // Guard against CSV formula injection in spreadsheet tools
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function buildExportReportPayload(dataset: ProcessedDatasetResult) {
  return {
    exportedAt: new Date().toISOString(),
    generator: 'FillingLens (100% client-side)',
    company: dataset.company,
    note: dataset.note,
    summary: dataset.summary,
    analytics: dataset.analytics,
    story: dataset.story,
    timeline: dataset.timeline,
    dataQuality: dataset.dataQuality,
    revisionHistory: dataset.revisionHistory,
    resolutions: dataset.resolutions,
  };
}

export function exportReportJson(dataset: ProcessedDatasetResult): void {
  const slug = slugifyCompanyName(dataset.company);
  const payload = buildExportReportPayload(dataset);
  triggerDownload(
    JSON.stringify(payload, null, 2),
    `${slug}-fillinglens-report.json`,
    'application/json'
  );
}

export function exportFinancialLedgerCsv(dataset: ProcessedDatasetResult): void {
  const slug = slugifyCompanyName(dataset.company);
  const headers = [
    'Financial Year',
    'Status',
    'Revenue (INR)',
    'Profit (INR)',
    'Profit Margin (%)',
    'YoY Revenue Growth (%)',
    'YoY Profit Growth (%)',
    'Flagged For Review',
    'Source Filing ID',
    'Was Revised',
  ];

  const rows = dataset.analytics.timeline.map((point) =>
    [
      point.financialYear,
      point.status,
      point.revenueInr,
      point.profitInr,
      point.profitMarginPct !== null ? point.profitMarginPct.toFixed(2) : '',
      point.yoyRevenueGrowthPct !== null ? point.yoyRevenueGrowthPct.toFixed(2) : '',
      point.yoyProfitGrowthPct !== null ? point.yoyProfitGrowthPct.toFixed(2) : '',
      point.hasAnomalyWarning ? 'Yes' : 'No',
      point.source?.filingId ?? '',
      point.source?.wasRevised ? 'Yes' : 'No',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const csv = [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
  triggerDownload(csv, `${slug}-financial-ledger.csv`, 'text/csv;charset=utf-8');
}

export function exportDataQualityCsv(dataset: ProcessedDatasetResult): void {
  const slug = slugifyCompanyName(dataset.company);
  const headers = [
    'ID',
    'Status',
    'Code',
    'Financial Year',
    'Title',
    'Explanation',
    'Handling Decision',
    'Filing IDs',
  ];

  const rows = dataset.dataQuality.findings.map((finding) =>
    [
      finding.id,
      finding.status,
      finding.code,
      finding.financialYear ?? '',
      finding.title,
      finding.explanation,
      finding.handlingDecision,
      finding.filingIds.join('; '),
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const csv = [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
  triggerDownload(csv, `${slug}-data-quality-audit.csv`, 'text/csv;charset=utf-8');
}

export function printCurrentReport(): void {
  window.print();
}
