# FillingLens — Requirements Specification

## 1. Purpose & Vision

FillingLens is a reusable, 100% client-side corporate filing intelligence web application built for the FileSure take-home assessment. It transforms structured corporate filing JSON into:

1. A clear, plain-language **year-by-year business story**.
2. Interactive **revenue, profit, and margin visualizations**.
3. Transparent detection and explanation of **hidden data problems** and **how each issue was safely handled**.
4. A responsive experience that works cleanly on **mobile and desktop** viewports.

The included dataset (`public/data/filings.json`) is the **default demonstration dataset**, not a company-specific constraint. Any company with a compatible filing schema can be loaded client-side.

## 2. Scope & Non-Functional Constraints

### Technical Stack

- **UI & Build**: React, TypeScript (strict mode), Vite, Tailwind CSS
- **Visualization**: Recharts
- **Validation**: Zod
- **Icons**: Lucide React
- **Testing & Quality**: Vitest, ESLint (`strictTypeChecked`), Prettier

### Hard Constraints

- **Client-side only**: No backend, database, authentication, or external AI API.
- **No hardcoded company logic**: Never branch on specific company names, filing IDs, or hardcoded financial figures in application logic.
- **Original data integrity**: Never modify `public/data/filings.json`.
- **Financial truthfulness**: Never silently correct uncertain financial figures and never assume missing values are zero.

## 3. Functional Requirements

| ID    | Requirement                                                                                                                                                                                         | Priority |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-1  | Load the default demonstration dataset from `public/data/filings.json` and support user-uploaded compatible JSON files client-side.                                                                 | Must     |
| FR-2  | Validate incoming JSON strictly using Zod schemas, surfacing actionable errors for malformed files.                                                                                                 | Must     |
| FR-3  | Normalize unambiguous date formats (`YYYY-MM-DD`, unambiguous `DD/MM/YYYY`) while retaining raw values.                                                                                             | Must     |
| FR-4  | Normalize monetary amounts across `rupees`, `lakhs`, and `crores` to base INR while preserving raw unit and value.                                                                                  | Must     |
| FR-5  | Deduplicate exact-match duplicate filings (same ID + normalized payload) and log audit entries.                                                                                                     | Must     |
| FR-6  | Resolve revised/superseding filings for the same financial year while retaining superseded records in history.                                                                                      | Must     |
| FR-7  | Preserve missing financial years explicitly as gaps (`null`, never `0`) and break trend lines across missing years.                                                                                 | Must     |
| FR-8  | Flag suspected unit mismatches (extreme scale drops/rebounds paired with consistent margins), chronology anomalies, missing annual returns, and late filings without silently altering source data. | Must     |
| FR-9  | Distinguish valid exceptional values (e.g., negative profit/net losses, same-day director changes, rapid early-stage scaling) from data errors.                                                     | Must     |
| FR-10 | Present derived financial metrics (YoY revenue/profit growth, net margin, multi-year comparisons where gaps exist) with explicit labeling.                                                          | Must     |
| FR-11 | Generate a plain-language, year-by-year business narrative tied to normalized records and corporate events (incorporation, share allotments, loans, director changes).                              | Must     |
| FR-12 | Render responsive revenue/profit/margin charts and an auditable data-quality panel explaining each detected flag and handling rule.                                                                 | Must     |
| FR-13 | Surface any root-level dataset disclaimer (`note`) prominently when present.                                                                                                                        | Should   |
| FR-14 | Support optional user-controlled inspection of analytical hypotheses (e.g., "what if suspected unit mismatch were crores?") strictly separated from as-reported truth.                              | Should   |

## 4. Phase 1 Boundary

Phase 1 delivers **only**:

- Complete data audit and normalization specification (`docs/DATA_QUALITY.md`)
- Requirements, architecture, and decision records (`docs/`)
- Project initialization, tooling, and modular folder structure
- Unmodified original dataset under `public/data/filings.json`
- Authentic conversation archive folder (`ai-chats/`)
- Baseline verification (dev server, TypeScript, ESLint, Prettier, Vitest, production build)

The financial processing engine and final dashboard are explicitly deferred to subsequent phases.
