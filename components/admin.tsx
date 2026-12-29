'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';
import { rand, send, shrink } from '@/lib/client';
import { DAYS, dayText } from '@/lib/hours';
import type { Stats } from '@/lib/stats';
import { AREAS, CATEGORIES, type Shop, type Submission } from '@/lib/types';
import { Brand } from './brand';
import { BasicFields, Field, HoursFields, hoursDraft, hoursValue, MenuFields, menuDraft, menuValue, PictureField, PlaceField } from './fields';

function useAct() {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [ok, setOk] = useState('');
  const act = async (fn: () => Promise<string | void>, next?: string) => {
    setBusy(true); setError(''); setOk('');
    try { const m = await fn(); if (next) router.push(next); router.refresh(); if (m) setOk(m); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  return { busy, error, ok, act, note: <>{error && <p className="error" role="alert">{error}</p>}{ok && <p className="ok" role="status">{ok}</p>}</> };
}
const fields = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)); };

export function AdminNav({ name, waiting }: { name: string; waiting: number }) {
  const path = usePathname(), router = useRouter();
  const link = (href: string, text: string, n?: number) => <Link href={href} aria-current={(href === '/admin' ? path === href : path.startsWith(href)) ? 'page' : undefined}>{text}{n ? <b>{n}</b> : null}</Link>;
  return <header className="admin-top"><Brand href="/admin" /><nav aria-label="Admin">{link('/admin', 'Overview')}{link('/admin/listings', 'Listings')}{link('/admin/to-check', 'To check', waiting)}{link('/admin/people', 'People')}</nav>
    <div><Link href="/">View the site</Link><button type="button" className="link" onClick={async () => { await send('/api/admin/logout', 'POST').catch(() => {}); router.push('/admin/login'); router.refresh(); }}>Sign out {name}</button></div></header>;
}

export function SignIn({ setup }: { setup: boolean }) {
  const { busy, note, act } = useAct();
  return <form onSubmit={(e) => { const f = fields(e); act(() => send(setup ? '/api/admin/setup' : '/api/admin/login', 'POST', f).then(() => {}), '/admin'); }}>
    {setup && <><Field label="Setup code" hint="The SETUP_CODE value from the site settings.">{(id) => <input id={id} name="code" type="password" required autoComplete="off" />}</Field><Field label="Your name">{(id) => <input id={id} name="name" required maxLength={60} autoComplete="name" />}</Field></>}
    <Field label="Email">{(id) => <input id={id} name="email" type="email" required autoComplete="username" />}</Field>
    <Field label="Password" hint={setup ? 'At least 12 characters.' : undefined}>{(id) => <input id={id} name="password" type="password" required minLength={setup ? 12 : undefined} autoComplete={setup ? 'new-password' : 'current-password'} />}</Field>
    {note}<button className="main" disabled={busy}>{setup ? 'Create the first admin' : 'Sign in'}</button></form>;
}

export function Chart({ days }: { days: Stats['days'] }) {
  const [on, setOn] = useState(days.length - 1);
  const raw = Math.max(4, ...days.map((d) => d.visits)), step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => raw / s <= 4) ?? Math.ceil(raw / 4), max = Math.ceil(raw / step) * step;
  const x = (i: number) => ((i + 0.5) / days.length) * 100, y = (v: number) => (v / max) * 100;
  const label = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  return <figure className="chart"><figcaption><h2>Visits a day</h2><span aria-live="polite">{label(days[on].day)}: <b>{days[on].visits}</b></span></figcaption>
    <div className="plot" onMouseLeave={() => setOn(days.length - 1)}>{Array.from({ length: max / step + 1 }, (_, i) => <span key={i} className="line" style={{ bottom: `${y(i * step)}%` }}><small>{i * step}</small></span>)}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`Visits a day over ${days.length} days`}><polyline points={days.map((d, i) => `${x(i)},${100 - y(d.visits)}`).join(' ')} /></svg>
      <i style={{ left: `${x(on)}%`, bottom: `${y(days[on].visits)}%` }} /><div className="hover">{days.map((d, i) => <span key={d.day} onMouseEnter={() => setOn(i)} onPointerDown={() => setOn(i)} />)}</div></div>
    <div className="ends"><span>{label(days[0].day)}</span><span>Today</span></div>
    <details><summary>See the numbers</summary><table><thead><tr><th scope="col">Day</th><th scope="col">Visits</th></tr></thead><tbody>{[...days].reverse().map((d) => <tr key={d.day}><th scope="row">{label(d.day)}</th><td>{d.visits}</td></tr>)}</tbody></table></details></figure>;
}

