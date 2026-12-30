/**
 * Validation layer public API.
 * Strictly validates root datasets and all eight filing types using Zod
 * with partial per-record validation and zero input mutation or coercion.
 */

export * from './schemas';
export { validateFilingsDataset, validateFilingsJson } from './validateDataset';
