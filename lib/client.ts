import type { EventType, Shop } from './types.ts';

export async function send(url: string, method: string, data?: unknown): Promise<any> {
  const form = data instanceof FormData;
  let res: Response;
  try {
    res = await fetch(url, { method, headers: form ? undefined : { 'Content-Type': 'application/json' }, body: form ? data : JSON.stringify(data ?? {}) });
  } catch { throw new Error('No connection. Check your internet and try again.'); }
  const out = await res.json().catch(() => null);
  if (!res.ok) throw new Error(out?.error ?? 'Something went wrong. Try again in a minute.');
  return out;
}

export function track(type: EventType, extra: { slug?: string; term?: string } = {}): void {
  fetch('/api/events', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, ...extra }) }).catch(() => {});
}

/** Shrinks a photo on the phone before sending, to save the owner's data. */
export async function shrink(file: File, width: number): Promise<File> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, width / bmp.width, (width * 2) / bmp.height);
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/webp', 0.86));
    return blob && blob.size < file.size ? new File([blob], 'photo.webp', { type: blob.type }) : file;
  } catch { return file; }
}

export function tripLinks(s: Pick<Shop, 'lat' | 'lon' | 'name' | 'address'>) {
  const at = `${s.lat},${s.lon}`;
  const drop = JSON.stringify({ latitude: s.lat, longitude: s.lon, addressLine1: s.name, addressLine2: `${s.address}, Ennerdale` });
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${at}`,
    waze: `https://waze.com/ul?ll=${at}&navigate=yes`,
    apple: `https://maps.apple.com/?daddr=${at}&dirflg=d`,
    uber: `https://m.uber.com/looking?drop%5B0%5D=${encodeURIComponent(drop)}`,
    bolt: 'https://bolt.eu/en/ride/',
  };
}
export const rand = (n: number) => `R${Number.isInteger(n) ? n : n.toFixed(2)}`;