const GAPS: [string, (s: Shop) => boolean][] = [['All', () => true], ['No phone', (s) => !s.phone], ['No hours', (s) => !s.hours], ['No logo', (s) => !s.logo], ['Not confirmed', (s) => !s.confirmed], ['Hidden', (s) => s.hidden]];
export function Listings({ shops }: { shops: Shop[] }) {
  const [q, setQ] = useState(''), [gap, setGap] = useState(0);
  const rows = useMemo(() => shops.filter(GAPS[gap][1]).filter((s) => `${s.name} ${s.address} ${s.category}`.toLowerCase().includes(q.toLowerCase().trim())), [shops, q, gap]);
  return <><div className="page-head"><h1>Listings</h1><Link href="/admin/listings/new" className="main">Add a business</Link></div>
    <div className="tools"><input type="search" aria-label="Find a listing" placeholder="Find a listing" value={q} onChange={(e) => setQ(e.target.value)} /><label>Show <select value={gap} onChange={(e) => setGap(+e.target.value)}>{GAPS.map(([n, f], i) => <option key={n} value={i}>{n} ({shops.filter(f).length})</option>)}</select></label></div>
    <div className="scroll"><table className="rows"><thead><tr><th scope="col">Business</th><th scope="col">Type</th><th scope="col">Phone</th><th scope="col">Hours</th><th scope="col">Status</th></tr></thead><tbody>
      {rows.map((s) => <tr key={s.id}><th scope="row"><Link href={`/admin/listings/${s.id}`}>{s.name}</Link><small>{s.address}</small></th><td>{s.category}</td><td className={s.phone ? '' : 'missing'}>{s.phone || 'Missing'}</td><td className={s.hours ? '' : 'missing'}>{s.hours ? 'Listed' : 'Missing'}</td><td>{s.hidden ? 'Hidden' : s.confirmed ? 'Confirmed' : 'Not confirmed'}</td></tr>)}</tbody></table>{!rows.length && <p className="muted">No listings match.</p>}</div></>;
}

export function Editor({ shop }: { shop: Shop | null }) {
  const { busy, note, act } = useAct();
  const [v, setV] = useState({ name: shop?.name ?? '', category: shop?.category ?? CATEGORIES[0], area: shop?.area ?? AREAS[0], phone: shop?.phone ?? '', address: shop?.address ?? '', confirmed: shop?.confirmed ?? false, hidden: shop?.hidden ?? false });
  const [at, setAt] = useState<[number, number] | null>(shop ? [shop.lat, shop.lon] : null);
  const [hours, setHours] = useState(hoursDraft(shop?.hours ?? null)), [menu, setMenu] = useState(menuDraft(shop?.menu ?? []));
  const [logo, setLogo] = useState(shop?.logo ?? ''), [logoFile, setLogoFile] = useState<File | null>(null), [photo, setPhoto] = useState(shop?.menuPhoto ?? ''), [photoFile, setPhotoFile] = useState<File | null>(null);
  const upload = async (file: File, use: string) => { const f = new FormData(); f.set('image', await shrink(file, use === 'menu' ? 1600 : 400)); f.set('use', use); return (await send('/api/admin/upload', 'POST', f)).url as string; };
  const save = async () => {
    if (!at) throw new Error('Tap the map to place the pin.');
    const [l, p] = [logoFile ? await upload(logoFile, 'logo') : logo, photoFile ? await upload(photoFile, 'menu') : photo];
    setLogo(l); setLogoFile(null); setPhoto(p); setPhotoFile(null);
    await send(shop ? `/api/admin/shops/${shop.id}` : '/api/admin/shops', shop ? 'PUT' : 'POST', { ...v, lat: at[0], lon: at[1], hours: hoursValue(hours), menu: menuValue(menu), logo: l, menuPhoto: p });
    return 'Saved';
  };
  return <form className="editor" onSubmit={(e) => { e.preventDefault(); act(save, shop ? undefined : '/admin/listings'); }}>
    <div className="page-head"><h1>{shop ? shop.name : 'Add a business'}</h1>{shop && !shop.hidden && <Link href={`/shop/${shop.slug}`}>View on the site</Link>}</div>
    <BasicFields value={v} set={(o) => setV({ ...v, ...o })} />
    <div className="ticks"><label className="tick"><input type="checkbox" checked={v.confirmed} onChange={(e) => setV({ ...v, confirmed: e.target.checked })} />We confirmed these details</label><label className="tick"><input type="checkbox" checked={v.hidden} onChange={(e) => setV({ ...v, hidden: e.target.checked })} />Hide from the site</label></div>
    <PictureField label="Logo" hint="JPG, PNG or WebP." file={logoFile} current={logo} onFile={setLogoFile} onClear={() => { setLogoFile(null); setLogo(''); }} />
    <HoursFields value={hours} set={setHours} /><PlaceField lat={at?.[0] ?? null} lon={at?.[1] ?? null} set={(a, b) => setAt([a, b])} />
    <div className="field"><span className="as-label">Menu or products</span><MenuFields value={menu} set={setMenu} /></div>
    <PictureField label="Photo of the menu or price list" hint="JPG, PNG or WebP." file={photoFile} current={photo} onFile={setPhotoFile} onClear={() => { setPhotoFile(null); setPhoto(''); }} />
    <div className="save">{note}<button className="main" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>{shop && <button type="button" className="link danger" disabled={busy} onClick={() => { if (confirm(`Delete ${shop.name} for good? Its menu and stats go too. To take it off the site and keep it, use Hide instead.`)) act(() => send(`/api/admin/shops/${shop.id}`, 'DELETE').then(() => {}), '/admin/listings'); }}>Delete this listing</button>}</div></form>;
}

