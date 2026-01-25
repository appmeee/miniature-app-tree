/**
 * Privacy Filter Module
 *
 * Handles PII (Personally Identifiable Information) detection and redaction
 * to ensure sensitive data is never sent to the LLM layer.
 */

import type { CompositionContext, RecipientState } from '../world-model/types';

// =============================================================================
// PII TYPE DEFINITIONS
// =============================================================================

/** Types of PII that can be detected */
export type PIIType =
  | 'email'
  | 'phone'
  | 'ssn'
  | 'creditCard'
  | 'ipAddress'
  | 'physicalAddress'
  | 'dateOfBirth'
  | 'accountNumber'
  | 'apiKey'
  | 'passport'
  | 'driverLicense';

/** Result of PII detection scan */
export interface PIIDetectionResult {
  /** Whether any PII was detected */
  hasPII: boolean;
  /** Types of PII that were detected */
  detectedTypes: PIIType[];
  /** Positions and types of detected PII */
  positions: Array<{ start: number; end: number; type: PIIType }>;
}

/** Result of text redaction */
export interface RedactionResult {
  /** The redacted text */
  text: string;
  /** Types of fields that were redacted */
  redactedFields: string[];
}

/** Result of composition context redaction */
export interface CompositionRedactionResult {
  /** The redacted composition context */
  context: CompositionContext;
  /** Types of fields that were redacted */
  redactedFields: string[];
}

/** Result of recipient data redaction */
export interface RecipientRedactionResult {
  /** Privacy-safe summary of recipients */
  summary: string;
  /** Types of fields that were redacted */
  redactedFields: string[];
}

// =============================================================================
// PII PATTERN DEFINITIONS
// =============================================================================

/**
 * Regex patterns for detecting various types of PII.
 * Each pattern is designed to minimize false positives while catching common formats.
 */
