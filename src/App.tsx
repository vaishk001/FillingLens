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
    setActiveSection('overview');
    void loadDefaultDataset();
  };

  const qualityAlertCount = dataset?.dataQuality.summary.needsVerificationCount ?? 0;

  return (
    <div className="relative min-h-screen overflow-x-clip text-ink-primary lg:flex">
      {/* Subtle Ambient Floating Dark Glow Orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="animate-orb absolute -top-28 -left-20 h-[28rem] w-[28rem] rounded-full bg-emerald-500/12 blur-[100px]" />
        <div className="animate-orb-delayed absolute top-1/4 -right-24 h-[30rem] w-[30rem] rounded-full bg-indigo-500/14 blur-[110px]" />
        <div className="animate-orb absolute -bottom-24 left-1/3 h-96 w-96 rounded-full bg-amber-500/10 blur-[110px]" />
      </div>

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-emerald-500 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-slate-950 focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Mobile Top Bar (hidden on lg+) */}
      <Header
        datasetLabel={datasetLabel}
        isCustomDataset={isCustomDataset}
        dataset={dataset}
        onOpenAnalyzeModal={() => {
          setIsAnalyzeModalOpen(true);
        }}
        onResetDemo={handleResetDemo}
      />

      {/* Frosted Glass Workspace Navigation */}
      <SectionNav
        activeSection={activeSection}
        onSelect={setActiveSection}
        qualityAlertCount={qualityAlertCount}
        company={dataset?.company ?? null}
        datasetLabel={datasetLabel}
        isCustomDataset={isCustomDataset}
        activeCount={dataset?.summary.activeRecordCount}
        totalCount={dataset?.summary.totalRecords}
        dataset={dataset}
        onOpenAnalyzeModal={() => {
          setIsAnalyzeModalOpen(true);
        }}
        onRestoreSample={handleResetDemo}
      />

      {/* Main Dedicated Section View Canvas */}
      <div className="flex min-w-0 flex-1 flex-col">
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none sm:px-7 sm:py-8 lg:px-10"
        >
          {isLoading ? (
            <div
              className="glass-panel animate-pulse space-y-6 rounded-2xl p-6 sm:p-8"
              aria-busy="true"
              aria-label="Loading filings dataset"
            >
              <div className="h-4 w-36 rounded bg-brand-100" />
              <div className="h-9 w-80 max-w-full rounded bg-surface-subtle" />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="h-28 rounded-xl bg-surface-subtle" />
                <div className="h-28 rounded-xl bg-surface-subtle" />
                <div className="h-28 rounded-xl bg-surface-subtle" />
                <div className="h-28 rounded-xl bg-surface-subtle" />
              </div>
            </div>
          ) : loadError ? (
            <div className="glass-panel flex flex-col gap-3 rounded-2xl border-l-4 border-l-amber-400 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-300"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="text-sm font-semibold text-amber-200">Dataset load error</h2>
                  <p className="mt-1 text-xs leading-5 text-amber-100/90">{loadError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleResetDemo}
                className="shrink-0 cursor-pointer rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/25"
              >
                Retry Sample Dataset
              </button>
            </div>
          ) : dataset ? (
            <div className="space-y-6">
              <DatasetStatusBanner
                dataset={dataset}
                onOpenAnalyzeModal={() => {
                  setIsAnalyzeModalOpen(true);
                }}
              />

              {/* Discrete Animated Section Views driven by Sidebar */}
              <div key={activeSection} className="animate-view-in">
                {activeSection === 'overview' ? (
                  <CompanyOverview
                    dataset={dataset}
                    onSelectSource={setSelectedFilingId}
                    onNavigate={setActiveSection}
                  />
                ) : activeSection === 'financials' ? (
                  <FinancialsSection
                    analytics={dataset.analytics}
                    onSelectSource={setSelectedFilingId}
                  />
                ) : activeSection === 'story' ? (
                  <BusinessStorySection
                    story={dataset.story}
                    onSelectSource={setSelectedFilingId}
                  />
                ) : activeSection === 'timeline' ? (
                  <TimelineSection
                    timeline={dataset.timeline}
                    revisionHistory={dataset.revisionHistory}
                    onSelectSource={setSelectedFilingId}
                  />
                ) : activeSection === 'quality' ? (
                  <DataQualitySection
                    dataQuality={dataset.dataQuality}
                    onSelectSource={setSelectedFilingId}
                  />
                ) : (
                  <FilingExplorerSection dataset={dataset} />
                )}
              </div>
            </div>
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
