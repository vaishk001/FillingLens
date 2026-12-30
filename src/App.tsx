import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import {
  AnalyzeCompanyModal,
  BusinessStorySection,
  CompanyOverview,
  DataQualitySection,
  DatasetStatusBanner,
  FilingExplorerSection,
  FinancialsSection,
  Footer,
  Header,
  SectionNav,
  SourceRecordModal,
  TimelineSection,
  type NavSectionId,
} from './components';
import { processDatasetJson } from './processing';
import type { ProcessedDatasetResult } from './types/normalization';

const DEFAULT_DATASET_URL = '/data/filings.json';
const DEFAULT_DATASET_LABEL = 'Demo: filings.json';

export function App() {
  const [dataset, setDataset] = useState<ProcessedDatasetResult | null>(null);
  const [datasetLabel, setDatasetLabel] = useState<string>(DEFAULT_DATASET_LABEL);
  const [isCustomDataset, setIsCustomDataset] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeSection, setActiveSection] = useState<NavSectionId>('overview');
  const [selectedFilingId, setSelectedFilingId] = useState<string | null>(null);
  const [isAnalyzeModalOpen, setIsAnalyzeModalOpen] = useState<boolean>(false);

  const loadDefaultDataset = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await fetch(DEFAULT_DATASET_URL);
      if (!response.ok) {
        throw new Error(`Failed to fetch default dataset (HTTP ${String(response.status)}).`);
      }
      const rawJson = await response.text();
      setDataset(processDatasetJson(rawJson));
      setDatasetLabel(DEFAULT_DATASET_LABEL);
      setIsCustomDataset(false);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'Unable to load the default filings dataset.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch(DEFAULT_DATASET_URL)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Failed to fetch default dataset (HTTP ${String(response.status)}).`);
        }
        return response.text();
      })
      .then((rawJson) => {
        if (cancelled) return;
        setDataset(processDatasetJson(rawJson));
        setDatasetLabel(DEFAULT_DATASET_LABEL);
        setIsCustomDataset(false);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error ? error.message : 'Unable to load the default filings dataset.'
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!dataset) return;
    const sectionIds: NavSectionId[] = [
      'overview',
      'financials',
      'story',
      'timeline',
      'quality',
      'explorer',
    ];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0 || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) {
          setActiveSection(visible.target.id as NavSectionId);
        }
      },
      { rootMargin: '-18% 0px -65% 0px', threshold: [0.1, 0.35, 0.6] }
    );

    for (const el of elements) {
      observer.observe(el);
    }
    return () => {
      observer.disconnect();
    };
  }, [dataset]);

  const handleDatasetLoaded = (result: ProcessedDatasetResult, sourceLabel: string) => {
    setDataset(result);
    setDatasetLabel(sourceLabel);
    setIsCustomDataset(true);
    setLoadError(null);
    setSelectedFilingId(null);
    setActiveSection('overview');
  };

  const handleResetDemo = () => {
    setSelectedFilingId(null);
    void loadDefaultDataset();
  };

  const qualityAlertCount = dataset?.dataQuality.summary.needsVerificationCount ?? 0;

  return (
    <div className="min-h-screen overflow-x-clip bg-surface-canvas text-ink-primary lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-brand-700 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Mobile Top Bar (hidden on lg+) */}
      <Header
        datasetLabel={datasetLabel}
        isCustomDataset={isCustomDataset}
        onOpenAnalyzeModal={() => {
          setIsAnalyzeModalOpen(true);
        }}
        onResetDemo={handleResetDemo}
      />

      {/* Responsive Workspace Navigation (sticky tabs on mobile, left sidebar on lg+) */}
      <SectionNav
        activeSection={activeSection}
        onSelect={setActiveSection}
        qualityAlertCount={qualityAlertCount}
        company={dataset?.company ?? null}
        datasetLabel={datasetLabel}
        isCustomDataset={isCustomDataset}
        activeCount={dataset?.summary.activeRecordCount}
        totalCount={dataset?.summary.totalRecords}
        onOpenAnalyzeModal={() => {
          setIsAnalyzeModalOpen(true);
        }}
        onRestoreSample={handleResetDemo}
      />

      {/* Main Clean White Workspace Canvas */}
      <div className="flex min-w-0 flex-1 flex-col">
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-5xl flex-1 space-y-12 px-4 py-7 outline-none sm:px-8 sm:py-10 lg:px-12"
        >
          {isLoading ? (
            <div
              className="animate-pulse space-y-6"
              aria-busy="true"
              aria-label="Loading filings dataset"
            >
              <div className="h-4 w-36 rounded bg-surface-subtle" />
              <div className="h-9 w-80 max-w-full rounded bg-surface-subtle" />
              <div className="grid gap-4 border-y border-border-subtle py-5 sm:grid-cols-4">
                <div className="h-16 rounded bg-surface-subtle" />
                <div className="h-16 rounded bg-surface-subtle" />
                <div className="h-16 rounded bg-surface-subtle" />
                <div className="h-16 rounded bg-surface-subtle" />
              </div>
            </div>
          ) : loadError ? (
            <div className="flex flex-col gap-3 border-l-[3px] border-l-amber-500 bg-amber-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-800"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="text-sm font-semibold text-amber-950">Dataset load error</h2>
                  <p className="mt-1 text-xs leading-5 text-amber-900">{loadError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleResetDemo}
                className="shrink-0 cursor-pointer rounded-md border border-amber-400 bg-white px-3 py-1.5 text-xs font-medium text-amber-950 transition-colors hover:bg-amber-100"
              >
                Retry Sample Dataset
              </button>
            </div>
          ) : dataset ? (
            <>
              <DatasetStatusBanner
                dataset={dataset}
                onOpenAnalyzeModal={() => {
                  setIsAnalyzeModalOpen(true);
                }}
              />

              <CompanyOverview dataset={dataset} onSelectSource={setSelectedFilingId} />

              <FinancialsSection
                analytics={dataset.analytics}
                onSelectSource={setSelectedFilingId}
              />

              <BusinessStorySection story={dataset.story} onSelectSource={setSelectedFilingId} />

              <TimelineSection
                timeline={dataset.timeline}
                revisionHistory={dataset.revisionHistory}
                onSelectSource={setSelectedFilingId}
              />

              <DataQualitySection
                dataQuality={dataset.dataQuality}
                onSelectSource={setSelectedFilingId}
              />

              <FilingExplorerSection dataset={dataset} />
            </>
          ) : null}
        </main>

        <Footer company={dataset?.company ?? null} />
      </div>

      <SourceRecordModal
        records={dataset?.records ?? []}
        filingId={selectedFilingId}
        onClose={() => {
          setSelectedFilingId(null);
        }}
      />

      <AnalyzeCompanyModal
        isOpen={isAnalyzeModalOpen}
        onClose={() => {
          setIsAnalyzeModalOpen(false);
        }}
        onDatasetLoaded={handleDatasetLoaded}
      />
    </div>
  );
}
