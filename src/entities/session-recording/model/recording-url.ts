/** rrweb metadata contains the full URL, including printed report and authentication return tokens. */
export function redactRecordingUrl<T extends { timestamp: number }>(event: T): T {
  const meta = event as T & { type?: number; data?: { href?: unknown } };
  if (meta.type !== 4 || typeof meta.data?.href !== 'string') return event;
  try {
    const url = new URL(meta.data.href);
    return { ...event, data: { ...meta.data, href: url.origin + url.pathname } };
  } catch {
    return { ...event, data: { ...meta.data, href: '/' } };
  }
}
