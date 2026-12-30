import type {
  DataQualityFinding,
  DataQualityOptions,
  DataQualityReport,
} from '../types/intelligence';
import type { NormalizationAction, NormalizedFilingRecord } from '../types/normalization';
import type { ResolutionEvent } from '../types/processing';

export const DEFAULT_DATA_QUALITY_OPTIONS: Required<DataQualityOptions> = {
  extremeRevenueDropRatio: -0.7,
  extremeRevenueJumpRatio: 5.0,
  extremeProfitDropRatio: -0.7,
  extremeProfitJumpRatio: 5.0,
  unitScaleFactorMin: 50,
  unitScaleFactorMax: 200,
  marginTolerancePctPoints: 3.0,
};

export interface DataQualityInput {
  records: NormalizedFilingRecord[];
  activeRecords: NormalizedFilingRecord[];
  resolutions: ResolutionEvent[];
  actions: NormalizationAction[];
}

function formatFyLabel(startYear: number): string {
  const endSuffix = String((startYear + 1) % 100).padStart(2, '0');
  return `${String(startYear)}-${endSuffix}`;
}

function computeNetMarginPct(record: NormalizedFilingRecord): number | null {
  const rev = record.monetary.revenue?.valueInr ?? null;
  const profit = record.monetary.profit?.valueInr ?? null;
  if (rev === null || profit === null || rev === 0) return null;
  return (profit / rev) * 100;
}

function daysBetweenIsoDates(earlierIso: string, laterIso: string): number {
  const earlierMs = Date.parse(`${earlierIso}T00:00:00Z`);
  const laterMs = Date.parse(`${laterIso}T00:00:00Z`);
  return Math.round((laterMs - earlierMs) / 86_400_000);
}

