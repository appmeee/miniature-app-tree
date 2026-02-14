/**
 * Template Utilities
 *
 * Functions for working with message templates that support variable substitution.
 * Variables are defined using double curly braces: {{variableName}}
 */

/**
 * Regular expression to match template variables like {{name}}, {{date}}, etc.
 * Captures the variable name without the braces.
 */
const VARIABLE_REGEX = /\{\{([a-zA-Z_][a-zA-Z0-9_]*)\}\}/g;

/**
 * Extract all unique variable names from a template string.
 *
 * @param content - Template content with {{variable}} placeholders
 * @returns Array of unique variable names (without braces)
 *
 * @example
 * extractVariables("Hello {{name}}, your meeting is on {{date}}")
 * // Returns: ["name", "date"]
 */
export function extractVariables(content: string): string[] {
  if (!content) return [];

  const matches = content.matchAll(VARIABLE_REGEX);
  const variables = new Set<string>();

  for (const match of matches) {
    variables.add(match[1]);
  }

  return Array.from(variables);
}

/**
 * Apply variable values to a template string.
 * Replaces all {{variable}} placeholders with their corresponding values.
 *
 * @param content - Template content with {{variable}} placeholders
 * @param values - Record mapping variable names to their replacement values
 * @returns The template with all variables substituted
 *
 * @example
 * applyVariables(
 *   "Hello {{name}}, your meeting is on {{date}}",
 *   { name: "John", date: "Monday" }
 * )
 * // Returns: "Hello John, your meeting is on Monday"
 */
export function applyVariables(
  content: string,
  values: Record<string, string>,
): string {
  if (!content) return "";

  return content.replace(VARIABLE_REGEX, (match, variableName) => {
    // If we have a value for this variable, use it; otherwise keep the placeholder
    return values[variableName] !== undefined ? values[variableName] : match;
  });
}

/**
 * Check if a template has any variables that need to be filled.
 *
 * @param content - Template content to check
 * @returns true if the template contains at least one variable
 */
export function hasVariables(content: string): boolean {
  if (!content) return false;
  return VARIABLE_REGEX.test(content);
}

/**
 * Validate that all required variables have been provided.
 *
 * @param content - Template content with variables
 * @param values - Record of provided variable values
 * @returns Array of missing variable names (empty if all provided)
 */
export function getMissingVariables(
  content: string,
  values: Record<string, string>,
): string[] {
  const required = extractVariables(content);
  return required.filter(
    (name) => values[name] === undefined || values[name] === "",
  );
}

/**
 * Preview how a template will look with variables replaced.
 * Missing variables are shown with a placeholder indicator.
 *
 * @param content - Template content
 * @param values - Partial values to apply
 * @returns Preview string with substituted values
 */
export function previewTemplate(
  content: string,
  values: Record<string, string> = {},
): string {
  if (!content) return "";

  return content.replace(VARIABLE_REGEX, (match, variableName) => {
    if (values[variableName] !== undefined && values[variableName] !== "") {
      return values[variableName];
    }
    // Show placeholder for missing values
    return `[${variableName}]`;
  });
}

/**
 * Common template variables that can be auto-filled
 */
export interface AutoFillContext {
  /** Current user's name */
  userName?: string;
  /** Current user's email */
  userEmail?: string;
  /** Recipient's name */
  recipientName?: string;
  /** Recipient's email */
  recipientEmail?: string;
  /** Recipient's first name */
  recipientFirstName?: string;
  /** Recipient's last name */
  recipientLastName?: string;
  /** Recipient's company */
  recipientCompany?: string;
  /** Current date in locale format */
  date?: string;
  /** Current time in locale format */
  time?: string;
  /** Current day of week */
  dayOfWeek?: string;
}

/**
 * Get auto-fill values for common variables based on context.
 *
 * @param context - Context with user and recipient info
 * @returns Record of variable names to values
 */
export function getAutoFillValues(
  context: AutoFillContext,
): Record<string, string> {
  const now = new Date();
  const values: Record<string, string> = {};

  // Date/time variables
  values.date = now.toLocaleDateString();
  values.time = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  values.dayOfWeek = now.toLocaleDateString([], { weekday: "long" });

  // User variables
  if (context.userName) {
    values.userName = context.userName;
    values.myName = context.userName;
    values.name = context.userName; // Alias
  }
  if (context.userEmail) {
    values.userEmail = context.userEmail;
    values.myEmail = context.userEmail;
  }

  // Recipient variables
  if (context.recipientName) {
    values.recipientName = context.recipientName;
    values.recipient = context.recipientName;
    values.theirName = context.recipientName;
  }
  if (context.recipientEmail) {
    values.recipientEmail = context.recipientEmail;
  }

  // Contact-derived variables
  if (context.recipientFirstName) {
    values.firstName = context.recipientFirstName;
  }
  if (context.recipientLastName) {
    values.lastName = context.recipientLastName;
  }
  if (context.recipientCompany) {
    values.company = context.recipientCompany;
  }

  return values;
}

/**
 * Normalize a shortcut string for consistent matching.
 * Removes leading trigger characters, converts to lowercase, trims whitespace.
 *
 * @param shortcut - Raw shortcut string
 * @returns Normalized shortcut
 */
export function normalizeShortcut(shortcut: string): string {
  if (!shortcut) return "";
  // Remove common trigger prefixes and normalize
  return shortcut
    .replace(/^[;:/!]/, "")
    .toLowerCase()
    .trim();
}

/**
 * Check if a typed text matches a template shortcut.
 * Supports trigger prefix (e.g., ";followup" or "/followup")
 *
 * @param typed - Text the user has typed
 * @param shortcut - Template shortcut to match against
 * @param triggerPrefix - Character that triggers shortcut expansion (default: ";")
 * @returns true if the typed text matches the shortcut
 */
export function matchesShortcut(
  typed: string,
  shortcut: string,
  triggerPrefix: string = ";",
): boolean {
  if (!typed || !shortcut) return false;

  const normalizedTyped = typed.toLowerCase().trim();
  const normalizedShortcut = normalizeShortcut(shortcut);

  // Check if typed text starts with trigger and matches shortcut
  if (normalizedTyped.startsWith(triggerPrefix)) {
    const withoutPrefix = normalizedTyped.slice(triggerPrefix.length);
    return withoutPrefix === normalizedShortcut;
  }

  return false;
}
