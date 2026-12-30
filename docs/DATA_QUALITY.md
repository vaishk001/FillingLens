# FillingLens — Data Quality Audit & Handling Report

## 1. Dataset Summary

- **Source file**: `public/data/filings.json` (preserved verbatim, never modified)
- **Company**: `Tarangini Packaging Private Limited`
- **Root disclaimer**: `"This company and every figure are made up."`
- **Total source records**: `19` (`18` unique filing IDs)
- **Active records after deduplication & revision resolution**: `17`
- **Observed financial span**: `FY 2016-17` to `FY 2024-25` (`9` expected years, `8` reported, `1` missing, `88.89%` completeness)

---

## 2. Three-Tier Distinction: Corrected Formatting vs. Resolved Records vs. Unverified Anomalies

FillingLens enforces a strict boundary between safe, deterministic transformations and uncertain financial facts:

| Tier                               | UI Status            | Meaning                                                                                                                                            | Example                                                                                           |
| ---------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **Corrected Formatting**           | `Informational`      | Unambiguous representation differences normalized to a standard format while preserving original values.                                           | `29/10/2019` → `2019-10-29`; `rupees` / `lakhs` / `crores` → base INR.                            |
| **Resolved Records**               | `Resolved`           | Redundant or superseded records handled deterministically by clear evidence, with full source retention in history.                                | Duplicate `S1081` removed (native ISO kept); revised `S1171` selected over `S1166`.               |
| **Unverified Financial Anomalies** | `Needs Verification` | Contradictory, missing, or suspicious facts that **cannot** be confirmed without external records. **Never silently modified or imputed as zero.** | Missing FY `2020-21`; `S1239` suspected `100×` unit mismatch; `S1102`/`S1190` loan date conflict. |

---

## 3. Every Detected Problem in `public/data/filings.json`

### A. Corrected Formatting & Valid Context (`Informational`)

| Problem / Observation                   | Affected IDs                                                           | Original Value(s)                               | Detection Logic                                                                                   | Handling Decision                                                                                         | Remaining Uncertainty                                                      |
| --------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **Non-ISO date format**                 | `S1081` (index `6`)                                                    | `"filed": "29/10/2019"`                         | Strict regex matching `DD/MM/YYYY` with leap-year-aware calendar validation (`normalizeDate.ts`). | Normalized to `"2019-10-29"`; `rawFiled` preserved; logged `DATE_FORMAT_NORMALIZED`.                      | None (`day = 29 > 12` is strictly unambiguous).                            |
| **Mixed monetary units**                | `S1014`, `S1042`, `S1081`, `S1129`, `S1171`, `S1204`, `S1239`, `S1266` | `rupees`, `lakhs`, `crores`                     | Distinct `originalUnit` set across active `Accounts` > 1 (`analyzeDataQuality.ts`).               | Converted via decimal-shift scaling to base INR; `originalUnit` and `originalValue` preserved.            | None on arithmetic conversion; see `S1239` below for possible mislabeling. |
| **Valid negative profits (net losses)** | `S1014` (`2016-17`), `S1129` (`2019-20`)                               | `-310000` rupees; `-22.6` lakhs (`-₹22,60,000`) | Active `Accounts` with `profit.valueInr < 0`.                                                     | Preserved as reported; surfaced as `NEGATIVE_PROFIT_RECORDED` (`informational`), never treated as errors. | None—valid business losses.                                                |

### B. Resolved Records (`Resolved`)

