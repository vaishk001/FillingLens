/**
 * Analytics layer public API.
 * Computes financial KPIs, margins, YoY growth, coverage, and trends
 * strictly from resolved normalized Accounts records.
 */

export {
  computeFinancialAnalytics,
  type FinancialAnalyticsInput,
} from './computeFinancialAnalytics';