export function Queue({ items }: { items: Submission[] }) {
  const { busy, note, act } = useAct();
  const close = (id: number, approve: boolean) => act(async () => { await send(`/api/admin/submissions/${id}`, 'POST', { approve }); });
  return <><h1>To check</h1><p className="lead">New listings and menus go live only when one of you approves them.</p>{note}
    {items.map((x) => { const p = x.payload, n = p.shop; return <article key={x.id} className="check"><h2>{x.kind === 'new' ? `New: ${n?.name}` : x.kind === 'menu' ? `Menu for ${x.shopName}` : `Correction for ${x.shopName}`}</h2>
      <p className="muted">Sent {new Date(x.createdAt).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Johannesburg' })}. {x.contact ? <>Phone <a href={`tel:${x.contact.replace(/ /g, '')}`}>{x.contact}</a> to confirm.</> : 'No phone number given.'}</p>
      {n && <div className="check-new">{n.logo && <img src={n.logo} alt="Logo they sent" />}<dl><div><dt>Type</dt><dd>{n.category}</dd></div><div><dt>Address</dt><dd>{n.address}, {n.area}</dd></div><div><dt>Pin</dt><dd><a href={`https://www.google.com/maps?q=${n.lat},${n.lon}`} target="_blank" rel="noopener">Check it on Google Maps</a></dd></div>{DAYS.map((d, i) => <div key={d}><dt>{d}</dt><dd>{dayText(n.hours, i)}</dd></div>)}</dl></div>}
      {p.message && <blockquote>{p.message}</blockquote>}{p.menuPhoto && <a href={p.menuPhoto} target="_blank" rel="noopener"><img className="check-photo" src={p.menuPhoto} alt="Menu photo they sent" /></a>}
      {p.menu?.map((m) => <div key={m.name} className="menu"><h4>{m.name}</h4>{m.items.map((i, k) => <p key={k}><span>{i.name}<small>{i.about}</small></span>{i.price !== null && <b>{rand(i.price)}</b>}</p>)}</div>)}
      <div className="acts">{x.kind === 'correction' ? <><Link className="main" href={`/admin/listings/${x.shopId}`}>Open the listing</Link><button type="button" className="second" disabled={busy} onClick={() => close(x.id, true)}>Mark as done</button></> : <><button type="button" className="main" disabled={busy} onClick={() => close(x.id, true)}>Approve</button><button type="button" className="second" disabled={busy} onClick={() => close(x.id, false)}>Decline</button></>}</div></article>; })}
    {!items.length && <p>All checked. New listings, menus and corrections will show up here.</p>}</>;
}

export function People({ people, me, log }: { people: { id: number; name: string; email: string }[]; me: number; log: { who: string; what: string; at: string }[] }) {
  const add = useAct(), pass = useAct(), [key, setKey] = useState(0);
  return <><h1>People with access</h1><p className="lead">Everyone here can do everything in this panel.</p>
    <ul className="people">{people.map((p) => <li key={p.id}><span><strong>{p.name}</strong><small>{p.email}</small></span>{p.id === me ? <span className="muted">You</span> : <button type="button" className="link danger" disabled={add.busy} onClick={() => { if (confirm(`Remove access for ${p.name}?`)) add.act(() => send(`/api/admin/people/${p.id}`, 'DELETE').then(() => 'Access removed')); }}>Remove</button>}</li>)}</ul>{add.note}
    <div className="two"><form key={`a${key}`} onSubmit={(e) => { const f = fields(e); add.act(async () => { await send('/api/admin/people', 'POST', f); setKey(key + 1); return 'Access given. Share the password with them in person, and ask them to change it here.'; }); }}><h2>Give someone access</h2><Field label="Name">{(id) => <input id={id} name="name" required maxLength={60} autoComplete="off" />}</Field><Field label="Email">{(id) => <input id={id} name="email" type="email" required autoComplete="off" />}</Field><Field label="First password" hint="At least 12 characters.">{(id) => <input id={id} name="password" type="password" required minLength={12} autoComplete="new-password" />}</Field><button className="main" disabled={add.busy}>Give access</button></form>
      <form onSubmit={(e) => { const f = fields(e), el = e.currentTarget; pass.act(async () => { await send('/api/admin/password', 'POST', f); el.reset(); return 'Password changed. Your other devices are signed out.'; }); }}><h2>Change your password</h2><Field label="Current password">{(id) => <input id={id} name="current" type="password" required autoComplete="current-password" />}</Field><Field label="New password" hint="At least 12 characters.">{(id) => <input id={id} name="next" type="password" required minLength={12} autoComplete="new-password" />}</Field>{pass.note}<button className="main" disabled={pass.busy}>Change password</button></form></div>
    <h2>Latest changes</h2><ul className="log">{log.map((l, i) => <li key={i}><span>{l.what}</span><small>{l.who}, {new Date(l.at).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Johannesburg' })}</small></li>)}</ul></>;
}
