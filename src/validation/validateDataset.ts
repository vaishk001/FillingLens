import { z } from 'zod';
import {
  FILING_FORMS,
  type DatasetValidationStatus,
  type FilingForm,
  type ValidatedFilingEntry,
  type ValidationIssue,
  type ValidationIssueCode,
  type ValidationResult,
  type ValidFiling,
  type ValidFilingReference,
} from '../types/validation';
import {
  FILING_SCHEMA_MAP,
  KNOWN_FILING_FIELDS,
  KNOWN_ROOT_FIELDS,
  filingFormSchema,
  nonEmptyStringSchema,
} from './schemas';

const KNOWN_ROOT_FIELD_SET = new Set<string>(KNOWN_ROOT_FIELDS);
const DANGEROUS_PROTOTYPE_KEYS = new Set<string>(['__proto__', 'constructor', 'prototype']);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getOptionalStringField(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

function extractAdditionalFields(
  record: Record<string, unknown>,
  knownFields: ReadonlySet<string>
): Record<string, unknown> {
  const extras = Object.create(null) as Record<string, unknown>;
  for (const [key, value] of Object.entries(record)) {
    if (!knownFields.has(key) && !DANGEROUS_PROTOTYPE_KEYS.has(key)) {
      extras[key] = value;
    }
  }
  return extras;
}

function classifyZodIssue(
  record: Record<string, unknown>,
  issue: z.core.$ZodIssue
): ValidationIssueCode {
  const rootKey = issue.path[0];
  if (typeof rootKey === 'string' && !(rootKey in record)) {
    return 'MISSING_REQUIRED_FIELD';
  }
  if (typeof rootKey === 'string') {
    const rawValue = record[rootKey];
    if (typeof rawValue === 'number' && !Number.isFinite(rawValue)) {
      return 'INVALID_FIELD_VALUE';
    }
    if (issue.code === 'invalid_type') {
      if (rawValue === undefined) {
        return 'MISSING_REQUIRED_FIELD';
      }
      if (rawValue === null && isNullAllowed(record, rootKey)) {
        return 'INVALID_FIELD_VALUE';
      }
      return 'INVALID_FIELD_TYPE';
    }
  }
  if (issue.code === 'invalid_type') {
    return 'INVALID_FIELD_TYPE';
  }
  return 'INVALID_FIELD_VALUE';
}

function isNullAllowed(record: Record<string, unknown>, field: string): boolean {
  if (field !== 'financial_year') return false;
  const form = record['form'];
  return form !== 'Accounts' && form !== 'Annual return';
}

function formatIssuePath(path: PropertyKey[]): string | null {
  if (path.length === 0) return null;
  return path.map((segment) => String(segment)).join('.');
}

function copyKnownFields(
  record: Record<string, unknown>,
  form: FilingForm
): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const fieldName of KNOWN_FILING_FIELDS[form]) {
    if (fieldName in record) {
      fields[fieldName] = record[fieldName];
    }
  }
  return fields;
}

function buildHumanMessage(
  field: string | null,
  code: ValidationIssueCode,
  zodMessage: string,
  receivedValue?: unknown
): string {
  const target = field ? `Field "${field}"` : 'Filing record';
  const receivedHint =
    receivedValue !== undefined &&
    (typeof receivedValue === 'string' || typeof receivedValue === 'number')
      ? ` (received ${JSON.stringify(receivedValue)})`
      : '';
  switch (code) {
    case 'MISSING_REQUIRED_FIELD':
      return `${target} is missing and required for this filing type.`;
    case 'INVALID_FIELD_TYPE':
      return `${target} has an invalid type${receivedHint}: ${zodMessage}`;
    case 'INVALID_FIELD_VALUE':
      return `${target} has an invalid value${receivedHint}: ${zodMessage}`;
    default:
      return `${target}: ${zodMessage}`;
  }
}

