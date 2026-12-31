# FillingLens

FillingLens is a reusable, client-side corporate filing intelligence web application built for the FileSure take-home assessment.

> **Live Demo:** [https://filling-lens-wine.vercel.app/](https://filling-lens-wine.vercel.app/)

## Problem Statement

Raw corporate filing lists are difficult for business owners, CAs, and lawyers to interpret. They mix inconsistent date formats and monetary units, contain duplicate or revised filings, omit years without warning, and occasionally hold contradictory dates or suspected unit errors.

## Solution

FillingLens runs a deterministic, 100% client-side pipeline in the browser to transform any compatible corporate filing JSON into:

1. A concise **60-second overview** and **year-by-year business story** anchored to source filing IDs.
1. An executive **Company Overview** with an interactive financial trajectory, radial outcome gauges, and a **60-second summary**.
2. Interactive **revenue, profit, and margin visualizations** with explicit gaps for missing or unresolved years.
3. A **data-quality audit panel** distinguishing resolved issues, informational notes, and unverified anomalies.
4. A **searchable, filterable Filing Explorer** exposing every source record alongside normalized values.
3. A **year-by-year business story** and **chronological filing timeline** anchored to clickable source filing IDs.
4. A **data-quality audit panel** distinguishing resolved issues, informational notes, and unverified anomalies.
5. A **searchable, filterable Filing Explorer** exposing every source record alongside normalized values.
6. Client-side **report exports** (JSON, CSV, and print-ready PDF) with zero server uploads.

No backend, database, authentication, or external AI API is used.

## Implemented Features

- **Company Overview**: Dynamic identity, incorporation date, capital, founding directors, reporting period, latest revenue/profit/margin, coverage percentage, 60-second summary, and year-by-year status strip.
- **Interactive Financials (Recharts)**: Switchable Revenue & Profit bar chart and Net Profit Margin line chart (`connectNulls={false}` across gaps), custom tooltip, screen-reader text summary, non-color directional/loss indicators (`▲`/`▼`, `(loss)`), and a source-linked table.
- **Business Story**: Rule-based annual chapters covering growth, losses, turnarounds, funding, leadership transitions, missing years, and uncertainty caveats.
- **Corporate Filing Timeline**: Chronologically sorted active filings with category filters, revision indicators, and distinct `Filed Date` vs `FY (reported / derived)` badges.
- **Data Quality Panel**: Status summary cards (`Needs Verification`, `Resolved`, `Informational`), plain-English explanations, handling decisions, and expandable original values and evidence.
- **Dark Obsidian Glass Workspace**: Multi-view animated workspace driven by a frosted sidebar rail on desktop and sticky tab bar on mobile (`Overview`, `Financials`, `Business Story`, `Timeline`, `Data Quality`, `Explorer`), with `prefers-reduced-motion` support and clean `@media print` styling.
- **Company Overview & Interactive Trajectory**: Dynamically derived monogram avatar with gradient ring, verified incorporation/capital/founder chips, three clickable radial outcome gauges (`Profitable`, `Loss Yrs`, `Missing Yr`), a true linear-scale SVG trajectory (`Revenue Curve` / `Net Profit Curve` toggle, dashed missing-year gaps, floating hover inspector tooltip, click-to-inspect source JSON), live SVG sparklines, radial margin and coverage rings, 60-second summary, and quick-jump section tiles.
- **Export Report Menu**: 100% client-side export menu in both the sidebar and mobile header supporting **Full Report (JSON)**, **Financial Ledger (CSV)**, **Data Quality Audit (CSV)** (with CSV formula-injection protection), and **Print / Save as PDF**.
- **Interactive Financials (Recharts)**: Switchable Revenue & Profit bar chart and Net Profit Margin line chart (`connectNulls={false}` across gaps), dark glass tooltip, screen-reader text summary, non-color directional/loss indicators (`▲`/`▼`, `(loss)`), wide non-wrapping Y-axis labels, and a source-linked ledger table.
- **Business Story**: Rule-based annual chapters in compact horizontal cards with per-card dropdown toggles (`Expand all` / `Collapse all`) covering growth, losses, turnarounds, funding, leadership transitions, missing years, and uncertainty caveats.
- **Corporate Filing Timeline**: Chronologically sorted active filings featuring a vertical connector rail aligned between the filing date column and details, color-coded glowing nodes, category filters, revision indicators, and distinct `Filed date` vs `FY (reported / derived)` labels.
- **Data Quality Panel**: Status filter cards (`Needs Verification`, `Resolved`, `Informational`) and horizontal collapsible finding cards with dropdown toggles (`Expand all` / `Collapse all`) revealing plain-English explanations, handling decisions, and original values/evidence.
- **Filing Explorer**: Pre-indexed instant search, category/FY/status filters, expandable normalized-vs-original details, duplicate/revision history, and pagination (`10` / `25` / `50` rows per page).
- **Analyze Another Company**: Drag-and-drop or file-picker JSON upload (`10 MB` limit), preserving the active dataset on invalid/empty uploads, plus a downloadable generic template and **Restore Sample Dataset**.
- **Source Record Modal**: Clicking any `[filingId]` badge opens normalized values alongside the unmodified original JSON (`Escape` or backdrop click to close).

## Technology Choices

| Tool                         | Role                                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------- |
| **React 19 + TypeScript 6**  | Strict-typed component UI (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`). |
| **Vite 8**                   | Fast dev server and static production bundler.                                        |
| **Tailwind CSS v4**          | FileSure-inspired purple design tokens and responsive mobile-first styling.           |
| **Recharts 3**               | Responsive SVG charts with custom tooltips and broken-line gap support.               |
| **Zod 4**                    | Runtime validation of default and user-uploaded JSON payloads.                        |
| **Lucide React**             | Crisp, accessible iconography paired with text labels.                                |
| **Vitest + Testing Library** | Unit, multi-company resilience, and end-to-end UI integration tests.                  |
| **ESLint + Prettier**        | `strictTypeChecked` linting and consistent formatting.                                |
| Tool                         | Role                                                                                            |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| **React 19 + TypeScript 6**  | Strict-typed component UI (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`).           |
| **Vite 8**                   | Fast dev server and static production bundler.                                                  |
| **Tailwind CSS v4**          | Dark obsidian glassmorphism tokens, responsive mobile-first layout, and `@media print` styling. |
| **Recharts 3**               | Responsive SVG charts with custom tooltips and broken-line gap support.                         |
| **Zod 4**                    | Runtime validation of default and user-uploaded JSON payloads.                                  |
| **Lucide React**             | Crisp, accessible iconography paired with text labels.                                          |
| **Vitest + Testing Library** | Unit, multi-company resilience, and end-to-end UI integration tests.                            |
| **ESLint + Prettier**        | `strictTypeChecked` linting and consistent formatting.                                          |

## Architecture & Data-Processing Pipeline

```text
Raw JSON (public/data/filings.json or user upload)
  → 1. Validation       src/validation/     (Zod schemas, partial validation, prototype-key guard)
  → 2. Normalization    src/normalization/  (YYYY-MM-DD / DD/MM/YYYY, INR scaling, Indian FY derivation)
  → 3. Deduplication    src/processing/     (semantic fingerprints; conflicting IDs never guessed)
  → 4. Revisions        src/processing/     (explicit latest revision selection; negated notes rejected)
  → 5. Data Quality     src/intelligence/   (missing FYs, extreme YoY, unit mismatch, FIFO loan matching)
  → 6. Analytics        src/analytics/      (margins, consecutive YoY, coverage, profitability, gaps)
  → 7. Storytelling     src/storytelling/   (chronological timeline, 60s overview, annual chapters)
  → 8. React UI         src/components/     (Overview, Financials, Story, Timeline, Quality, Explorer)
  → 8. Export Utils     src/utils/          (client-side JSON, formula-safe CSV, print PDF)
  → 9. React UI         src/components/     (Overview, Financials, Story, Timeline, Quality, Explorer)
```

All domain stages are pure TypeScript functions orchestrated by `processDataset` / `processDatasetJson` in [src/processing/processDataset.ts](file:///d:/Program%20Files/FillingLens/src/processing/processDataset.ts).
All domain stages are pure TypeScript functions orchestrated by `processDataset` / `processDatasetJson` in [src/processing/processDataset.ts](src/processing/processDataset.ts).

## Supported JSON Format

Root object:

```json
{
  "note": "Optional informational disclaimer",
  "company": "Example Manufacturing Private Limited",
  "filings": [ ... ]
}
```

Supported `form` types (all eight):

- `Incorporation`: `id`, `form`, `filed`, `financial_year` (`null` or string), `directors` (`string[]`), `capital_inr` (`number`)
- `Accounts`: `id`, `form`, `filed`, `financial_year` (`string`), `unit` (`"rupees" | "lakhs" | "crores"`), `revenue` (`>= 0`), `profit` (`number`, negative allowed), optional `note`
- `Annual return`: `id`, `form`, `filed`, `financial_year` (`string`), `shareholders` (non-negative integer)
- `Share allotment`: `id`, `form`, `filed`, `financial_year` (`null` or string), `shares` (positive integer), `raised_inr` (`>= 0`)
- `Loan registered` / `Loan repaid`: `id`, `form`, `filed`, `financial_year` (`null` or string), `lender` (`string`), `amount_inr` (`>= 0`)
- `Director left` / `Director joined`: `id`, `form`, `filed`, `financial_year` (`null` or string), `name` (`string`)

Supported dates: `YYYY-MM-DD` and `DD/MM/YYYY`. Extra unrecognized fields are preserved without mutation.

## Local Setup & Testing

```bash
npm install
npm run dev
```

Verification commands:

```bash
npm run typecheck      # Strict TypeScript check
npm run lint           # ESLint (strictTypeChecked)
npm run format:check   # Prettier check
npm test               # Vitest (9 test files, 46 tests)
npm test               # Vitest (9 test files, 47 tests)
npm run build          # Static production build → dist/
```

## Deployment

FillingLens builds to a static `dist/` folder with no server requirements:

- **Vercel / Netlify**: Connect the repository, set build command `npm run build` and output directory `dist`.
- **GitHub Pages**: Build with Vite and publish `dist/`.

## Known Limitations

- **Indian Financial Year assumption**: `deriveIndianFinancialYear` derives April 1 – March 31 periods for event filings with `financial_year: null`.
- **Implicit currency**: Root payloads omit an explicit `currency` field; INR is inferred from `*_inr` keys and `rupees` / `lakhs` / `crores`.
- **JavaScript numeric precision**: Financial values use IEEE-754 `number` (`±Number.MAX_SAFE_INTEGER`); scaling beyond safe bounds is rejected with `UNSAFE_MONETARY_CALCULATION`.
- **Ambiguous slash dates**: Dates matching `DD/MM/YYYY` where both parts are `<= 12` are interpreted explicitly as `DD/MM/YYYY` and logged with `DATE_FORMAT_NORMALIZED`.
- **Client-side upload ceiling**: Uploads are capped at `10 MB` to keep browser processing responsive.
- **No external verification**: Suspected unit mismatches and chronology conflicts are flagged for human review—never silently altered.
- **Annual returns coverage**: Missing annual returns across intermediate years are documented in [docs/DATA_QUALITY.md](file:///d:/Program%20Files/FillingLens/docs/DATA_QUALITY.md) and not currently emitted as a separate automated finding.
- **Annual returns coverage**: Missing annual returns across intermediate years are documented in [docs/DATA_QUALITY.md](docs/DATA_QUALITY.md) and not currently emitted as a separate automated finding.
- **Bundle size notice**: Vite emits a standard `>500 kB` informational chunk notice due to Recharts.

## Additional Documentation

- [docs/REQUIREMENTS.md](file:///d:/Program%20Files/FillingLens/docs/REQUIREMENTS.md)
- [docs/ARCHITECTURE.md](file:///d:/Program%20Files/FillingLens/docs/ARCHITECTURE.md)
- [docs/DATA_QUALITY.md](file:///d:/Program%20Files/FillingLens/docs/DATA_QUALITY.md)
- [docs/DECISIONS.md](file:///d:/Program%20Files/FillingLens/docs/DECISIONS.md)
- [ai-chats/README.md](file:///d:/Program%20Files/FillingLens/ai-chats/README.md)
- [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/DATA_QUALITY.md](docs/DATA_QUALITY.md)
- [docs/DECISIONS.md](docs/DECISIONS.md)
- [ai-chats/README.md](ai-chats/README.md)
