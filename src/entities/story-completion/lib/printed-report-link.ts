/** Keep the private token in the query, which analytics exclude, rather than in the route path. */
export function printedReportPath(token: string): string {
  return `/report-access?token=${encodeURIComponent(token)}`;
}

export function validPrintedReportToken(token: string | null): token is string {
  return token !== null && /^[A-Za-z0-9_-]{43}$/.test(token);
}