function collectValidFields(
  record: Record<string, unknown>,
  form: FilingForm,
  schema: z.ZodObject<z.ZodRawShape>
): Record<string, unknown> {
  const validFields: Record<string, unknown> = {};
  const shape = schema.shape;
  const knownFields = KNOWN_FILING_FIELDS[form];

  for (const fieldName of knownFields) {
    if (!(fieldName in record)) continue;
    const fieldSchema = shape[fieldName];
    if (!fieldSchema) continue;

    const fieldResult = z.safeParse(fieldSchema, record[fieldName]);
    if (fieldResult.success) {
      validFields[fieldName] = record[fieldName];
    }
  }

  return validFields;
}

function validateSingleFiling(rawRecord: unknown, sourceIndex: number): ValidatedFilingEntry {
  if (!isPlainRecord(rawRecord)) {
    const issue: ValidationIssue = {
      code: 'INVALID_FILING_RECORD',
      severity: 'error',
      message: `Filing at index ${String(sourceIndex)} must be a plain JSON object.`,
      field: null,
      sourceIndex,
      filingId: null,
      form: null,
    };

    return {
      sourceIndex,
      status: 'invalid',
      filingId: null,
      form: null,
      original: rawRecord,
      parsed: null,
      validFields: {},
      additionalFields: {},
      issues: [issue],
    };
  }

  const filingId = getOptionalStringField(rawRecord, 'id');
  const rawForm = rawRecord['form'];
  const formLabel = typeof rawForm === 'string' ? rawForm : null;
  const issues: ValidationIssue[] = [];

  if (!('form' in rawRecord) || rawForm === undefined) {
    issues.push({
      code: 'MISSING_REQUIRED_FIELD',
      severity: 'error',
      message: 'Field "form" is missing and required to identify the filing type.',
      field: 'form',
      sourceIndex,
      filingId,
      form: null,
    });
  } else if (typeof rawForm !== 'string') {
    issues.push({
      code: 'INVALID_FIELD_TYPE',
      severity: 'error',
      message: 'Field "form" must be a string representing a supported filing type.',
      field: 'form',
      sourceIndex,
      filingId,
      form: null,
    });
  }

  const parsedForm = filingFormSchema.safeParse(rawForm);
  if (!parsedForm.success) {
    if (typeof rawForm === 'string') {
      issues.push({
        code: 'UNSUPPORTED_FILING_TYPE',
        severity: 'error',
        message: `Unsupported filing type "${rawForm}". Supported types: ${FILING_FORMS.join(', ')}.`,
        field: 'form',
        sourceIndex,
        filingId,
        form: rawForm,
      });
    }

    const baseKnown = new Set<string>(['id', 'form', 'filed', 'financial_year']);
    const validFields: Record<string, unknown> = {};
    if (filingId !== null) validFields['id'] = rawRecord['id'];
    if (nonEmptyStringSchema.safeParse(rawRecord['filed']).success) {
      validFields['filed'] = rawRecord['filed'];
    }
    if (
      rawRecord['financial_year'] === null ||
      nonEmptyStringSchema.safeParse(rawRecord['financial_year']).success
    ) {
      validFields['financial_year'] = rawRecord['financial_year'];
    }

    const additionalFields = extractAdditionalFields(rawRecord, baseKnown);

    return {
      sourceIndex,
      status: Object.keys(validFields).length > 0 ? 'partial' : 'invalid',
      filingId,
      form: formLabel,
      original: rawRecord,
      parsed: null,
      validFields,
      additionalFields,
      issues,
    };
  }

  const form = parsedForm.data;
  const schema = FILING_SCHEMA_MAP[form];
  const knownFields = new Set<string>(KNOWN_FILING_FIELDS[form]);
  const additionalFields = extractAdditionalFields(rawRecord, knownFields);

  for (const extraKey of Object.keys(additionalFields)) {
    issues.push({
      code: 'ADDITIONAL_FILING_FIELD',
      severity: 'info',
      message: `Additional unrecognized field "${extraKey}" was preserved without modification.`,
      field: extraKey,
      sourceIndex,
      filingId,
      form,
    });
  }

  const result = schema.safeParse(rawRecord);
  if (result.success) {
    return {
      sourceIndex,
      status: 'valid',
      filingId,
      form,
      original: rawRecord,
      parsed: result.data as unknown as ValidFiling,
      validFields: copyKnownFields(rawRecord, form),
      additionalFields,
      issues,
    };
  }

  for (const zodIssue of result.error.issues) {
    const field = formatIssuePath(zodIssue.path);
    const code = classifyZodIssue(rawRecord, zodIssue);
    const rootKey = zodIssue.path[0];
    const receivedValue =
      typeof rootKey === 'string' && rootKey in rawRecord ? rawRecord[rootKey] : undefined;
    issues.push({
      code,
      severity: 'error',
      message: buildHumanMessage(field, code, zodIssue.message, receivedValue),
      field,
      sourceIndex,
      filingId,
      form,
    });
  }

  const validFields = collectValidFields(rawRecord, form, schema);
  const hasAnyValidContent = Object.keys(validFields).length > 0;

  return {
    sourceIndex,
    status: hasAnyValidContent ? 'partial' : 'invalid',
    filingId,
    form,
    original: rawRecord,
    parsed: null,
    validFields,
    additionalFields,
    issues,
  };
}

