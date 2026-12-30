import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import {
  AnalyzeCompanyModal,
  BusinessStorySection,
  Card,
  CompanyOverview,
  DataQualitySection,
  DatasetControlBar,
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
      { rootMargin: '-20% 0px -65% 0px', threshold: [0.1, 0.35, 0.6] }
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
    <div className="flex min-h-screen flex-col overflow-x-clip bg-surface-canvas text-ink-primary">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-brand-700 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Header
        datasetLabel={datasetLabel}
        isCustomDataset={isCustomDataset}
        onOpenAnalyzeModal={() => {
          setIsAnalyzeModalOpen(true);
        }}
        onResetDemo={handleResetDemo}
      />

      <SectionNav
        activeSection={activeSection}
        onSelect={setActiveSection}
        qualityAlertCount={qualityAlertCount}
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-3 py-6 outline-none sm:px-6 sm:py-8"
      >
        {isLoading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading filings dataset">
            <Card className="animate-pulse p-5">
              <div className="h-4 w-48 rounded bg-surface-subtle" />
              <div className="mt-3 h-7 w-72 max-w-full rounded bg-surface-subtle" />
              <div className="mt-4 grid gap-3 sm:grid-cols-4">
                <div className="h-20 rounded-lg bg-surface-subtle" />
                <div className="h-20 rounded-lg bg-surface-subtle" />
                <div className="h-20 rounded-lg bg-surface-subtle" />
                <div className="h-20 rounded-lg bg-surface-subtle" />
              </div>
            </Card>
          </div>
        ) : loadError ? (
          <Card className="flex flex-col gap-3 border-amber-300 bg-amber-50 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-amber-950">Dataset load error</h2>
                <p className="mt-1 text-xs leading-5 text-amber-900">{loadError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResetDemo}
              className="shrink-0 cursor-pointer rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-medium text-amber-950 transition-colors hover:bg-amber-100"
            >
              Retry Sample Dataset
            </button>
          </Card>
        ) : dataset ? (
          <>
            <DatasetControlBar
              company={dataset.company}
              sourceLabel={datasetLabel}
              isCustomDataset={isCustomDataset}
              activeCount={dataset.summary.activeRecordCount}
              totalCount={dataset.summary.totalRecords}
              onOpenAnalyzeModal={() => {
                setIsAnalyzeModalOpen(true);
              }}
              onRestoreSample={handleResetDemo}
            />

            <DatasetStatusBanner
              dataset={dataset}
              onOpenAnalyzeModal={() => {
                setIsAnalyzeModalOpen(true);
              }}
            />

            <CompanyOverview dataset={dataset} onSelectSource={setSelectedFilingId} />

            <FinancialsSection analytics={dataset.analytics} onSelectSource={setSelectedFilingId} />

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