export const PII_PATTERNS: Record<PIIType, RegExp> = {
  // Email addresses: stricter format - no consecutive dots, no dot after @
  email: /\b[A-Za-z0-9](?:[A-Za-z0-9._%-]*[A-Za-z0-9])?@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}\b/g,

  // Phone numbers: various formats including international
  // Matches: (123) 456-7890, 123-456-7890, +1-123-456-7890, +44 20 7946 0958
  // Area code is required to avoid matching incomplete 7-digit numbers
  phone:
    /\b(?:\+?1[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)\d{3}[-.\s]?\d{4}\b|\b\+\d{1,3}[-.\s]?\d{1,4}[-.\s]?\d{1,4}[-.\s]?\d{1,9}\b/g,

  // Social Security Numbers: XXX-XX-XXXX or XXXXXXXXX
  ssn: /\b\d{3}[-\s]?\d{2}[-\s]?\d{4}\b/g,

  // Credit card numbers: 13-19 digits with optional separators
  // Matches major card formats: Visa, Mastercard, Amex, Discover
  creditCard:
    /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13}|6(?:011|5[0-9]{2})[0-9]{12}|3(?:0[0-5]|[68][0-9])[0-9]{11})\b|\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g,

  // IP addresses: IPv4 format
  ipAddress:
    /\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g,

  // Physical addresses: Street number + street name + common suffixes
  // Matches patterns like: 123 Main Street, 456 Oak Ave, 789 Pine Blvd #101
  physicalAddress:
    /\b\d{1,5}\s+(?:[A-Za-z]+\s+){1,3}(?:Street|St|Avenue|Ave|Boulevard|Blvd|Road|Rd|Drive|Dr|Lane|Ln|Court|Ct|Way|Place|Pl|Circle|Cir|Highway|Hwy|Parkway|Pkwy)\.?(?:\s*(?:#|Apt\.?|Suite|Ste\.?|Unit)\s*\w+)?\b/gi,

  // Date of birth patterns: MM/DD/YYYY, MM-DD-YYYY, YYYY-MM-DD, DD/MM/YYYY
  // Also matches DOB labels like "DOB: 01/15/1990" or "Birth Date: 1990-01-15"
  dateOfBirth:
    /\b(?:DOB|Date\s+of\s+Birth|Birth\s*Date|Born)[:\s]*\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b|\b(?:DOB|Date\s+of\s+Birth|Birth\s*Date|Born)[:\s]*\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/gi,

  // Account numbers: Bank account patterns (8-17 digits) with optional routing
  // Also matches patterns like "Account #12345678" or "Acct: 12345678"
  accountNumber:
    /\b(?:Account|Acct\.?|A\/C)[#:\s]*\d{8,17}\b|\b(?:Routing|ABA)[#:\s]*\d{9}\b/gi,

  // API keys and tokens: Common patterns from various services
  // Matches: sk_live_xxx, pk_test_xxx, ghp_xxx, xox[bpas]-xxx, AKIA..., etc.
  apiKey:
    /\b(?:sk_(?:live|test)_[A-Za-z0-9]{24,}|pk_(?:live|test)_[A-Za-z0-9]{24,}|ghp_[A-Za-z0-9]{36,}|gho_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{82,}|xox[bpas]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{48,}|AIza[A-Za-z0-9_-]{35}|ya29\.[A-Za-z0-9_-]+|[A-Za-z0-9_-]{32,}\.apps\.googleusercontent\.com)\b/g,

  // Passport numbers: Various formats (US, UK, etc.)
  // US: 9 digits, UK: 9 alphanumeric, etc.
  // Requires "Passport" prefix to avoid false positives on regular numbers
  passport: /\bPassport[#:\s]*[A-Z]{0,2}\d{6,9}\b/gi,

  // Driver's license: Various state formats (alphanumeric, 5-14 chars)
  // Often preceded by "DL", "Driver's License", etc.
  driverLicense:
    /\b(?:DL|Driver'?s?\s*License|License)[#:\s]*[A-Z0-9]{5,14}\b/gi,
};

// =============================================================================
// SENSITIVE FIELD NAMES
// =============================================================================

/**
 * Field names that suggest sensitive content.
 * Used to identify potentially sensitive data in structured objects.
 */
const SENSITIVE_FIELD_NAMES = new Set([
  // Authentication
  'password',
  'passwd',
  'pwd',
  'secret',
  'token',
  'apikey',
  'api_key',
  'apiKey',
  'accesstoken',
  'access_token',
  'accessToken',
  'refreshtoken',
  'refresh_token',
  'refreshToken',
  'bearer',
  'auth',
  'authorization',
  'credentials',
  'privatekey',
  'private_key',
  'privateKey',

  // Personal identification
  'ssn',
  'socialsecurity',
  'social_security',
  'socialSecurity',
  'socialsecuritynumber',
  'social_security_number',
  'socialSecurityNumber',
  'taxid',
  'tax_id',
  'taxId',
  'ein',
  'tin',
  'passport',
  'passportnumber',
  'passport_number',
  'passportNumber',
  'driverslicense',
  'drivers_license',
  'driversLicense',
  'licensenumber',
  'license_number',
  'licenseNumber',

  // Financial
  'creditcard',
  'credit_card',
  'creditCard',
  'cardnumber',
  'card_number',
  'cardNumber',
  'cvv',
  'cvc',
  'cvv2',
  'securitycode',
  'security_code',
  'securityCode',
  'accountnumber',
  'account_number',
  'accountNumber',
  'routingnumber',
  'routing_number',
  'routingNumber',
  'bankaccount',
  'bank_account',
  'bankAccount',
  'iban',
  'swift',
  'bic',

  // Personal data
  'dob',
  'dateofbirth',
  'date_of_birth',
  'dateOfBirth',
  'birthdate',
  'birth_date',
  'birthDate',
  'age',
  'gender',
  'race',
  'ethnicity',
  'religion',
  'sexualorientation',
  'sexual_orientation',
  'sexualOrientation',

  // Contact (when used in certain contexts)
  'phonenumber',
  'phone_number',
  'phoneNumber',
  'mobilenumber',
  'mobile_number',
  'mobileNumber',
  'homeaddress',
  'home_address',
  'homeAddress',
  'streetaddress',
  'street_address',
  'streetAddress',

  // Medical
  'medicalrecord',
  'medical_record',
  'medicalRecord',
  'healthrecord',
  'health_record',
  'healthRecord',
  'diagnosis',
  'prescription',
  'insurance',
  'insuranceid',
  'insurance_id',
  'insuranceId',
  'memberId',
  'member_id',
  'memberid',
]);

// =============================================================================
// CORE FUNCTIONS
// =============================================================================

/**
 * Detects PII in the given text.
 *
 * @param text - The text to scan for PII
 * @returns Detection result with positions and types of detected PII
 */
export function detectPII(text: string): PIIDetectionResult {
  const positions: PIIDetectionResult['positions'] = [];
  const detectedTypes = new Set<PIIType>();

  for (const [type, pattern] of Object.entries(PII_PATTERNS) as [
    PIIType,
    RegExp,
  ][]) {
    // Reset lastIndex for global patterns
    pattern.lastIndex = 0;

    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
      // Validate the match to reduce false positives
      if (isValidPIIMatch(type, match[0])) {
        positions.push({
          start: match.index,
          end: match.index + match[0].length,
          type,
        });
        detectedTypes.add(type);
      }
    }
  }

  // Sort positions by start index for consistent ordering
  positions.sort((a, b) => a.start - b.start);

  // Remove overlapping matches, keeping the longer match
  const filteredPositions = removeOverlappingMatches(positions);

  return {
    hasPII: filteredPositions.length > 0,
    detectedTypes: Array.from(detectedTypes),
    positions: filteredPositions,
  };
}

/**
 * Validates a PII match to reduce false positives.
 *
 * @param type - The type of PII being validated
 * @param match - The matched string
 * @returns Whether the match is likely valid PII
 */
function isValidPIIMatch(type: PIIType, match: string): boolean {
  switch (type) {
    case 'ssn': {
      // Validate SSN format according to SSA rules
      const digits = match.replace(/[-\s]/g, '');
      if (digits.length !== 9) return false;
      if (/^(\d)\1{8}$/.test(digits)) return false; // All same digit
      if (digits === '123456789') return false; // Sequential

      // Extract area, group, and serial numbers
      const area = parseInt(digits.substring(0, 3), 10);
      const group = parseInt(digits.substring(3, 5), 10);
      const serial = parseInt(digits.substring(5, 9), 10);

      // Area number cannot be 000, 666, or 900-999
      if (area === 0 || area === 666 || area >= 900) return false;

      // Group number cannot be 00
      if (group === 0) return false;

      // Serial number cannot be 0000
      if (serial === 0) return false;

      return true;
    }

    case 'creditCard': {
      // Validate using Luhn algorithm
      const digits = match.replace(/[-\s]/g, '');
      return isValidLuhn(digits);
    }

    case 'phone': {
      // Ensure phone has enough digits (at least 10)
      const digits = match.replace(/\D/g, '');
      return digits.length >= 10;
    }

    case 'ipAddress': {
      // Already validated by regex, but double-check octets
      const parts = match.split('.');
      return parts.every((part) => {
        const num = parseInt(part, 10);
        return num >= 0 && num <= 255;
      });
    }

    case 'apiKey': {
      // Ensure sufficient length for meaningful keys
      return match.length >= 20;
    }

    default:
      return true;
  }
}

/**
 * Validates a credit card number using the Luhn algorithm.
 *
 * @param digits - The card number as a string of digits
 * @returns Whether the number passes the Luhn check
 */
function isValidLuhn(digits: string): boolean {
  if (!/^\d+$/.test(digits) || digits.length < 13 || digits.length > 19) {
    return false;
  }

  let sum = 0;
  let isEven = false;

  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits[i], 10);

    if (isEven) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }

    sum += digit;
    isEven = !isEven;
  }

  return sum % 10 === 0;
}

