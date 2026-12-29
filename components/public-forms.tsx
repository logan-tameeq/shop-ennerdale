'use client';
import Link from 'next/link';
import { useState, type FormEvent, type ReactNode } from 'react';
import { send, shrink } from '@/lib/client';
import { AREAS, CATEGORIES, type Shop } from '@/lib/types';
import { BasicFields, Field, HoursFields, hoursDraft, hoursValue, MenuFields, menuDraft, menuValue, newSection, PictureField, PlaceField } from './fields';

function useSend() {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle'), [error, setError] = useState('');
  const run = (kind: string, make: () => Promise<{ data: unknown; image?: File | null }>) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trap = (e.currentTarget.elements.namedItem('website') as HTMLInputElement | null)?.value ?? '';
    setState('busy'); setError('');
    try {
      const { data, image } = await make(), f = new FormData();
      f.set('kind', kind); f.set('data', JSON.stringify(data)); f.set('website', trap);
      if (image) f.set('image', image);
      await send('/api/submissions', 'POST', f);
      setState('done');
    } catch (x) { setError((x as Error).message); setState('idle'); }
  };
  return { state, error, run };
}
const Trap = () => <div className="trap" aria-hidden="true"><label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>;
const End = ({ s, children }: { s: ReturnType<typeof useSend>; children: ReactNode }) => <>{s.error && <p className="error" role="alert">{s.error}</p>}<button className="main" disabled={s.state === 'busy'}>{s.state === 'busy' ? 'Sending…' : children}</button></>;

export function ListingForm() {
  const s = useSend();
  const [v, setV] = useState({ name: '', category: CATEGORIES[0] as string, area: AREAS[0] as string, phone: '', address: '' });
  const [hours, setHours] = useState({ ...hoursDraft(null), known: true });
  const [at, setAt] = useState<[number, number] | null>(null), [logo, setLogo] = useState<File | null>(null);
  if (s.state === 'done') return <div className="done" role="status"><h2>Sent for checking</h2><p>We will phone {v.phone} to confirm {v.name} before it goes live. Once it does, you can add a menu or prices from its page.</p><Link href="/" className="main">Back to the directory</Link></div>;
  return <form onSubmit={s.run('new', async () => { if (!at) throw new Error('Tap the map to show where the business is.'); return { data: { ...v, lat: at[0], lon: at[1], hours: hoursValue(hours) }, image: logo && (await shrink(logo, 400)) }; })}>
    <BasicFields value={v} set={(o) => setV({ ...v, ...o })} phoneNeeded /><PlaceField lat={at?.[0] ?? null} lon={at?.[1] ?? null} set={(a, b) => setAt([a, b])} /><HoursFields value={hours} set={setHours} />
    <PictureField label="Logo or photo of the shop" hint="Optional. JPG, PNG or WebP." file={logo} onFile={setLogo} onClear={() => setLogo(null)} /><Trap /><End s={s}>Send for checking</End></form>;
}

export function MenuForm({ shop }: { shop: Shop }) {
  const s = useSend();
  const [m, setM] = useState(shop.menu.length ? menuDraft(shop.menu) : [newSection()]), [photo, setPhoto] = useState<File | null>(null), [contact, setContact] = useState('');
  if (s.state === 'done') return <div className="done" role="status"><h2>Sent for checking</h2><p>We will phone {contact} to confirm, then it goes live on the {shop.name} page.</p><Link href={`/shop/${shop.slug}`} className="main">Back to {shop.name}</Link></div>;
  return <form onSubmit={s.run('menu', async () => ({ data: { slug: shop.slug, contact, menu: menuValue(m) }, image: photo && (await shrink(photo, 1600)) }))}>
    <PictureField label="Photo of the menu or price list" hint="Take it in daylight, flat on, with every price readable. People can only search for items you type in below." file={photo} current={shop.menuPhoto} onFile={setPhoto} onClear={photo ? () => setPhoto(null) : undefined} />
    <div className="field"><span className="as-label">Items and prices</span><MenuFields value={m} set={setM} /></div>
    <Field label="Your phone number" hint="So we can check that you run this business. We do not show it.">{(id) => <input id={id} type="tel" required maxLength={20} value={contact} onChange={(e) => setContact(e.target.value)} />}</Field><Trap /><End s={s}>Send for checking</End></form>;
}

export function CorrectionForm({ slug }: { slug: string }) {
  const s = useSend();
  const [message, setMessage] = useState(''), [contact, setContact] = useState('');
  if (s.state === 'done') return <p role="status">Thank you. We will check it.</p>;
  return <form onSubmit={s.run('correction', async () => ({ data: { slug, message, contact } }))}>
    <Field label="What needs to change?">{(id) => <textarea id={id} required maxLength={1000} rows={3} value={message} onChange={(e) => setMessage(e.target.value)} />}</Field>
    <Field label="Your phone number (optional)">{(id) => <input id={id} type="tel" maxLength={20} value={contact} onChange={(e) => setContact(e.target.value)} />}</Field><Trap /><End s={s}>Send</End></form>;
}
