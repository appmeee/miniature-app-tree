const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const RECOVERY_KEY_PREFIX = [0x8b, 0x01];
const RECOVERY_KEY_BYTE_LENGTH = 35;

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
  const bytes = decodeBase58(input.replace(/ /g, ""));
  if (!bytes || bytes.length !== RECOVERY_KEY_BYTE_LENGTH) return false;

  const hasPrefix = RECOVERY_KEY_PREFIX.every(
    (expected, index) => bytes[index] === expected,
  );
  const parity = bytes.reduce((accumulated, byte) => accumulated ^ byte, 0);
  return hasPrefix && parity === 0;
}