/**
 * Removes overlapping PII matches, keeping the longer match.
 *
 * @param positions - Array of PII positions
 * @returns Filtered array with no overlaps
 */
function removeOverlappingMatches(
  positions: PIIDetectionResult['positions']
): PIIDetectionResult['positions'] {
  if (positions.length === 0) return positions;

  const result: PIIDetectionResult['positions'] = [];
  let current = positions[0];

  for (let i = 1; i < positions.length; i++) {
    const next = positions[i];

    // Check for overlap
    if (next.start < current.end) {
      // Keep the longer match
      if (next.end - next.start > current.end - current.start) {
        current = next;
      }
    } else {
      result.push(current);
      current = next;
    }
  }

  result.push(current);
  return result;
}

/**
 * Redacts PII from text by replacing it with [REDACTED:TYPE] placeholders.
 *
 * @param text - The text to redact
 * @returns The redacted text and list of redacted field types
 */
export function redactPII(text: string): RedactionResult {
  const detection = detectPII(text);

  if (!detection.hasPII) {
    return { text, redactedFields: [] };
  }

  const redactedFields: string[] = [];
  let result = text;

  // Process matches in reverse order to maintain correct positions
  const reversedPositions = [...detection.positions].reverse();

  for (const pos of reversedPositions) {
    const placeholder = `[REDACTED:${pos.type.toUpperCase()}]`;
    result = result.slice(0, pos.start) + placeholder + result.slice(pos.end);

    if (!redactedFields.includes(pos.type)) {
      redactedFields.push(pos.type);
    }
  }

  return { text: result, redactedFields };
}

