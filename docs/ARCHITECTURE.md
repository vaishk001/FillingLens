# FillingLens — Architecture

## 1. Design Principles

1. **Company-agnostic pipeline**: Every domain module operates on generic corporate filing schemas—never on hardcoded company names, filing IDs, or financial figures.
2. **Immutable raw truth**: Source objects are never mutated. Raw values (`rawFiled`, `rawFinancialYear`, `originalUnit`, `originalValue`, `original`, `sourceIndex`) remain attached alongside normalized fields.
3. **Fail-loud, never silently fix**: Unambiguous format differences (`DD/MM/YYYY` → `YYYY-MM-DD`, `rupees`/`lakhs`/`crores` → INR) are normalized and logged. Uncertain or contradictory facts are flagged `needs_verification` and kept as-reported.
4. **Pure core, thin React UI**: Validation, normalization, deduplication, revision resolution, data quality, analytics, storytelling, and formatters are pure TypeScript functions with zero React dependencies.
5. **100% client-side**: All parsing, validation, analysis, and rendering execute inside browser memory. Only `/data/filings.json` (local static asset) is fetched.

## 2. Actual Data Pipeline

```mermaid
flowchart LR
    A["Raw JSON\n(default or uploaded)"] --> B["Validation\n(Zod v4 + partial)"]
    B --> C["Normalization\n(dates, INR, Indian FY)"]
    C --> D["Deduplication &\nRevision Resolution"]
    D --> E["Data Quality Engine\n(gaps, anomalies, FIFO loans)"]
    E --> F["Financial Analytics\n(margins, YoY, coverage, trends)"]
    F --> G["Timeline & Storytelling\n(60s summary, year chapters)"]
    G --> H["React + Recharts UI\n(6 sections + source modal)"]
```