| Problem                                 | Affected IDs                              | Original Value(s)                                                                                                                   | Detection Logic                                                                                                            | Handling Decision                                                                                                                                      | Remaining Uncertainty                        |
| --------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| **Semantically identical duplicate ID** | `S1081` (indices `6` & `7`, FY `2018-19`) | Both: `Accounts`, `2018-19`, `lakhs`, rev `214.7`, profit `18.2`; filed `29/10/2019` vs `2019-10-29`                                | Group by `filingId`; compare canonical normalized semantic fingerprints (`deduplicateFilings.ts`).                         | Kept native ISO record (`index 7`); moved `index 6` to `removedDuplicates`; logged `DUPLICATE_RESOLVED`.                                               | None—payloads are semantically identical.    |
| **Explicitly revised Accounts filing**  | `S1166`, `S1171` (FY `2021-22`)           | `S1166`: rev `402.9` L, profit `31.5` L (`2022-10-27`); `S1171`: rev `412.9` L, profit `29.8` L (`2022-12-15`, `"note": "Revised"`) | Multiple `Accounts` for same FY; unique latest filing date with non-negated `/\brevised\b/i` note (`resolveRevisions.ts`). | Selected `S1171` as active; retained `S1166` in `supersededAccounts` with deltas (`+₹10,00,000` rev, `-₹1,70,000` profit); logged `REVISION_RESOLVED`. | None—explicit revision order is unambiguous. |

### C. Unverified Financial & Chronological Anomalies (`Needs Verification`)

| Problem                                 | Affected IDs                                                  | Original Value(s)                                                                                  | Detection Logic                                                                                                                                                 | Handling Decision                                                                                                                                                                              | Remaining Uncertainty                                                                                                                                |
| --------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Missing financial year**              | FY `2020-21` _(concurrent events: `S1130`, `S1131`)_          | No `Accounts` filing between `2019-20` and `2021-22`                                               | Integer year-gap scan across `[minStartYear, maxStartYear]` of active `Accounts` (`analyzeDataQuality.ts`).                                                     | Inserted explicit `null` gap (`isMissing: true`); never imputed `0`; broke line chart (`connectNulls={false}`); set `2021-22` 1-yr YoY to `null`.                                              | Unknown whether FY `2020-21` accounts were unfiled or omitted from export. Director swap confirms company remained active.                           |
| **Suspected 100× unit mismatch**        | `S1239` (FY `2023-24`, compared with `S1204`, `S1266`)        | `"unit": "lakhs"`, `"revenue": 8.91`, `"profit": 0.77` → `₹8,91,000` / `₹77,000`                   | Revenue `50×`–`200×` smaller than both consecutive neighbors (`71.6×` prev, `126.2×` next) while net margin stays within `±3 pp` (`8.46%` / `8.64%` / `9.10%`). | **Did NOT rewrite unit to `crores`.** Kept as-reported INR (`₹8.91 L` / `₹77,000`); flagged `SUSPECTED_UNIT_MISMATCH`; surfaced hypothesized `crores` value (`₹8.91 Cr`) strictly in evidence. | Cannot confirm whether `S1239` is a `crores → lakhs` labeling typo without inspecting the original filed MCA PDF.                                    |
| **Extreme YoY revenue & profit swings** | `S1129` (`2019-20`), `S1239` (`2023-24`), `S1266` (`2024-25`) | `2019-20` profit: `-22.6` L (vs `+18.2` L); `2023-24` rev: `-98.60%`; `2024-25` rev: `+12,521.77%` | Consecutive 1-year relative change exceeding configurable thresholds (`-70%` drop / `+500%` jump).                                                              | Kept as-reported values unchanged; scoped warning strictly to the target FY (`EXTREME_REVENUE_CHANGE`, `EXTREME_PROFIT_CHANGE`).                                                               | `2023-24`/`2024-25` swings are likely downstream effects of the suspected `S1239` unit error; `2019-20` profit swing appears to be a real loss year. |
| **Loan repaid before registered**       | `S1102`, `S1190`                                              | `S1102` registered `2020-01-20` (`₹1.20 Cr`); `S1190` repaid `2019-06-30` (`₹1.20 Cr`)             | FIFO chronological matching per `(normalizedLender, amountInr)` detects unmatched repayment dated `204` days before unmatched registration.                     | Preserved both original dates; flagged `LOAN_CHRONOLOGY_CONFLICT`; **did NOT infer** whether the loan is currently active or repaid.                                                           | Possible causes: typo in repayment date (e.g., year error) or delayed registration filing. Requires source charge documents to resolve.              |

