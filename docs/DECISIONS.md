# FillingLens — Architecture Decision Records (ADRs)

## ADR-001: 100% Client-Side Execution (No Backend, DB, Auth, or External AI API)

- **Status**: Implemented
- **Decision**: Execute all validation, normalization, deduplication, revision resolution, anomaly detection, analytics, and storytelling locally in the browser.
- **Rationale**: Protects uploaded company JSON privacy, eliminates server setup, and guarantees deterministic, auditable financial outputs.
- **Trade-off**: Cannot cross-check filings against live external MCA registries; suspected errors must be flagged for human verification rather than confirmed externally.

## ADR-002: Pure Domain Modules Orchestrated by `processDataset`

- **Status**: Implemented
- **Decision**: Separate `validation`, `normalization`, `processing`, `intelligence`, `analytics`, `storytelling`, and `utils` from React components, orchestrated by `src/processing/processDataset.ts`.
- **Rationale**: Allows unit testing every layer without DOM rendering (`46` Vitest tests) and keeps financial logic reusable outside React.
- **Trade-off**: Slightly more type definitions and module boundaries than colocating logic inside components.

## ADR-003: Never Silently Correct Uncertain Financial Data

- **Status**: Implemented
- **Decision**: Normalize only unambiguous formats (`DD/MM/YYYY` → `YYYY-MM-DD`, `rupees`/`lakhs`/`crores` → INR). Preserve suspicious values (`S1239` in `lakhs`) and contradictory dates (`S1102`/`S1190`) as reported, flagged `needs_verification`.
- **Rationale**: Silently rewriting an uncertain figure destroys auditability and can misrepresent a real business downturn.
- **Alternative Rejected**: Automatically rewriting `S1239` from `lakhs` to `crores` based on neighbor ratios.

## ADR-004: Explicit `null` Gaps & Broken Trend Lines

- **Status**: Implemented
- **Decision**: Emit explicit `missing` / `unresolved` gap points (`revenueInr: null`, `profitInr: null`), block 1-year YoY calculations across gaps, and set `connectNulls={false}` on the Recharts margin line chart.
- **Rationale**: Filling missing years with `0` implies business shutdown; interpolating implies verified performance where no filing exists.

## ADR-005: Partial Zod v4 Validation with Prototype-Key Guard

- **Status**: Implemented
- **Decision**: Use strict Zod v4 schemas (`z.looseObject`, zero coercion, no default zeros) with per-record partial validation, copying known fields directly on valid records and stripping `__proto__`, `constructor`, and `prototype` when extracting extra fields.
- **Rationale**: Individual malformed or unsupported records must not reject an otherwise usable company upload, and untrusted JSON keys must not pollute object prototypes.

## ADR-006: FIFO Chronological Matching for Loan Chronology Conflicts

- **Status**: Implemented (fixed after audit)
- **Decision**: Group loan filings by `(normalizedLender, amountInr)`, sort by `filedDate.iso`, match each repayment FIFO to the earliest unmatched prior registration, and flag only unmatched repayments preceding a future registration.
- **Rationale**: Eliminates false-positive conflicts on valid repeat loans with the same lender and amount (caught during independent audit).

## ADR-007: Non-Negated Explicit Revision Detection

- **Status**: Implemented (fixed after audit)
- **Decision**: Select a superseding `Accounts` filing only when a unique latest-dated filing carries an explicit `revised` note excluding negation phrases (`not revised`, `never revised`, `no revised`, `non-revised`). Otherwise mark the FY `ambiguous` and exclude competing filings from analytics.
- **Rationale**: Prevents both arbitrary winner selection and false positives from negated notes.

## ADR-008: Strict Financial-Year Warning Scoping

- **Status**: Implemented (fixed after final audit)
- **Decision**: Attach analytics `needs_verification` warnings strictly by `finding.financialYear === fyLabel` and financial-account finding codes, deduplicating `warningCodes`. Exclude `MISSING_FINANCIAL_YEAR` from warning badges on valid concurrent corporate events (`S1130`, `S1131`).
- **Rationale**: Prevents neighbor warning bleed-through onto healthy financial years (`2018-19`, `2022-23`, `2024-25`) and keeps event-level loan conflicts off unrelated `Accounts` records.

## ADR-009: Deterministic Rule-Based Storytelling

- **Status**: Implemented
- **Decision**: Build the 60-second overview and annual chapters using deterministic templates grounded strictly in resolved analytics, corporate events, and data-quality findings, citing `[filingId]` references.
- **Rationale**: Avoids non-deterministic LLM hallucinations and unsupported causal claims (e.g., macro/pandemic speculation) in financial summaries.

## ADR-010: Pre-Indexed Explorer Search & Pagination

- **Status**: Implemented (after profiling)
- **Decision**: Precompute a memoized lowercase `searchIndex` (`Map<number, string>`) once per dataset in `FilingExplorerSection` and paginate rows (`10` / `25` / `50`).
- **Rationale**: Cut search lookup latency from `10.65 ms → 0.34 ms` at `1,000` filings (**31×**) and `20.29 ms → 4.35 ms` at `10,000` filings (**4.7×**) without adding external indexing libraries.