function roundTo2(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatPct(ratio: number): string {
  const pct = roundTo2(ratio * 100);
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(2)}%`;
}

function collectFilingIds(records: NormalizedFilingRecord[]): string[] {
  const ids: string[] = [];
  for (const record of records) {
    if (record.filingId !== null && !ids.includes(record.filingId)) {
      ids.push(record.filingId);
    }
  }
  return ids;
}

/**
 * Reusable, company-agnostic data quality engine.
 * - Never silently corrects suspicious figures.
 * - Never assumes missing values are zero.
 * - Never infers unsupported loan status.
 */
export function analyzeDataQuality(
  input: DataQualityInput,
  options: DataQualityOptions = {}
): DataQualityReport {
  const opts: Required<DataQualityOptions> = {
    ...DEFAULT_DATA_QUALITY_OPTIONS,
    ...options,
  };

  const findings: DataQualityFinding[] = [];
  let seq = 0;
  const nextId = (code: string): string => {
    seq += 1;
    return `${code}-${String(seq)}`;
  };

  // 1. Resolution events (duplicate removal/conflicts & revision resolution/conflicts)
  for (const event of input.resolutions) {
    switch (event.code) {
      case 'DUPLICATE_REMOVED':
        findings.push({
          id: nextId('DUPLICATE_RESOLVED'),
          code: 'DUPLICATE_RESOLVED',
          status: 'resolved',
          title: 'Semantically identical duplicate removed',
          financialYear: event.financialYear,
          filingIds: event.filingIds,
          sourceIndexes: event.sourceIndexes,
          originalValues: {},
          evidence: {
            selectedSourceIndex: event.selectedSourceIndex,
            supersededSourceIndexes: event.supersededSourceIndexes,
          },
          explanation: event.message,
          handlingDecision:
            'Kept one canonical record in active results; preserved removed copy in source records and removedDuplicates.',
        });
        break;
      case 'REVISED_ACCOUNT_SELECTED':
        findings.push({
          id: nextId('REVISION_RESOLVED'),
          code: 'REVISION_RESOLVED',
          status: 'resolved',
          title: 'Explicitly revised Accounts filing selected',
          financialYear: event.financialYear,
          filingIds: event.filingIds,
          sourceIndexes: event.sourceIndexes,
          originalValues: {},
          evidence: {
            selectedSourceIndex: event.selectedSourceIndex,
            supersededSourceIndexes: event.supersededSourceIndexes,
            deltas: event.deltas,
          },
          explanation: event.message,
          handlingDecision:
            'Used the latest explicitly revised filing as active; preserved earlier filing(s) in supersededAccounts and revisionHistory.',
        });
        break;
      case 'DUPLICATE_CONFLICT':
        findings.push({
          id: nextId('UNRESOLVED_DUPLICATE_CONFLICT'),
          code: 'UNRESOLVED_DUPLICATE_CONFLICT',
          status: 'needs_verification',
          title: 'Conflicting duplicate filing ID',
          financialYear: event.financialYear,
          filingIds: event.filingIds,
          sourceIndexes: event.sourceIndexes,
          originalValues: {},
          evidence: {
            conflictingSourceIndexes: event.sourceIndexes,
          },
          explanation: event.message,
          handlingDecision:
            'No record was arbitrarily selected. All conflicting copies are excluded from active results until manually verified.',
        });
        break;
      case 'COMPETING_ACCOUNTS_CONFLICT':
        findings.push({
          id: nextId('UNRESOLVED_REVISION_CONFLICT'),
          code: 'UNRESOLVED_REVISION_CONFLICT',
          status: 'needs_verification',
          title: 'Competing Accounts filings without clear revision evidence',
          financialYear: event.financialYear,
          filingIds: event.filingIds,
          sourceIndexes: event.sourceIndexes,
          originalValues: {},
          evidence: {
            competingSourceIndexes: event.sourceIndexes,
          },
          explanation: event.message,
          handlingDecision:
            'No filing was arbitrarily selected. Competing Accounts are excluded from active results until manually verified.',
        });
        break;
    }
  }

  // 2. Invalid or incomplete records from validation / normalization
  for (const record of input.records) {
    if (record.validationStatus !== 'valid' || record.normalizationStatus === 'failed') {
      findings.push({
        id: nextId('INVALID_OR_INCOMPLETE_RECORD'),
        code: 'INVALID_OR_INCOMPLETE_RECORD',
        status: 'needs_verification',
        title: `Invalid or incomplete ${record.form ?? 'filing'} record`,
        financialYear: record.financialYear?.label ?? record.rawFinancialYear,
        filingIds: record.filingId !== null ? [record.filingId] : [],
        sourceIndexes: [record.sourceIndex],
        originalValues: {
          rawFiled: record.rawFiled,
          rawFinancialYear: record.rawFinancialYear,
        },
        evidence: {
          validationStatus: record.validationStatus,
          normalizationStatus: record.normalizationStatus,
          normalizationIssues: record.issues.map((i) => ({
            code: i.code,
            field: i.field,
            message: i.message,
          })),
        },
        explanation: `Record at sourceIndex ${String(record.sourceIndex)} has validationStatus="${record.validationStatus}" and normalizationStatus="${record.normalizationStatus}".`,
        handlingDecision:
          'Preserved original record and valid fields without substituting zero or coercing invalid values.',
      });
    }
  }

  // 3. Date format normalization informational findings
  for (const action of input.actions) {
    if (action.code === 'DATE_FORMAT_NORMALIZED') {
      findings.push({
        id: nextId('DATE_FORMAT_NORMALIZED'),
        code: 'DATE_FORMAT_NORMALIZED',
        status: 'informational',
        title: 'Non-ISO filing date normalized',
        financialYear: null,
        filingIds: action.filingId !== null ? [action.filingId] : [],
        sourceIndexes: action.sourceIndex !== null ? [action.sourceIndex] : [],
        originalValues: { filed: action.originalValue },
        evidence: { normalizedValue: action.normalizedValue },
        explanation: action.message,
        handlingDecision:
          'Converted unambiguous DD/MM/YYYY format to ISO YYYY-MM-DD while preserving rawFiled.',
      });
    }
  }

  // Prepare sorted active Accounts records with valid normalized FY
  const accounts = input.activeRecords
    .filter((r) => r.form === 'Accounts' && r.financialYear !== null)
    .sort((a, b) => (a.financialYear?.startYear ?? 0) - (b.financialYear?.startYear ?? 0));

  // 4. Mixed monetary units across Accounts filings (informational)
  const unitsUsed = new Set<string>();
  for (const record of accounts) {
    if (record.monetary.revenue?.originalUnit) {
      unitsUsed.add(record.monetary.revenue.originalUnit);
    }
  }
  if (unitsUsed.size > 1) {
    findings.push({
      id: nextId('MIXED_MONETARY_UNITS'),
      code: 'MIXED_MONETARY_UNITS',
      status: 'informational',
      title: 'Mixed monetary units across Accounts filings',
      financialYear: null,
      filingIds: collectFilingIds(accounts),
      sourceIndexes: accounts.map((r) => r.sourceIndex),
      originalValues: { units: [...unitsUsed] },
      evidence: { distinctUnitCount: unitsUsed.size, units: [...unitsUsed] },
      explanation: `Active Accounts filings use multiple monetary units (${[...unitsUsed].join(', ')}).`,
      handlingDecision:
        'Normalized all Accounts monetary values to base INR while preserving original units and values.',
    });
  }

  // 5. Valid negative profit (informational — real business loss, NOT an error)
  for (const record of accounts) {
    const profit = record.monetary.profit;
    if (profit !== null && profit.valueInr < 0) {
      findings.push({
        id: nextId('NEGATIVE_PROFIT_RECORDED'),
        code: 'NEGATIVE_PROFIT_RECORDED',
        status: 'informational',
        title: `Net loss reported for FY ${record.financialYear?.label ?? 'unknown'}`,
        financialYear: record.financialYear?.label ?? null,
        filingIds: record.filingId !== null ? [record.filingId] : [],
        sourceIndexes: [record.sourceIndex],
        originalValues: {
          profit: profit.originalValue,
          unit: profit.originalUnit,
        },
        evidence: { profitInr: profit.valueInr },
        explanation: `FY ${record.financialYear?.label ?? 'unknown'} reports a negative profit (${String(profit.valueInr)} INR). Legitimate business losses are preserved as reported.`,
        handlingDecision: 'Preserved negative profit value unchanged; not treated as a data error.',
      });
    }
  }

  // 6. Missing financial years within observed reporting period
  const missingFinancialYears: string[] = [];
  if (accounts.length >= 2) {
    const presentStartYears = new Set<number>(
      accounts.map((r) => r.financialYear?.startYear ?? -1)
    );
    const minYear = accounts[0]?.financialYear?.startYear ?? 0;
    const maxYear = accounts[accounts.length - 1]?.financialYear?.startYear ?? 0;

    for (let year = minYear + 1; year < maxYear; year += 1) {
      if (!presentStartYears.has(year)) {
        const label = formatFyLabel(year);
        missingFinancialYears.push(label);

        const concurrentEvents = input.activeRecords.filter(
          (r) =>
            r.form !== 'Accounts' &&
            (r.financialYear?.label === label || r.derivedFinancialYear?.label === label)
        );
        const concurrentIds = collectFilingIds(concurrentEvents);

        findings.push({
          id: nextId('MISSING_FINANCIAL_YEAR'),
          code: 'MISSING_FINANCIAL_YEAR',
          status: 'needs_verification',
          title: `Missing Accounts filing for FY ${label}`,
          financialYear: label,
          filingIds: concurrentIds,
          sourceIndexes: concurrentEvents.map((r) => r.sourceIndex),
          originalValues: {},
          evidence: {
            missingFinancialYear: label,
            observedPeriod: `${formatFyLabel(minYear)} to ${formatFyLabel(maxYear)}`,
            concurrentEventCount: concurrentEvents.length,
          },
          explanation: `No active Accounts filing exists for FY ${label} within the observed period (${formatFyLabel(minYear)}–${formatFyLabel(maxYear)})${concurrentEvents.length > 0 ? `, although ${String(concurrentEvents.length)} other filing(s) occurred during this year` : ''}.`,
          handlingDecision:
            'Preserved as a missing-data gap (unavailable/null). Never imputed as zero or interpolated.',
        });
      }
    }
  }

  // 7. Extreme consecutive YoY revenue and profit changes
  for (let i = 1; i < accounts.length; i += 1) {
    const prev = accounts[i - 1] as NormalizedFilingRecord;
    const curr = accounts[i] as NormalizedFilingRecord;
    const prevYear = prev.financialYear?.startYear ?? -1;
    const currYear = curr.financialYear?.startYear ?? -1;

    // Only compare strictly consecutive financial years for 1-year YoY checks
    if (currYear !== prevYear + 1) continue;

    const prevRev = prev.monetary.revenue?.valueInr ?? null;
    const currRev = curr.monetary.revenue?.valueInr ?? null;
    if (prevRev !== null && currRev !== null && prevRev > 0) {
      const ratio = (currRev - prevRev) / prevRev;
      if (ratio <= opts.extremeRevenueDropRatio || ratio >= opts.extremeRevenueJumpRatio) {
        findings.push({
          id: nextId('EXTREME_REVENUE_CHANGE'),
          code: 'EXTREME_REVENUE_CHANGE',
          status: 'needs_verification',
          title: `Extreme revenue change in FY ${curr.financialYear?.label ?? 'unknown'}`,
          financialYear: curr.financialYear?.label ?? null,
          filingIds: collectFilingIds([prev, curr]),
          sourceIndexes: [prev.sourceIndex, curr.sourceIndex],
          originalValues: {
            previousRevenue: prev.monetary.revenue?.originalValue ?? null,
            previousUnit: prev.monetary.revenue?.originalUnit ?? null,
            currentRevenue: curr.monetary.revenue?.originalValue ?? null,
            currentUnit: curr.monetary.revenue?.originalUnit ?? null,
          },
          evidence: {
            previousRevenueInr: prevRev,
            currentRevenueInr: currRev,
            changeRatio: roundTo2(ratio),
            changePct: formatPct(ratio),
          },
          explanation: `Revenue changed by ${formatPct(ratio)} from FY ${prev.financialYear?.label ?? ''} (${String(prevRev)} INR) to FY ${curr.financialYear?.label ?? ''} (${String(currRev)} INR), exceeding configured thresholds.`,
          handlingDecision:
            'Kept as-reported normalized figures unchanged and flagged for human verification.',
        });
      }
    }

    const prevProfit = prev.monetary.profit?.valueInr ?? null;
    const currProfit = curr.monetary.profit?.valueInr ?? null;
    if (prevProfit !== null && currProfit !== null && prevProfit > 0) {
      const ratio = (currProfit - prevProfit) / Math.abs(prevProfit);
      if (ratio <= opts.extremeProfitDropRatio || ratio >= opts.extremeProfitJumpRatio) {
        findings.push({
          id: nextId('EXTREME_PROFIT_CHANGE'),
          code: 'EXTREME_PROFIT_CHANGE',
          status: 'needs_verification',
          title: `Extreme profit change in FY ${curr.financialYear?.label ?? 'unknown'}`,
          financialYear: curr.financialYear?.label ?? null,
          filingIds: collectFilingIds([prev, curr]),
          sourceIndexes: [prev.sourceIndex, curr.sourceIndex],
          originalValues: {
            previousProfit: prev.monetary.profit?.originalValue ?? null,
            previousUnit: prev.monetary.profit?.originalUnit ?? null,
            currentProfit: curr.monetary.profit?.originalValue ?? null,
            currentUnit: curr.monetary.profit?.originalUnit ?? null,
          },
          evidence: {
            previousProfitInr: prevProfit,
            currentProfitInr: currProfit,
            changeRatio: roundTo2(ratio),
            changePct: formatPct(ratio),
          },
          explanation: `Profit changed by ${formatPct(ratio)} from FY ${prev.financialYear?.label ?? ''} (${String(prevProfit)} INR) to FY ${curr.financialYear?.label ?? ''} (${String(currProfit)} INR), exceeding configured thresholds.`,
          handlingDecision:
            'Kept as-reported normalized figures unchanged and flagged for human verification.',
        });
      }
    }
  }

  // 8. Potential monetary unit inconsistencies (e.g., 100x lakhs vs crores mismatch)
  for (let i = 0; i < accounts.length; i += 1) {
    const curr = accounts[i] as NormalizedFilingRecord;
    const currRev = curr.monetary.revenue?.valueInr ?? null;
    const currMargin = computeNetMarginPct(curr);
    if (currRev === null || currRev <= 0 || currMargin === null) continue;

    const prev = i > 0 ? accounts[i - 1] : undefined;
    const next = i < accounts.length - 1 ? accounts[i + 1] : undefined;

    const isConsecutivePrev =
      prev !== undefined &&
      (curr.financialYear?.startYear ?? -1) === (prev.financialYear?.startYear ?? -2) + 1;
    const isConsecutiveNext =
      next !== undefined &&
      (next.financialYear?.startYear ?? -1) === (curr.financialYear?.startYear ?? -2) + 1;

    const prevRev = isConsecutivePrev ? (prev.monetary.revenue?.valueInr ?? null) : null;
    const nextRev = isConsecutiveNext ? (next.monetary.revenue?.valueInr ?? null) : null;
    const prevMargin = isConsecutivePrev ? computeNetMarginPct(prev) : null;
    const nextMargin = isConsecutiveNext ? computeNetMarginPct(next) : null;

    const matchesDownscaleBand = (neighborRev: number | null): boolean => {
      if (neighborRev === null || neighborRev <= 0) return false;
      const factor = neighborRev / currRev;
      return factor >= opts.unitScaleFactorMin && factor <= opts.unitScaleFactorMax;
    };

    const marginConsistent = (neighborMargin: number | null): boolean => {
      if (neighborMargin === null) return false;
      return Math.abs(currMargin - neighborMargin) <= opts.marginTolerancePctPoints;
    };

    const downscaleBoth =
      matchesDownscaleBand(prevRev) &&
      matchesDownscaleBand(nextRev) &&
      marginConsistent(prevMargin) &&
      marginConsistent(nextMargin);

    if (downscaleBoth && curr.monetary.revenue?.originalUnit === 'lakhs') {
      findings.push({
        id: nextId('SUSPECTED_UNIT_MISMATCH'),
        code: 'SUSPECTED_UNIT_MISMATCH',
        status: 'needs_verification',
        title: `Suspected 100× unit mismatch in FY ${curr.financialYear?.label ?? 'unknown'}`,
        financialYear: curr.financialYear?.label ?? null,
        filingIds: collectFilingIds([...(prev ? [prev] : []), curr, ...(next ? [next] : [])]),
        sourceIndexes: [
          ...(prev ? [prev.sourceIndex] : []),
          curr.sourceIndex,
          ...(next ? [next.sourceIndex] : []),
        ],
        originalValues: {
          unit: curr.monetary.revenue.originalUnit,
          revenue: curr.monetary.revenue.originalValue,
          profit: curr.monetary.profit?.originalValue ?? null,
        },
        evidence: {
          reportedRevenueInr: currRev,
          reportedMarginPct: roundTo2(currMargin),
          previousRevenueInr: prevRev,
          nextRevenueInr: nextRev,
          ratioPrevToCurr: prevRev !== null ? roundTo2(prevRev / currRev) : null,
          ratioNextToCurr: nextRev !== null ? roundTo2(nextRev / currRev) : null,
          hypothesizedUnit: 'crores',
          hypothesizedRevenueInr: curr.monetary.revenue.originalValue * 10_000_000,
        },
        explanation: `FY ${curr.financialYear?.label ?? ''} is reported in "${curr.monetary.revenue.originalUnit}" (${String(currRev)} INR), approximately 100× smaller than both adjacent years while maintaining a consistent net margin (${roundTo2(currMargin).toFixed(2)}%). This strongly suggests a possible unit labeling error (e.g., crores labeled as lakhs).`,
        handlingDecision:
          'Did NOT silently rewrite the reported unit or figures. Preserved as-reported INR values pending manual verification.',
      });
    }
  }

  // 9. Loan registration and repayment chronology conflicts (FIFO matched per lender + amount)
  const loanGroups = new Map<
    string,
    { registrations: NormalizedFilingRecord[]; repayments: NormalizedFilingRecord[] }
  >();

  const getLoanGroupKey = (record: NormalizedFilingRecord): string => {
    const lenderKey = (record.details.lender ?? '').trim().toLowerCase();
    const amountKey = String(record.monetary.amountInr?.valueInr ?? '');
    return `${lenderKey}::${amountKey}`;
  };

  for (const record of input.activeRecords) {
    if (
      (record.form !== 'Loan registered' && record.form !== 'Loan repaid') ||
      record.filedDate === null ||
      record.details.lender === null ||
      record.monetary.amountInr === null
    ) {
      continue;
    }

    const key = getLoanGroupKey(record);
    let group = loanGroups.get(key);
    if (!group) {
      group = { registrations: [], repayments: [] };
      loanGroups.set(key, group);
    }
    if (record.form === 'Loan registered') {
      group.registrations.push(record);
    } else {
      group.repayments.push(record);
    }
  }

  const byDateAsc = (a: NormalizedFilingRecord, b: NormalizedFilingRecord): number => {
    const dateCmp = (a.filedDate?.iso ?? '').localeCompare(b.filedDate?.iso ?? '');
    return dateCmp !== 0 ? dateCmp : a.sourceIndex - b.sourceIndex;
  };

  for (const group of loanGroups.values()) {
    const registrations = [...group.registrations].sort(byDateAsc);
    const repayments = [...group.repayments].sort(byDateAsc);
    const usedRegistrationIndexes = new Set<number>();

    for (const repayment of repayments) {
      const repaidDate = repayment.filedDate?.iso ?? '';

      // First try FIFO matching with the earliest unmatched registration on or before repayment.
      const validMatchIdx = registrations.findIndex(
        (reg, idx) => !usedRegistrationIndexes.has(idx) && (reg.filedDate?.iso ?? '') <= repaidDate
      );
      if (validMatchIdx !== -1) {
        usedRegistrationIndexes.add(validMatchIdx);
        continue;
      }

      // No prior registration exists: check for an unmatched registration dated after repayment.
      const futureMatchIdx = registrations.findIndex(
        (reg, idx) => !usedRegistrationIndexes.has(idx) && (reg.filedDate?.iso ?? '') > repaidDate
      );
      if (futureMatchIdx !== -1) {
        usedRegistrationIndexes.add(futureMatchIdx);
        const registration = registrations[futureMatchIdx] as NormalizedFilingRecord;
        const regDate = registration.filedDate?.iso ?? '';
        const amount = registration.monetary.amountInr?.valueInr ?? null;
        const daysBefore = daysBetweenIsoDates(repaidDate, regDate);

        findings.push({
          id: nextId('LOAN_CHRONOLOGY_CONFLICT'),
          code: 'LOAN_CHRONOLOGY_CONFLICT',
          status: 'needs_verification',
          title: 'Loan repayment recorded before loan registration',
          financialYear: repayment.derivedFinancialYear?.label ?? null,
          filingIds: collectFilingIds([registration, repayment]),
          sourceIndexes: [registration.sourceIndex, repayment.sourceIndex],
          originalValues: {
            registrationFiled: registration.rawFiled,
            repaymentFiled: repayment.rawFiled,
            lender: registration.details.lender,
            amountInr: amount,
          },
          evidence: {
            registrationDate: regDate,
            repaymentDate: repaidDate,
            daysRepaidBeforeRegistered: daysBefore,
            lender: registration.details.lender,
            amountInr: amount,
          },
          explanation: `Loan repayment (${repayment.filingId ?? 'unknown'}, ${repaidDate}) for ${registration.details.lender ?? 'unknown lender'} (${String(amount)} INR) is dated ${String(daysBefore)} days before loan registration (${registration.filingId ?? 'unknown'}, ${regDate}). Possible causes include a repayment date typo or delayed registration filing.`,
          handlingDecision:
            'Preserved both original dates unchanged. Did NOT infer whether the loan is currently active or repaid.',
        });
      }
    }
  }

  let resolvedCount = 0;
  let informationalCount = 0;
  let needsVerificationCount = 0;
  for (const finding of findings) {
    if (finding.status === 'resolved') resolvedCount += 1;
    else if (finding.status === 'informational') informationalCount += 1;
    else needsVerificationCount += 1;
  }

  return {
    findings,
    missingFinancialYears,
    optionsUsed: opts,
    summary: {
      totalFindings: findings.length,
      resolvedCount,
      informationalCount,
      needsVerificationCount,
      missingFinancialYears,
    },
  };
}