function buildSummary(
  entries: ValidatedFilingEntry[],
  issues: ValidationIssue[],
  rootValid: boolean
) {
  let validCount = 0;
  let partialCount = 0;
  let invalidCount = 0;

  for (const entry of entries) {
    if (entry.status === 'valid') validCount += 1;
    else if (entry.status === 'partial') partialCount += 1;
    else invalidCount += 1;
  }

  let errorCount = 0;
  let warningCount = 0;
  let infoCount = 0;

  for (const issue of issues) {
    if (issue.severity === 'error') errorCount += 1;
    else if (issue.severity === 'warning') warningCount += 1;
    else infoCount += 1;
  }

  return {
    totalFilings: entries.length,
    validCount,
    partialCount,
    invalidCount,
    errorCount,
    warningCount,
    infoCount,
    isUsable: rootValid && validCount > 0,
  };
}

/**
 * Validates a parsed corporate filing dataset without mutating input.
 * Uses partial validation so individual invalid records do not reject
 * an otherwise usable dataset.
 */
export function validateFilingsDataset(input: unknown): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!isPlainRecord(input)) {
    issues.push({
      code: 'INVALID_ROOT_STRUCTURE',
      severity: 'error',
      message: 'Dataset root must be a JSON object containing "company" and "filings".',
      field: null,
      sourceIndex: null,
      filingId: null,
      form: null,
    });

    return {
      status: 'invalid',
      rootValid: false,
      company: null,
      note: null,
      additionalRootFields: {},
      entries: [],
      validFilings: [],
      issues,
      summary: buildSummary([], issues, false),
    };
  }

  const additionalRootFields = extractAdditionalFields(input, KNOWN_ROOT_FIELD_SET);
  for (const extraKey of Object.keys(additionalRootFields)) {
    issues.push({
      code: 'ADDITIONAL_ROOT_FIELD',
      severity: 'info',
      message: `Additional root field "${extraKey}" was preserved without modification.`,
      field: extraKey,
      sourceIndex: null,
      filingId: null,
      form: null,
    });
  }

  let company: string | null = null;
  let companyValid = true;
  if (!('company' in input) || input['company'] === undefined) {
    companyValid = false;
    issues.push({
      code: 'MISSING_REQUIRED_FIELD',
      severity: 'error',
      message: 'Root field "company" is missing and required.',
      field: 'company',
      sourceIndex: null,
      filingId: null,
      form: null,
    });
  } else {
    const companyParsed = nonEmptyStringSchema.safeParse(input['company']);
    if (companyParsed.success) {
      company = companyParsed.data;
    } else {
      companyValid = false;
      issues.push({
        code: typeof input['company'] === 'string' ? 'INVALID_FIELD_VALUE' : 'INVALID_FIELD_TYPE',
        severity: 'error',
        message: 'Root field "company" must be a non-empty string.',
        field: 'company',
        sourceIndex: null,
        filingId: null,
        form: null,
      });
    }
  }

  let note: string | null = null;
  if ('note' in input && input['note'] !== undefined) {
    const noteParsed = nonEmptyStringSchema.safeParse(input['note']);
    if (noteParsed.success) {
      note = noteParsed.data;
    } else {
      issues.push({
        code: typeof input['note'] === 'string' ? 'INVALID_FIELD_VALUE' : 'INVALID_FIELD_TYPE',
        severity: 'warning',
        message: 'Optional root field "note" must be a non-empty string when provided.',
        field: 'note',
        sourceIndex: null,
        filingId: null,
        form: null,
      });
    }
  }

  let filingsValid = true;
  const rawFilings = input['filings'];
  if (!('filings' in input) || rawFilings === undefined) {
    filingsValid = false;
    issues.push({
      code: 'MISSING_REQUIRED_FIELD',
      severity: 'error',
      message: 'Root field "filings" is missing and must be an array of filing records.',
      field: 'filings',
      sourceIndex: null,
      filingId: null,
      form: null,
    });
  } else if (!Array.isArray(rawFilings)) {
    filingsValid = false;
    issues.push({
      code: 'INVALID_ROOT_FIELD',
      severity: 'error',
      message: 'Root field "filings" must be an array of filing records.',
      field: 'filings',
      sourceIndex: null,
      filingId: null,
      form: null,
    });
  }

  const rootValid = companyValid && filingsValid;

  if (!Array.isArray(rawFilings)) {
    return {
      status: 'invalid',
      rootValid: false,
      company,
      note,
      additionalRootFields,
      entries: [],
      validFilings: [],
      issues,
      summary: buildSummary([], issues, false),
    };
  }

  if (rawFilings.length === 0) {
    issues.push({
      code: 'EMPTY_DATASET',
      severity: 'warning',
      message: 'The "filings" array is empty. No filing records are available to process.',
      field: 'filings',
      sourceIndex: null,
      filingId: null,
      form: null,
    });

    return {
      status: rootValid ? 'empty' : 'invalid',
      rootValid,
      company,
      note,
      additionalRootFields,
      entries: [],
      validFilings: [],
      issues,
      summary: buildSummary([], issues, rootValid),
    };
  }

  const entries: ValidatedFilingEntry[] = [];
  const validFilings: ValidFilingReference[] = [];

  for (let index = 0; index < rawFilings.length; index += 1) {
    const entry = validateSingleFiling(rawFilings[index], index);
    entries.push(entry);
    issues.push(...entry.issues);

    if (entry.status === 'valid' && entry.parsed !== null) {
      validFilings.push({
        sourceIndex: entry.sourceIndex,
        filing: entry.parsed,
        additionalFields: entry.additionalFields,
      });
    }
  }

  const summary = buildSummary(entries, issues, rootValid);

  let status: DatasetValidationStatus;
  if (!rootValid || summary.validCount === 0) {
    status = 'invalid';
  } else if (summary.partialCount > 0 || summary.invalidCount > 0) {
    status = 'partial';
  } else {
    status = 'valid';
  }

  return {
    status,
    rootValid,
    company,
    note,
    additionalRootFields,
    entries,
    validFilings,
    issues,
    summary,
  };
}

/**
 * Safely parses a raw JSON string and validates the resulting filing dataset.
 */
export function validateFilingsJson(rawJson: string): ValidationResult {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    const issue: ValidationIssue = {
      code: 'MALFORMED_JSON',
      severity: 'error',
      message: 'Input JSON is empty or not a string.',
      field: null,
      sourceIndex: null,
      filingId: null,
      form: null,
    };

    return {
      status: 'invalid',
      rootValid: false,
      company: null,
      note: null,
      additionalRootFields: {},
      entries: [],
      validFilings: [],
      issues: [issue],
      summary: buildSummary([], [issue], false),
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Unable to parse JSON input.';
    const issue: ValidationIssue = {
      code: 'MALFORMED_JSON',
      severity: 'error',
      message: `Malformed JSON input: ${detail}`,
      field: null,
      sourceIndex: null,
      filingId: null,
      form: null,
    };

    return {
      status: 'invalid',
      rootValid: false,
      company: null,
      note: null,
      additionalRootFields: {},
      entries: [],
      validFilings: [],
      issues: [issue],
      summary: buildSummary([], [issue], false),
    };
  }

  return validateFilingsDataset(parsed);
}
