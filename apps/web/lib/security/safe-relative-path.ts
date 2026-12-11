function parseUrl(value: string, base?: URL): URL | null {
  try {
    return new URL(value, base);
  } catch {
    return null;
  }
}

export function safeRelativePath(
  value: string | null | undefined,
  base: string,
  fallback = "/app",
): string {
  if (!value) {
    return fallback;
  }
  const baseUrl = parseUrl(base);
  if (!baseUrl) {
    return fallback;
  }
  const parsed = parseUrl(value, baseUrl);
  if (!parsed || parsed.origin !== baseUrl.origin) {
    return fallback;
  }
  const path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
  return path.startsWith("//") ? fallback : path;
}