/**
 * Redacts PII from a CompositionContext.
 * Creates a sanitized copy of the context with PII removed from draft text.
 * Note: Recipient IDs are NOT redacted to preserve lookup capability.
 *
 * @param context - The composition context to redact
 * @returns The redacted context and list of redacted field types
 */
export function redactCompositionContext(
  context: CompositionContext
): CompositionRedactionResult {
  const redactedFields: string[] = [];

  // Redact the draft text
  const draftRedaction = redactPII(context.draftText);
  redactedFields.push(...draftRedaction.redactedFields);

  // Detect PII in recipient IDs but do NOT redact them
  // Recipient IDs are used as keys for lookups in the recipients map,
  // so redacting them would break downstream code that needs to look up recipients.
  // Instead, we just detect and report that PII is present.
  for (const id of context.recipientSet) {
    const idDetection = detectPII(id);
    if (idDetection.hasPII) {
      redactedFields.push(...idDetection.detectedTypes);
    }
  }

  // Create a sanitized copy of the context
  // Keep recipient IDs unchanged to preserve lookup capability
  const redactedContext: CompositionContext = {
    ...context,
    draftText: draftRedaction.text,
    recipientSet: context.recipientSet,
  };

  return {
    context: redactedContext,
    redactedFields: Array.from(new Set(redactedFields)),
  };
}

/**
 * Creates a privacy-safe summary of recipients.
 * Removes PII like email addresses and phone numbers while keeping
 * relationship type, responsiveness, and preferences.
 *
 * @param recipients - Map of recipient states
 * @returns Privacy-safe summary and list of redacted field types
 */
