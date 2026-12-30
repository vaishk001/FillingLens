/**
 * Reusable generic JSON template illustrating all eight supported filing types.
 * Uses fictional placeholder values with zero company-specific dependencies.
 */
export const EXAMPLE_FILINGS_TEMPLATE = {
  note: 'Replace this sample structure with your own compatible corporate filings JSON.',
  company: 'Example Manufacturing Private Limited',
  filings: [
    {
      id: 'EX-001',
      form: 'Incorporation',
      filed: '2021-04-12',
      financial_year: null,
      directors: ['Director One', 'Director Two'],
      capital_inr: 100000,
    },
    {
      id: 'EX-002',
      form: 'Accounts',
      filed: '2022-10-25',
      financial_year: '2021-22',
      unit: 'lakhs',
      revenue: 85.4,
      profit: 6.2,
    },
    {
      id: 'EX-003',
      form: 'Annual return',
      filed: '2022-11-24',
      financial_year: '2021-22',
      shareholders: 2,
    },
    {
      id: 'EX-004',
      form: 'Share allotment',
      filed: '2023-02-10',
      financial_year: null,
      shares: 5000,
      raised_inr: 1500000,
    },
    {
      id: 'EX-005',
      form: 'Loan registered',
      filed: '2023-05-15',
      financial_year: null,
      lender: 'Example Bank',
      amount_inr: 2500000,
    },
    {
      id: 'EX-006',
      form: 'Director left',
      filed: '2023-08-01',
      financial_year: null,
      name: 'Director Two',
    },
    {
      id: 'EX-007',
      form: 'Director joined',
      filed: '2023-08-01',
      financial_year: null,
      name: 'Director Three',
    },
    {
      id: 'EX-008',
      form: 'Loan repaid',
      filed: '2024-03-20',
      financial_year: null,
      lender: 'Example Bank',
      amount_inr: 2500000,
    },
    {
      id: 'EX-009',
      form: 'Accounts',
      filed: '2024-10-28',
      financial_year: '2023-24',
      unit: 'crores',
      revenue: 2.15,
      profit: 0.24,
      note: 'Revised',
    },
  ],
} as const;

export function getExampleTemplateJson(): string {
  return JSON.stringify(EXAMPLE_FILINGS_TEMPLATE, null, 2);
}

export function downloadJsonTemplate(filename = 'fillinglens-template.json'): void {
  const blob = new Blob([getExampleTemplateJson()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