All core stages are orchestrated through one entry point: `processDataset(input, dataQualityOptions?)` and `processDatasetJson(rawJson, dataQualityOptions?)` in [src/processing/processDataset.ts](file:///d:/Program%20Files/FillingLens/src/processing/processDataset.ts).

## 3. Actual Module Layout & Responsibilities

```text
FillingLens/
├── public/data/filings.json             # Unmodified demonstration dataset
├── ai-chats/                            # Directory for genuine exported AI chats
├── docs/                                # REQUIREMENTS, ARCHITECTURE, DATA_QUALITY, DECISIONS
└── src/
    ├── types/                           # Shared TypeScript contracts (validation, normalization, processing, intelligence, analytics, storytelling)
    ├── validation/
    │   ├── schemas.ts                   # Strict Zod v4 schemas for all 8 filing types (z.looseObject, zero coercion)
    │   └── validateDataset.ts           # Partial validation, prototype-pollution key guard, sourceIndex preservation
    ├── normalization/
    │   ├── normalizeDate.ts             # YYYY-MM-DD & DD/MM/YYYY with leap-year validation
    │   ├── normalizeFinancialYear.ts    # Consecutive FY validation, century rollover, Indian Apr–Mar derivation
    │   └── normalizeMoney.ts            # Decimal-shift INR scaling (rupees/lakhs/crores) + native INR preservation
    ├── processing/
    │   ├── deduplicateFilings.ts        # Semantic fingerprinting; conflicting IDs excluded, never guessed
    │   ├── resolveRevisions.ts          # Latest explicit non-negated revision; preserves superseded & ambiguous accounts
    │   └── processDataset.ts            # Unified pipeline returning ProcessedDatasetResult
    ├── intelligence/
    │   └── analyzeDataQuality.ts        # Missing FYs, extreme YoY, ~100× unit mismatch, FIFO loan chronology, Phase 2 issues
    ├── analytics/
    │   └── computeFinancialAnalytics.ts # Valid-only Accounts timeline, explicit gaps, YoY, margins, coverage, scoped FY warnings
    ├── storytelling/
    │   └── buildCompanyStory.ts         # Deterministic 60s overview, annual chapters, sorted timeline
    ├── utils/
    │   ├── formatters.ts                # formatInrCompact (₹ Cr/L/en-IN) & formatSignedPct
    │   └── datasetTemplate.ts           # Generic 8-form example JSON template + Blob download
    ├── components/
    │   ├── ui/                          # Badge, Card, MetricCard, SectionHeading, SourceRecordModal
    │   ├── layout/                      # Header, SectionNav, Footer
    │   ├── dataset/                     # AnalyzeCompanyModal (10 MB guard, drag-and-drop), DatasetControlBar, DatasetStatusBanner
    │   ├── overview/                    # CompanyOverview (KPIs, 60s summary, year status strip)
    │   ├── financials/                  # FinancialsSection (Recharts bars/line, custom tooltip, sr-only summary, table)
    │   ├── story/                       # BusinessStorySection (year-by-year chapters + clickable source chips)
    │   ├── timeline/                    # TimelineSection (category filters, Filed Date vs FY badges, revision badges)
    │   ├── quality/                     # DataQualitySection (filter cards, handling decisions, expandable evidence)
    │   └── explorer/                    # FilingExplorerSection (pre-indexed search, multi-facet filters, pagination)
    ├── tests/                           # 9 Vitest suites (46 tests covering all layers + UI journeys)
    └── App.tsx                          # Unified state, /data/filings.json loader, scroll-sync nav, modals
```

## 4. Source Traceability Model

- Every raw entry receives a permanent zero-based `sourceIndex` during validation and retains `original` (unmodified reference) and `additionalFields` (null-prototype object excluding `__proto__`, `constructor`, `prototype`).
- `deduplicateFilings` and `resolveRevisions` never delete from `records`; they produce separate views (`activeRecords`, `removedDuplicates`, `conflictingDuplicates`, `supersededAccounts`, `ambiguousAccounts`, `revisionHistory`).
- Every KPI card, chart tooltip, table row, story chapter, timeline event, and data-quality finding links back to `[filingId]`, opening `SourceRecordModal` to display normalized values alongside the original JSON.
- Analytics warnings are scoped strictly by `financialYear` and financial-account finding codes, preventing neighbor bleed-through and keeping valid governance events clean on the timeline.

## 5. Client-Side Security & Performance Characteristics

- **Security**: Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or external network calls; `0` production vulnerabilities (`npm audit --omit=dev`); `10 MB` upload size limit prior to reading; prototype-pollution key filtering on extra JSON fields.
- **Performance**: Valid records copy known fields directly after `schema.safeParse` succeeds (avoiding double field validation). `FilingExplorerSection` builds a memoized lowercase `searchIndex` (`Map<number, string>`) once per dataset—measured `0.34 ms` lookup at `1,000` filings and `4.35 ms` at `10,000` filings—and paginates rows (`10` / `25` / `50`).

## 6. Known Limitations

- **Indian Financial Year**: `deriveIndianFinancialYear` uses April 1 – March 31 for event filings with `financial_year: null`.
- **Implicit currency**: INR is inferred from `*_inr` fields and `rupees` / `lakhs` / `crores` labels when no root `currency` key is present.
- **JavaScript numeric precision**: Amounts use IEEE-754 `number` (`±Number.MAX_SAFE_INTEGER`); scaling beyond safe bounds is rejected with `UNSAFE_MONETARY_CALCULATION`.
- **Ambiguous slash dates**: `DD/MM/YYYY` inputs where both parts are `<= 12` are parsed explicitly as `DD/MM/YYYY` and logged with `DATE_FORMAT_NORMALIZED`.
- **Unsupported filing types**: Preserved via partial validation with `UNSUPPORTED_FILING_TYPE` and extra keys in `additionalFields` without emitting redundant `ADDITIONAL_FILING_FIELD` issues.
- **Annual returns gaps**: Missing annual returns across intermediate years are documented in `docs/DATA_QUALITY.md` rather than emitted as a separate automated finding.
- **Chunk size**: Vite emits a standard `>500 kB` informational bundle notice due to Recharts.
