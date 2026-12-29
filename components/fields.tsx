'use client';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { clock, DAYS, parseClock, span, type Week } from '@/lib/hours';
import { AREAS, CATEGORIES, type MenuSection } from '@/lib/types';
import { EnnerdaleMap } from './map';

export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label>{children(id)}{hint && <small>{hint}</small>}</div>;
}
export interface Basics { name: string; category: string; area: string; phone: string; address: string }
export function BasicFields({ value: v, set, phoneNeeded }: { value: Basics; set: (o: Partial<Basics>) => void; phoneNeeded?: boolean }) {
  return <div className="grid">
    <Field label="Business name">{(id) => <input id={id} required maxLength={80} value={v.name} placeholder="As it reads on your sign" onChange={(e) => set({ name: e.target.value })} />}</Field>
    <Field label="Type of business">{(id) => <select id={id} value={v.category} onChange={(e) => set({ category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>}</Field>
    <Field label="Phone number">{(id) => <input id={id} type="tel" required={phoneNeeded} value={v.phone} placeholder="011 855 0000" maxLength={20} onChange={(e) => set({ phone: e.target.value })} />}</Field>
    <Field label="Street address">{(id) => <input id={id} required maxLength={160} value={v.address} placeholder="Number and street" onChange={(e) => set({ address: e.target.value })} />}</Field>
    <Field label="Part of Ennerdale">{(id) => <select id={id} value={v.area} onChange={(e) => set({ area: e.target.value })}>{AREAS.map((a) => <option key={a}>{a}</option>)}</select>}</Field>
  </div>;
}

export type HoursDraft = { known: boolean; days: { from: string; to: string }[][] };
export const hoursDraft = (w: Week | null): HoursDraft => ({ known: !!w, days: w ? w.map((d) => d.map(([a, b]) => ({ from: clock(a), to: clock(b) }))) : DAYS.map((_, i) => (i < 6 ? [{ from: '08:00', to: '17:00' }] : [])) });
export function hoursValue(h: HoursDraft): Week | null {
  if (!h.known) return null;
  return h.days.map((d, i) => d.map(({ from, to }) => {
    const a = parseClock(from), b = parseClock(to);
    if (a === null || b === null) throw new Error(`Check the hours for ${DAYS[i]}.`);
    return span(a % 1440, b);
  }));
}
export function HoursFields({ value: h, set }: { value: HoursDraft; set: (h: HoursDraft) => void }) {
  const day = (i: number, d: HoursDraft['days'][number]) => set({ ...h, days: h.days.map((x, j) => (j === i ? d : x)) });
  return <fieldset className="hours"><legend>Opening hours</legend>
    <label className="tick"><input type="checkbox" checked={!h.known} onChange={(e) => set({ ...h, known: !e.target.checked })} />I do not know the hours</label>
    {h.known && <>{DAYS.map((name, i) => <div key={name} className="hours-day"><label className="tick"><input type="checkbox" checked={h.days[i].length > 0} onChange={(e) => day(i, e.target.checked ? [{ from: '08:00', to: '17:00' }] : [])} />{name}</label>
      <div>{h.days[i].length ? h.days[i].map((s, n) => <span key={n} className="hours-span"><input type="time" aria-label={`${name} opens${n ? ' again' : ''}`} value={s.from} onChange={(e) => day(i, h.days[i].map((x, m) => (m === n ? { ...x, from: e.target.value } : x)))} /> to <input type="time" aria-label={`${name} closes${n ? ' again' : ''}`} value={s.to} onChange={(e) => day(i, h.days[i].map((x, m) => (m === n ? { ...x, to: e.target.value } : x)))} />{n > 0 && <button type="button" className="link" onClick={() => day(i, h.days[i].filter((_, m) => m !== n))}>Remove</button>}</span>) : <span className="muted">Closed</span>}
        {h.days[i].length === 1 && <button type="button" className="link" onClick={() => day(i, [{ from: h.days[i][0].from, to: '13:00' }, { from: '14:00', to: h.days[i][0].to }])}>Add a break</button>}</div></div>)}
      <button type="button" className="link" onClick={() => set({ ...h, days: h.days.map((d, i) => (i < 5 ? h.days[0].map((s) => ({ ...s })) : d)) })}>Copy Monday to all weekdays</button><small>For 24 hours, use 00:00 to 00:00.</small></>}
  </fieldset>;
}

export function PlaceField({ lat, lon, set }: { lat: number | null; lon: number | null; set: (lat: number, lon: number) => void }) {
  const [note, setNote] = useState('');
  return <div className="field"><span className="as-label">Where it is</span><p className="muted">Tap the map to drop the pin on your door.</p>
    <div className="pick"><EnnerdaleMap pins={[]} label="Map. Tap to place the pin" pick={{ lat, lon, onPick: set }} /></div>
    <button type="button" className="second" onClick={() => { setNote('Finding you…'); if (!navigator.geolocation) return setNote('This phone cannot share its location. Tap the map instead.'); navigator.geolocation.getCurrentPosition((p) => { setNote(`Pin placed, accurate to about ${Math.round(p.coords.accuracy)} m. Tap the map to fix it.`); set(+p.coords.latitude.toFixed(6), +p.coords.longitude.toFixed(6)); }, () => setNote('We could not get your location. Tap the map instead.'), { enableHighAccuracy: true, timeout: 15000 }); }}>I am at the shop, use my location</button>
    <small role="status">{note || (lat === null ? 'No pin yet.' : `Pin at ${lat.toFixed(5)}, ${lon!.toFixed(5)}`)}</small></div>;
}

export function PictureField({ label, hint, file, current, onFile, onClear }: { label: string; hint: string; file: File | null; current?: string; onFile: (f: File) => void; onClear?: () => void }) {
  const [url, setUrl] = useState('');
  useEffect(() => { if (!file) return setUrl(''); const u = URL.createObjectURL(file); setUrl(u); return () => URL.revokeObjectURL(u); }, [file]);
  const shown = url || current;
  return <Field label={label} hint={hint}>{(id) => <div className="picture">{shown && <img src={shown} alt="" />}<input id={id} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }} />{shown && onClear && <button type="button" className="link" onClick={onClear}>Remove</button>}</div>}</Field>;
}

type MenuDraft = { name: string; items: { name: string; about: string; price: string; soldOut: boolean }[] }[];
export const menuDraft = (m: MenuSection[]): MenuDraft => m.map((s) => ({ name: s.name, items: s.items.map((i) => ({ ...i, price: i.price === null ? '' : String(i.price) })) }));
export const menuValue = (m: MenuDraft) => m.map((s) => ({ name: s.name, items: s.items.filter((i) => i.name.trim() || i.price).map((i) => ({ ...i, price: i.price === '' ? null : Number(i.price.replace(',', '.')) })) })).filter((s) => s.items.length);
const blank = () => ({ name: '', about: '', price: '', soldOut: false });
export const newSection = (name = '') => ({ name, items: [blank()] });
export function MenuFields({ value: m, set }: { value: MenuDraft; set: (m: MenuDraft) => void }) {
  const section = (i: number, s: MenuDraft[number] | null) => set(s ? m.map((x, j) => (j === i ? s : x)) : m.filter((_, j) => j !== i));
  return <div className="menu-edit">{m.map((s, i) => { const item = (n: number, o: object) => section(i, { ...s, items: s.items.map((x, k) => (k === n ? { ...x, ...o } : x)) });
    return <section key={i}><div className="menu-title"><input aria-label="Section name" required placeholder="Section, like Kotas or Drinks" maxLength={60} value={s.name} onChange={(e) => section(i, { ...s, name: e.target.value })} /><button type="button" className="link" onClick={() => section(i, null)}>Remove section</button></div>
      {s.items.map((x, n) => <div key={n} className="menu-item"><input aria-label="Item name" placeholder="Item" maxLength={80} value={x.name} onChange={(e) => item(n, { name: e.target.value })} /><input aria-label="Description" placeholder="What is in it (optional)" maxLength={160} value={x.about} onChange={(e) => item(n, { about: e.target.value })} /><label className="price"><span>R</span><input aria-label="Price in rand" inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" title="Numbers only, like 45 or 45.50" value={x.price} onChange={(e) => item(n, { price: e.target.value })} /></label><label className="tick"><input type="checkbox" checked={x.soldOut} onChange={(e) => item(n, { soldOut: e.target.checked })} />Sold out</label><button type="button" className="link" aria-label={`Remove ${x.name || 'item'}`} onClick={() => section(i, { ...s, items: s.items.filter((_, k) => k !== n) })}>Remove</button></div>)}
      <button type="button" className="link" onClick={() => section(i, { ...s, items: [...s.items, blank()] })}>Add an item</button></section>; })}
    <button type="button" className="second" onClick={() => set([...m, newSection()])}>Add a section</button></div>;
}
