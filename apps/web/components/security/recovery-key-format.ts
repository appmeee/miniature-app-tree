const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const RECOVERY_KEY_PREFIX = [0x8b, 0x01];
const RECOVERY_KEY_BYTE_LENGTH = 35;
const RECOVERY_KEY_LEAD = "Es";
const RECOVERY_KEY_THIRD_CHARACTERS = "STU";
const RECOVERY_KEY_TEXT_LENGTH = 48;
const MISTYPED_KEY_LENGTH_SLACK = 2;
const ANY_WHITESPACE = /\s|\u200b|\u200c|\u200d|\u2060/g;
const WHITESPACE_OTHER_THAN_PLAIN_SPACE =
  /[^\S ]|\u200b|\u200c|\u200d|\u2060/g;

export type RestoreInputKind =
  | "recovery-key"
  | "mistyped-recovery-key"
  | "passphrase";

function withoutWhitespace(input: string): string {
  return input.replace(ANY_WHITESPACE, "");
}

export function withPlainSpacesOnly(input: string): string {
  return input.replace(WHITESPACE_OTHER_THAN_PLAIN_SPACE, "");
}

function decodeBase58(text: string): number[] | null {
  const base = BigInt(BASE58_ALPHABET.length);
  let value = BigInt(0);
  for (const character of text) {
    const digit = BASE58_ALPHABET.indexOf(character);
    if (digit < 0) return null;
    value = value * base + BigInt(digit);
  }

  const bytes: number[] = [];
  const byteBase = BigInt(256);
  while (value > BigInt(0)) {
    bytes.unshift(Number(value % byteBase));
    value /= byteBase;
  }

  const leadingZeroBytes = text.length - text.replace(/^1+/, "").length;
  return [...new Array<number>(leadingZeroBytes).fill(0), ...bytes];
}

export function isRecoveryKey(input: string): boolean {
  const bytes = decodeBase58(withoutWhitespace(input));
  if (!bytes || bytes.length !== RECOVERY_KEY_BYTE_LENGTH) return false;

  const hasPrefix = RECOVERY_KEY_PREFIX.every(
    (expected, index) => bytes[index] === expected,
  );
  const parity = bytes.reduce((accumulated, byte) => accumulated ^ byte, 0);
  return hasPrefix && parity === 0;
}

function looksLikeRecoveryKey(input: string): boolean {
  const text = withoutWhitespace(input);
  const lengthOff = Math.abs(text.length - RECOVERY_KEY_TEXT_LENGTH);
  return (
    lengthOff <= MISTYPED_KEY_LENGTH_SLACK &&
    text.startsWith(RECOVERY_KEY_LEAD) &&
    RECOVERY_KEY_THIRD_CHARACTERS.includes(text[RECOVERY_KEY_LEAD.length]) &&
    decodeBase58(text) !== null
  );
}

export function classifyRestoreInput(input: string): RestoreInputKind {
  if (isRecoveryKey(input)) return "recovery-key";
  if (looksLikeRecoveryKey(input)) return "mistyped-recovery-key";
  return "passphrase";
}
