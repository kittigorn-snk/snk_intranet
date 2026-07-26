/** Same-origin relative path: /foo/bar — rejects protocol-relative //evil.com */
const SAFE_PATH = /^\/(?!\/)[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]*$/;

export function isSafeHttpUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    // Block obvious internal/metadata hosts for popup images / phishing.
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host === "metadata.google.internal" ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^169\.254\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function isSafeAppPath(value: string) {
  return SAFE_PATH.test(value) && value.length <= 500;
}

/** Allow absolute https/http (non-private) or same-origin path. */
export function isSafeAppUrl(value: string) {
  if (isSafeAppPath(value)) return true;
  return isSafeHttpUrl(value);
}

/**
 * Intranet link catalog: any http/https URL, including private LAN hosts
 * (192.168.x, 10.x, .local, etc.). Still rejects javascript:/data:/file:.
 * Use isSafeHttpUrl for remotely fetched assets (SSRF-sensitive).
 */
export function isSafeExternalLink(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