### D. Additional Documented Dataset Observations (Manual Review Notes)

- **Incomplete annual returns**: Present only for `2016-17` (`S1015`: `2` shareholders), `2017-18` (`S1043`: `2`), and `2022-23` (`S1205`: `5`). Absent for `2018-19`–`2021-22`, `2023-24`, and `2024-25`. FillingLens never carries forward or interpolates missing shareholder counts.
- **Out-of-order input array**: `S1129` (`2021-01-12`) precedes `S1130`/`S1131` (`2020-12-02`), and `S1190` (`2019-06-30`) sits between 2022 and 2023 records. Resolved deterministically by sorting the timeline on normalized `filedDate.iso`, then `filingId`, then `sourceIndex`.
- **Same-day director swap (`S1130`, `S1131`, `2020-12-02`)**: Valid distinct governance forms (`Arvind Rao` left, `Farah Khan` joined)—not duplicates and not flagged as warnings on the timeline.
- **Event filings with `financial_year: null`**: Valid structural pattern on `S1001`, `S1077`, `S1102`, `S1130`, `S1131`, and `S1190`. Indian FY (`Apr–Mar`) is derived separately for timeline grouping while preserving `rawFinancialYear: null`.

---

## 4. Verified Normalized Financial Table (INR)

| FY        | Filing ID | Status               | Raw Unit | Revenue (INR) | Profit (INR) | Net Margin | 1-Yr YoY Revenue | Scoped FY Warnings                                                           |
| --------- | --------- | -------------------- | -------- | ------------: | -----------: | ---------: | ---------------: | ---------------------------------------------------------------------------- |
| `2016-17` | `S1014`   | reported             | `rupees` |   `1,840,000` |   `-310,000` |  `-16.85%` |           `null` | —                                                                            |
| `2017-18` | `S1042`   | reported             | `lakhs`  |   `9,640,000` |    `410,000` |    `4.25%` |       `+423.91%` | —                                                                            |
| `2018-19` | `S1081`   | reported _(deduped)_ | `lakhs`  |  `21,470,000` |  `1,820,000` |    `8.48%` |       `+122.72%` | —                                                                            |
| `2019-20` | `S1129`   | reported             | `lakhs`  |  `19,830,000` | `-2,260,000` |  `-11.40%` |         `-7.64%` | `EXTREME_PROFIT_CHANGE`                                                      |
| `2020-21` | `—`       | **missing**          | `—`      |        `null` |       `null` |     `null` |           `null` | `MISSING_FINANCIAL_YEAR`                                                     |
| `2021-22` | `S1171`   | reported _(revised)_ | `lakhs`  |  `41,290,000` |  `2,980,000` |    `7.22%` |           `null` | —                                                                            |
| `2022-23` | `S1204`   | reported             | `crores` |  `63,800,000` |  `5,400,000` |    `8.46%` |        `+54.52%` | —                                                                            |
| `2023-24` | `S1239`   | reported _(flagged)_ | `lakhs`  |     `891,000` |     `77,000` |    `8.64%` |        `-98.60%` | `EXTREME_REVENUE_CHANGE`, `EXTREME_PROFIT_CHANGE`, `SUSPECTED_UNIT_MISMATCH` |
| `2024-25` | `S1266`   | reported             | `lakhs`  | `112,460,000` | `10,230,000` |    `9.10%` |    `+12,521.77%` | `EXTREME_REVENUE_CHANGE`, `EXTREME_PROFIT_CHANGE`                            |

> _Superseded record retained in `supersededAccounts`_: `S1166` (FY `2021-22`, rev `40,290,000` INR, profit `3,150,000` INR, margin `7.82%`).
