// cookie-match.mjs — `--domain` filter and `--format curl` line of cdp-cookies (separate module: testable without a CLI).

// Label-boundary domain match (cookie domains may carry a leading dot).
export function domainMatches(cookieDomain, filter) {
  const d = cookieDomain.toLowerCase().replace(/^\./, '');
  const f = filter.toLowerCase().replace(/^\./, '');
  if (/^[\d.]+$/.test(d) || /^[\d.]+$/.test(f)) return d === f;   // IP literals: exact only ("0.0.1" ≠ "127.0.0.1")
  return d === f || d.endsWith('.' + f);
}

// The line is pasted into a shell, and any site the browser visited chooses its cookies: a quote in a name or a
// value must not close the argument.
export function curlCookieArgs(cookies) {
  const pairs = cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  return `-H 'Cookie: ${pairs.replaceAll("'", "'\\''")}'`;
}