export function redactRecipientData(
  recipients: Map<string, RecipientState>
): RecipientRedactionResult {
  const redactedFields: string[] = [];
  const summaries: string[] = [];

  let index = 0;
  for (const [contactId, state] of Array.from(recipients.entries())) {
    index++;

    // Check if contactId contains PII
    const idDetection = detectPII(contactId);
    if (idDetection.hasPII) {
      redactedFields.push(...idDetection.detectedTypes);
    }

    // Build privacy-safe summary
    const parts: string[] = [`Recipient ${index}:`];

    // Relationship info (safe)
    parts.push(`  Relationship: ${state.relationship.familiarity}`);
    parts.push(`  Responsiveness: ${state.relationship.responsiveness}`);
    parts.push(`  Reciprocity: ${state.relationship.reciprocity}`);

    // Preferences (safe)
    parts.push(`  Prefers: ${state.preferences.brevity} messages`);
    parts.push(`  Communication style: ${state.preferences.directness}`);

    // Time info (safe)
    if (state.timezone) {
      parts.push(`  Timezone: ${state.timezone}`);
    }

    if (state.avgResponseTime !== null) {
      const hours = Math.round(state.avgResponseTime / (1000 * 60 * 60));
      parts.push(`  Avg response: ~${hours}h`);
    }

    summaries.push(parts.join('\n'));
  }

  // Deduplicate redacted fields
  const uniqueRedactedFields = Array.from(new Set(redactedFields));

  return {
    summary: summaries.join('\n\n'),
    redactedFields: uniqueRedactedFields,
  };
}

/**
 * Checks if a field name suggests sensitive content.
 *
 * @param fieldName - The name of the field to check
 * @returns Whether the field name suggests sensitive content
 */
export function isSensitiveField(fieldName: string): boolean {
  // Normalize the field name for comparison
  const normalized = fieldName.toLowerCase().replace(/[-_\s]/g, '');
  return SENSITIVE_FIELD_NAMES.has(normalized);
}

/**
 * Recursively redacts PII from an object, scanning all string values.
 *
 * @param obj - The object to scan and redact
 * @returns The redacted object and list of redacted field types
 */
export function redactObjectPII<T extends Record<string, unknown>>(
  obj: T
): { obj: T; redactedFields: string[] } {
  const redactedFields: string[] = [];

  function processValue(value: unknown): unknown {
    if (typeof value === 'string') {
      const result = redactPII(value);
      redactedFields.push(...result.redactedFields);
      return result.text;
    }

    if (Array.isArray(value)) {
      return value.map(processValue);
    }

    if (value !== null && typeof value === 'object') {
      const result: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(value)) {
        result[key] = processValue(val);
      }
      return result;
    }

    return value;
  }

  const redactedObj = processValue(obj) as T;

  return {
    obj: redactedObj,
    redactedFields: Array.from(new Set(redactedFields)),
  };
}

/**
 * Checks if text contains any PII without returning positions.
 * More efficient than detectPII when you only need a boolean result.
 *
 * @param text - The text to check
 * @returns Whether the text contains PII
 */
export function containsPII(text: string): boolean {
  for (const [type, pattern] of Object.entries(PII_PATTERNS) as [
    PIIType,
    RegExp,
  ][]) {
    pattern.lastIndex = 0;
    const match = pattern.exec(text);
    if (match && isValidPIIMatch(type, match[0])) {
      return true;
    }
  }
  return false;
}

/**
 * Returns the sensitivity level of detected PII.
 * Higher levels indicate more sensitive data.
 *
 * @param types - Array of detected PII types
 * @returns Sensitivity level from 0 (none) to 3 (critical)
 */
export function getSensitivityLevel(types: PIIType[]): 0 | 1 | 2 | 3 {
  if (types.length === 0) return 0;

  // Critical: Financial or identity theft risk
  const criticalTypes: PIIType[] = [
    'ssn',
    'creditCard',
    'accountNumber',
    'apiKey',
    'passport',
    'driverLicense',
  ];
  if (types.some((t) => criticalTypes.includes(t))) return 3;

  // High: Personal identification
  const highTypes: PIIType[] = ['dateOfBirth', 'physicalAddress'];
  if (types.some((t) => highTypes.includes(t))) return 2;

  // Medium: Contact information
  return 1;
}
