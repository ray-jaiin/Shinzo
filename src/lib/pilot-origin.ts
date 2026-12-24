// A hosted pilot uses one exact DNS name on standard HTTPS behind a trusted
// TLS terminator. Never construct the allowlist from request headers.
export function pilotOrigin(value: string, hosted: string | undefined) {
  try {
    const url = new URL(value);
    if (url.origin !== value || url.username || url.password) return false;
    if (!hosted) return /^http:\/\/(localhost|127\.0\.0\.1):[1-9]\d*$/.test(value);
    const labels = url.hostname.split(".");
    return hosted === "enabled" && url.protocol === "https:" && !url.port &&
      url.hostname.length <= 253 && labels.length > 1 &&
      /^[a-z]{2,63}$/.test(labels[labels.length-1]) &&
      !/\.(localhost|local|internal)$/.test(url.hostname) &&
      labels.every(x => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x));
  } catch { return false; }
}

export function trustedHost(headers: Pick<Headers,"get">, origin: string) {
  const site = new URL(origin);
  if (headers.get("host") !== site.host) return false;
  if (site.protocol === "http:") return true;
  // The edge MUST replace these headers and prevent direct backend access.
  const forwarded = headers.get("x-forwarded-host");
  return headers.get("x-forwarded-proto") === "https" &&
    (forwarded === null || forwarded === site.host);
}

export function pilotRequest(req: Request, origin: string) {
  const from = req.headers.get("origin");
  return trustedHost(req.headers,origin) &&
    (from === origin || (from === null && req.method === "GET")) &&
    req.headers.get("sec-fetch-site") !== "cross-site";
}

export function sessionFlags(origin: string) {
  return {path:"/", httpOnly:true, sameSite:"lax" as const, secure:origin.startsWith("https:")};
}
