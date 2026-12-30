/**
 * Pure Indian currency and percentage formatting utilities.
 * No company-specific values or rounding mutations of source data.
 */

export function formatInrCompact(amountInr: number): string {
  const isNegative = amountInr < 0;
  const abs = Math.abs(amountInr);
  const prefix = isNegative ? '-₹' : '₹';

  if (abs >= 10_000_000) {
    return `${prefix}${(abs / 10_000_000).toFixed(2)} Cr`;
  }
  if (abs >= 100_000) {
    return `${prefix}${(abs / 100_000).toFixed(2)} L`;
  }
  return `${prefix}${abs.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function formatSignedPct(pct: number): string {
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(2)}%`;
}
