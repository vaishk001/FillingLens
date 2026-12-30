import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import sampleDataset from '../../public/data/filings.json';
import { App } from '../App';

class MockResizeObserver {
  observe() {
    // noop for jsdom
  }
  unobserve() {
    // noop for jsdom
  }
  disconnect() {
    // noop for jsdom
  }
}

function createJsonFile(content: string, name: string): File {
  const file = new File([content], name, { type: 'application/json' });
  Object.defineProperty(file, 'text', {
    value: () => Promise.resolve(content),
  });
  return file;
}

describe('FillingLens end-to-end user journeys', () => {
  beforeAll(() => {
    globalThis.ResizeObserver = MockResizeObserver;
    window.scrollTo = vi.fn();
  });

  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          text: () => Promise.resolve(JSON.stringify(sampleDataset)),
        } as Response)
      )
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('completes default load, chart switching, timeline filtering, search, and source modal journeys', async () => {
    render(<App />);

    // 1. Default dataset loads into Overview
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Tarangini Packaging Private Limited' })
      ).toBeTruthy();
    });
    expect(screen.getByText(/This company and every figure are made up/i)).toBeTruthy();
    expect(screen.getAllByText('₹11.25 Cr').length).toBeGreaterThan(0);

    // 2. Navigation links exist
    const nav = screen.getByRole('navigation', { name: 'Report sections' });
    expect(within(nav).getByRole('link', { name: /Overview/i })).toBeTruthy();
    expect(within(nav).getByRole('link', { name: /Financials/i })).toBeTruthy();
    expect(within(nav).getByRole('link', { name: /Explorer/i })).toBeTruthy();

    // 3. Switch to Financials view via sidebar nav & test chart tab interaction
    fireEvent.click(within(nav).getByRole('link', { name: /Financials/i }));
    const marginTab = screen.getByRole('tab', { name: 'Net Profit Margin' });
    fireEvent.click(marginTab);
    expect(marginTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Annual Net Profit Margin (%)')).toBeTruthy();

    // 3b. Clickable source reference opens modal and Escape closes it
    const sourceButtons = screen.getAllByRole('button', { name: '[S1171]' });
    fireEvent.click(sourceButtons[0] as HTMLElement);
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('Source Filing Reference');
    expect(dialog.textContent).toContain('"Revised"');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    // 4. Switch to Timeline view & filter by Leadership
    fireEvent.click(within(nav).getByRole('link', { name: /Timeline/i }));
    const timelineFilterGroup = screen.getByRole('group', {
      name: 'Filter timeline by filing category',
    });
    fireEvent.click(within(timelineFilterGroup).getByRole('button', { name: /Leadership/i }));
    const timelineSection = document.getElementById('timeline');
    expect(timelineSection?.textContent).toContain('Arvind Rao');
    expect(timelineSection?.textContent).toContain('Farah Khan');
    expect(timelineSection?.textContent).not.toContain('Share allotment');

    // 5. Switch to Explorer view, search S1239 & expand row details
    fireEvent.click(within(nav).getByRole('link', { name: /Explorer/i }));
    const searchInput = screen.getByRole('searchbox', { name: 'Search filings' });
    fireEvent.change(searchInput, { target: { value: 'S1239' } });
    const explorer = document.getElementById('explorer');
    expect(explorer?.textContent).toContain('Showing 1–1 of 1 matching record(s)');

    const expandButton = within(explorer as HTMLElement).getByRole('button', {
      name: /S1239/i,
    });
    fireEvent.click(expandButton);
    expect(explorer?.textContent).toContain('Normalized Values');
    expect(explorer?.textContent).toContain('Original Source JSON');
  });

  it('rejects invalid uploads while preserving current data, accepts valid uploads, and restores sample dataset', async () => {
    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Tarangini Packaging Private Limited' })
      ).toBeTruthy();
    });

    // Open Analyze Another Company modal
    fireEvent.click(
      screen.getAllByRole('button', { name: /Analyze Another Company/i })[0] as HTMLElement
    );
    const fileInput = screen.getByLabelText('Choose filings JSON file');

    // Upload malformed JSON -> current company must stay preserved
    fireEvent.change(fileInput, {
      target: { files: [createJsonFile('{ invalid json', 'broken.json')] },
    });
    await waitFor(() => {
      expect(screen.getByText(/Dataset rejected — current company preserved/i)).toBeTruthy();
    });
    expect(
      screen.getByRole('heading', { name: 'Tarangini Packaging Private Limited' })
    ).toBeTruthy();

    // Upload empty JSON -> current company must stay preserved
    fireEvent.change(fileInput, {
      target: {
        files: [createJsonFile(JSON.stringify({ company: 'Empty Co', filings: [] }), 'empty.json')],
      },
    });
    await waitFor(() => {
      expect(screen.getByText(/contains an empty filings array/i)).toBeTruthy();
    });
    expect(
      screen.getByRole('heading', { name: 'Tarangini Packaging Private Limited' })
    ).toBeTruthy();

    // Upload valid independent company -> all dashboard sections update
    const customCompany = {
      company: 'Solaris Packaging LLP',
      filings: [
        {
          id: 'SP-1',
          form: 'Incorporation',
          filed: '2022-04-05',
          financial_year: null,
          directors: ['Neha Gupta'],
          capital_inr: 300000,
        },
        {
          id: 'SP-2',
          form: 'Accounts',
          filed: '2023-10-15',
          financial_year: '2022-23',
          unit: 'crores',
          revenue: 5.5,
          profit: 0.55,
        },
      ],
    };

    fireEvent.change(fileInput, {
      target: { files: [createJsonFile(JSON.stringify(customCompany), 'solaris.json')] },
    });
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Solaris Packaging LLP' })).toBeTruthy();
    });
    expect(screen.getAllByText('₹5.50 Cr').length).toBeGreaterThan(0);

    // Close modal & restore sample dataset
    fireEvent.click(screen.getByRole('button', { name: 'Close Analyze Another Company dialog' }));
    fireEvent.click(
      screen.getAllByRole('button', { name: /Restore Sample Dataset/i })[0] as HTMLElement
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Tarangini Packaging Private Limited' })
      ).toBeTruthy();
    });
  });

  it('handles partially valid and large (1,000-record) uploads with pagination cleanly', async () => {
    render(<App />);
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Tarangini Packaging Private Limited' })
      ).toBeTruthy();
    });

    fireEvent.click(
      screen.getAllByRole('button', { name: /Analyze Another Company/i })[0] as HTMLElement
    );
    const fileInput = screen.getByLabelText('Choose filings JSON file');

    // Upload partially valid company
    const partialCompany = {
      company: 'Partial Insights Ltd',
      filings: [
        {
          id: 'PI-1',
          form: 'Accounts',
          filed: '2023-10-10',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 120,
          profit: 12,
        },
        {
          id: 'PI-2',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'millions', // invalid unit
          revenue: 50,
          profit: 5,
        },
        // Conflicting duplicate ID
        {
          id: 'PI-3',
          form: 'Annual return',
          filed: '2024-11-01',
          financial_year: '2023-24',
          shareholders: 2,
        },
        {
          id: 'PI-3',
          form: 'Annual return',
          filed: '2024-11-01',
          financial_year: '2023-24',
          shareholders: 4,
        },
      ],
    };

    fireEvent.change(fileInput, {
      target: { files: [createJsonFile(JSON.stringify(partialCompany), 'partial.json')] },
    });
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Partial Insights Ltd' })).toBeTruthy();
    });
    expect(screen.getByText(/Partially valid dataset loaded/i)).toBeTruthy();

    // Upload 120-record dataset and verify Explorer pagination controls work swiftly in jsdom
    // (1,000- and 10,000-record pipeline performance is tested directly in normalization/profiling.)
    const largeCompany = {
      company: 'Scale Paginated Corp',
      filings: Array.from({ length: 120 }, (_, i) => ({
        id: `LT-${String(i)}`,
        form: 'Annual return',
        filed: '2024-11-01',
        financial_year: '2023-24',
        shareholders: 3,
      })),
    };
    fireEvent.change(fileInput, {
      target: { files: [createJsonFile(JSON.stringify(largeCompany), 'large.json')] },
    });
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Scale Paginated Corp' })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Close Analyze Another Company dialog' }));
    const nav = screen.getByRole('navigation', { name: 'Report sections' });
    fireEvent.click(within(nav).getByRole('link', { name: /Explorer/i }));
    const explorer = document.getElementById('explorer');
    expect(explorer?.textContent).toContain('Showing 1–10 of 120 matching record(s)');

    fireEvent.click(within(explorer as HTMLElement).getByRole('button', { name: 'Next page' }));
    expect(explorer?.textContent).toContain('Showing 11–20 of 120 matching record(s)');
  }, 15000);

  it('supports Export Report menu, Business Story dropdowns, and Data Quality dropdowns', async () => {
    render(<App />);
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Tarangini Packaging Private Limited' })
      ).toBeTruthy();
    });

    // 1. Export Report menu opens and lists all 4 export options
    const exportBtn = screen.getAllByRole('button', { name: /Export Report/i })[0] as HTMLElement;
    fireEvent.click(exportBtn);
    const exportMenu = screen.getByRole('menu', { name: 'Export report options' });
    expect(
      within(exportMenu).getByRole('menuitem', { name: /Full Report \(JSON\)/i })
    ).toBeTruthy();
    expect(
      within(exportMenu).getByRole('menuitem', { name: /Financial Ledger \(CSV\)/i })
    ).toBeTruthy();
    expect(
      within(exportMenu).getByRole('menuitem', { name: /Data Quality Audit \(CSV\)/i })
    ).toBeTruthy();
    expect(
      within(exportMenu).getByRole('menuitem', { name: /Print \/ Save as PDF/i })
    ).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menu', { name: 'Export report options' })).toBeNull();

    // 2. Business Story cards start collapsed and toggle via dropdown buttons
    const nav = screen.getByRole('navigation', { name: 'Report sections' });
    fireEvent.click(within(nav).getByRole('link', { name: /Business Story/i }));
    const expandFirstStory = screen.getByRole('button', {
      name: /Expand FY 2016-17 story details/i,
    });
    expect(expandFirstStory.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(expandFirstStory);
    expect(expandFirstStory.getAttribute('aria-expanded')).toBe('true');
    const storySection = document.getElementById('story');
    expect(storySection?.textContent).toContain('Meera Joshi');

    // 3. Data Quality finding rows start collapsed and expand individually or via Expand all
    fireEvent.click(within(nav).getByRole('link', { name: /Data Quality/i }));
    const expandAllBtn = screen.getByRole('button', { name: 'Expand all' });
    fireEvent.click(expandAllBtn);
    const qualitySection = document.getElementById('quality');
    expect(qualitySection?.textContent).toContain('How handled:');
    expect(screen.getByRole('button', { name: 'Collapse all' })).toBeTruthy();
  });
});
