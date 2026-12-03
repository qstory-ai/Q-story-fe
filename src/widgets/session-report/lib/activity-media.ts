export type ActivityImage = { id: string; url: string; status: 'ready' | 'pending' | 'failed' };
export type ActivityPage = { text: string; imageUrl: string };
const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
/** Persisted results must use web images, never temporary camera data or executable URLs. */
export function activityImageUrl(value: unknown): string {
  const url = text(value);
  try { return ['http:', 'https:'].includes(new URL(url).protocol) ? url : ''; } catch { return ''; }
}

export function activityMedia(payload: Record<string, unknown>): { images: ActivityImage[]; pages: ActivityPage[] } {
  const work = object(payload.work);
  const pages = list(payload.pages ?? work.panels).map(value => {
    const page = object(value);
    return { text: text(page.text), imageUrl: activityImageUrl(page.imageUrl) };
  }).filter(page => page.text || page.imageUrl);
  const images: ActivityImage[] = [];
  const seen = new Set<string>();
  const add = (image: ActivityImage) => {
    const key = image.url || image.id;
    if (key && !seen.has(key)) { seen.add(key); images.push(image); }
  };
  for (const page of pages) if (page.imageUrl) add({ id: page.imageUrl, url: page.imageUrl, status: 'ready' });
  const cover = activityImageUrl(work.imageUrl);
  if (cover) add({ id: text(work.imageJobId) || cover, url: cover, status: 'ready' });
  for (const raw of list(payload.images)) {
    const image = object(raw);
    const url = image.status === 'READY' ? activityImageUrl(image.imageUrl) : '';
    add({ id: text(image.id), url, status: url ? 'ready' : image.status === 'FAILED' || image.status === 'READY' ? 'failed' : 'pending' });
  }
  if (!images.length && text(work.imageJobId)) add({ id: text(work.imageJobId), url: '', status: 'pending' });
  return { images, pages };
}
