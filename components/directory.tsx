'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { rand, track, tripLinks } from '@/lib/client';
import { clock, DAYS, dayText, isOpen, nowInSA, status } from '@/lib/hours';
import { AREAS, CATEGORIES, type EventType, type Shop } from '@/lib/types';
import { Brand } from './brand';
import { CorrectionForm } from './public-forms';
import { EnnerdaleMap } from './map';

const CAT_WORDS = ['groceries', 'food', 'health care', 'hair and beauty', 'hardware', 'car and fuel stops', 'clothing', 'banking', 'services'];
const AREA_WORDS = ['Town Road', 'Percy Street', 'Mid-Ennerdale', 'Olympus Road', 'Extensions 8 and 9', 'Ennerdale South'];
type View = 'list' | 'map' | 'hours';
type Placed = Shop & { st: ReturnType<typeof status> };

const metres = (a: Shop, b: Shop) => Math.hypot((a.lon - b.lon) * 99700, (a.lat - b.lat) * 110800);
const far = (m: number) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);

export function Directory({ shops, start }: { shops: Shop[]; start: { day: number; t: number } }) {
  const path = usePathname();
  const slug = path.startsWith('/shop/') ? decodeURIComponent(path.slice(6)) : null;
  const [when, setWhen] = useState({ ...start, live: true });
  const [cat, setCat] = useState(-1), [area, setArea] = useState(-1), [q, setQ] = useState(''), [view, setView] = useState<View>('list');
  const [going, setGoing] = useState<Shop | null>(null);
  const cameFrom = useRef<View>('list');

  useEffect(() => {
    const tick = () => setWhen((w) => (w.live ? { ...nowInSA(), live: true } : w));
    tick();
    const id = setInterval(tick, 20_000);
    try { if (!sessionStorage.getItem('visit')) { sessionStorage.setItem('visit', '1'); track('visit'); } } catch { /* storage is off */ }
    return () => clearInterval(id);
  }, []);
  const found = shops.find((s) => s.slug === slug) ?? null;
  useEffect(() => { if (found) track('shop', { slug: found.slug }); }, [found?.slug]);

  const base = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return shops.filter((s) => {
      if (cat >= 0 && s.category !== CATEGORIES[cat]) return false;
      if (area >= 0 && s.area !== AREAS[area]) return false;
      const hay = `${s.name} ${s.category} ${s.address} ${s.area} ${s.menu.flatMap((m) => [m.name, ...m.items.map((i) => i.name)]).join(' ')}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [shops, cat, area, q]);
  const placed: Placed[] = useMemo(() => base.map((s) => ({ ...s, st: status(s.hours, when.day, when.t) })), [base, when.day, when.t]);
  const rank = { open: 0, soon: 0, closed: 1, unknown: 2 };
  const list = useMemo(() => [...placed].sort((a, b) => rank[a.st.state] - rank[b.st.state] || Number(!!b.logo) - Number(!!a.logo) || a.name.localeCompare(b.name)), [placed]);
  const openNow = placed.filter((s) => rank[s.st.state] === 0).length;

  useEffect(() => {
    if (base.length || q.trim().length < 3) return;
    const id = setTimeout(() => track('search_miss', { term: q }), 1800);
    return () => clearTimeout(id);
  }, [q, base.length]);

  const pins = useMemo(() => {
    const on = found && !placed.some((s) => s.id === found.id) ? [...placed, { ...found, st: status(found.hours, when.day, when.t) }] : placed;
    return on.map((s) => ({ id: s.id, name: s.name, lat: s.lat, lon: s.lon, state: s.st.state }));
  }, [placed, found, when.day, when.t]);
  const bars = useMemo(() => Array.from({ length: 48 }, (_, i) => base.filter((s) => isOpen(s.hours, when.day, i * 30)).length), [base, when.day]);

  function show(s: Shop) { if (!found) cameFrom.current = view; if (view === 'hours') setView('list'); window.history.pushState(null, '', `/shop/${s.slug}`); }
  function back() { setView(cameFrom.current); window.history.pushState(null, '', '/'); }
  function pickView(v: View) { setView(v); cameFrom.current = v; if (found) window.history.pushState(null, '', '/'); }

  const count = `${openNow} of ${placed.length} open ${when.live ? 'now' : `at ${clock(when.t)}`}`;
  const time = (
    <div className="time">
      <output>{clock(when.t)}</output>
      <div className="time-track">
        <div className="bars" aria-hidden="true">{bars.map((n, i) => <i key={i} className={i === Math.floor(when.t / 30) ? 'on' : ''} style={{ height: `${Math.max(4, (n / Math.max(1, ...bars)) * 100)}%` }} />)}</div>
        <input type="range" min={0} max={1435} step={5} value={when.t} aria-label="Time of day" aria-valuetext={clock(when.t)} onChange={(e) => setWhen({ day: when.day, t: +e.target.value, live: false })} />
      </div>
      <button type="button" className="quiet" disabled={when.live} onClick={() => setWhen({ ...nowInSA(), live: true })}>{when.live ? 'Live' : 'Back to now'}</button>
    </div>
  );

  return (
    <div className="site">
      <header className="top">
        <Brand />
        <input type="search" className="search" placeholder="Search shops, streets or menu items" aria-label="Search shops, streets or menu items" value={q} maxLength={60} onChange={(e) => { setQ(e.target.value); if (found) back(); }} />
        <Link href="/list-your-business" className="top-link">List your business</Link>
      </header>
      <div className="ask">
        <h1>Show me{' '}
          <select aria-label="Type of place" value={cat} onChange={(e) => { setCat(+e.target.value); if (found) back(); }}><option value={-1}>every place</option>{CAT_WORDS.map((w, i) => <option key={w} value={i}>{w}</option>)}</select>{' '}around{' '}
          <select aria-label="Part of Ennerdale" value={area} onChange={(e) => { setArea(+e.target.value); if (found) back(); }}><option value={-1}>Ennerdale</option>{AREA_WORDS.map((w, i) => <option key={w} value={i}>{w}</option>)}</select>{' '}on{' '}
          <select aria-label="Day" value={when.day} onChange={(e) => setWhen({ day: +e.target.value, t: when.t, live: false })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
        </h1>
        <div className="views" role="group" aria-label="View">
          {(['list', 'map', 'hours'] as const).map((v) => <button key={v} type="button" className={`v-${v}`} aria-pressed={view === v} onClick={() => pickView(v)}>{v === 'list' ? 'List' : v === 'map' ? 'Map' : 'Opening hours'}</button>)}
        </div>
      </div>

      {view !== 'hours' ? (
        <div className="split" data-view={found ? 'shop' : view}>
          <main className="panel">
            {found ? <Detail key={found.id} shop={found} all={shops} when={when} back={back} show={show} go={() => setGoing(found)} /> : slug ? (
              <div className="empty"><p>That listing is no longer here.</p><button type="button" className="main" onClick={back}>See every place</button></div>
            ) : <>
              <p className="count" aria-live="polite">{count}</p>
              <ul className="list">{list.map((s) => <li key={s.id}><a href={`/shop/${s.slug}`} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); show(s); }}><span><strong>{s.name}</strong><span>{s.address}</span><em className={s.st.state}>{s.st.text}</em></span>{s.logo && <img src={s.logo} alt="" loading="lazy" />}</a></li>)}</ul>
              {!list.length && <Nothing clear={() => { setQ(''); setCat(-1); setArea(-1); }} />}
            </>}
          </main>
          <section className="mapside"><EnnerdaleMap pins={pins} selected={found?.id ?? null} label="Map of Ennerdale" onSelect={(id) => show(shops.find((s) => s.id === id)!)} />
            <ul className="key"><li className="open">Open</li><li className="closed">Closed</li><li className="unknown">Hours not listed</li></ul></section>
          {time}
        </div>
      ) : <Timetable shops={placed} when={when} setT={(t) => setWhen({ day: when.day, t, live: false })} now={() => setWhen({ ...nowInSA(), live: true })} count={count} show={show} clear={() => { setQ(''); setCat(-1); setArea(-1); }} />}
      {going && <Trip shop={going} close={() => setGoing(null)} />}
    </div>
  );
}

function Nothing({ clear }: { clear: () => void }) {
  return <div className="empty"><p>Nothing matches that yet.</p><button type="button" className="main" onClick={clear}>See every place</button><p><Link href="/list-your-business">Know a business that should be here? Add it</Link></p></div>;
}

function Timetable({ shops, when, setT, now, count, show, clear }: { shops: Placed[]; when: { day: number; t: number; live: boolean }; setT: (t: number) => void; now: () => void; count: string; show: (s: Shop) => void; clear: () => void }) {
  const from = 300, to = 1440, at = (t: number) => Math.max(0, Math.min(100, ((t - from) / (to - from)) * 100));
  const end = (s: Shop) => (!s.hours ? -2 : s.hours[when.day].length ? Math.max(...s.hours[when.day].map((x) => x[1])) : -1);
  const rows = [...shops].sort((a, b) => end(b) - end(a) || a.name.localeCompare(b.name));
  return (
    <main className="timetable">
      <div className="tt-head"><p className="count" aria-live="polite">{count}</p>
        <div className="tt-scale"><div aria-hidden="true">{[300, 540, 780, 1020, 1260, 1440].map((t) => <span key={t} style={{ left: `${at(t)}%` }}>{t === 1440 ? '24:00' : clock(t)}</span>)}</div>
          <input type="range" min={from} max={1435} step={5} value={Math.max(from, when.t)} aria-label="Time of day" aria-valuetext={clock(when.t)} onChange={(e) => setT(+e.target.value)} /></div>
        <div className="tt-now"><button type="button" className="quiet" disabled={when.live} onClick={now}>{when.live ? 'Live' : 'Back to now'}</button><output>{clock(when.t)}</output></div></div>
      {rows.map((s) => <a key={s.id} className="tt-row" href={`/shop/${s.slug}`} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); show(s); }}>
        <strong>{s.name}</strong>
        <span className={s.hours ? 'tt-bar' : 'tt-bar none'} aria-hidden="true">{s.hours && [...s.hours[when.day], ...s.hours[(when.day + 6) % 7].filter(([, b]) => b > 1440).map(([, b]): [number, number] => [0, b - 1440])].filter(([, b]) => b > from).map(([a, b]) => <i key={a} style={{ left: `${at(a)}%`, width: `${at(b) - at(a)}%` }} />)}<u style={{ left: `${at(when.t)}%` }} /></span>
        <em className={s.st.state}>{s.st.text}</em></a>)}
      {!rows.length && <Nothing clear={clear} />}
    </main>
  );
}

function Detail({ shop: s, all, when, back, show, go }: { shop: Shop; all: Shop[]; when: { day: number; t: number }; back: () => void; show: (s: Shop) => void; go: () => void }) {
  const st = status(s.hours, when.day, when.t);
  const [copied, setCopied] = useState(false), [fixing, setFixing] = useState(false), [photo, setPhoto] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => { top.current?.focus(); }, []);
  const near = useMemo(() => all.filter((x) => x.id !== s.id).sort((a, b) => metres(a, s) - metres(b, s)).slice(0, 3), [all, s]);
  return (
    <article className="detail">
      <button type="button" className="back" onClick={back}>Back to results</button>
      <div className="detail-head"><div><h2 ref={top} tabIndex={-1}>{s.name}</h2><p className={`st ${st.state}`}>{st.text}</p></div>{s.logo && <img src={s.logo} alt="" />}</div>
      <div className="acts"><button type="button" className="main" onClick={go}>Get there</button>{s.phone && <a className="second" href={`tel:${s.phone.replace(/ /g, '')}`} onClick={() => track('call', { slug: s.slug })}>Call {s.phone}</a>}</div>
      <p className="where">{s.address}<br /><span>{s.area}</span></p>
      <p className="coords"><span>{s.lat.toFixed(5)}, {s.lon.toFixed(5)}</span><button type="button" className="link" onClick={() => navigator.clipboard?.writeText(`${s.lat}, ${s.lon}`).then(() => setCopied(true), () => {})}>{copied ? 'Copied' : 'Copy location'}</button></p>
      {(s.menu.length > 0 || s.menuPhoto) && <section><h3>{s.category === 'Food' ? 'Menu' : 'Products and prices'}</h3>
        {s.menu.map((m) => <div key={m.name} className="menu"><h4>{m.name}</h4>{m.items.map((i, n) => <p key={n} className={i.soldOut ? 'out' : ''}><span>{i.name}<small>{i.soldOut ? 'Sold out' : i.about}</small></span>{i.price !== null && <b>{rand(i.price)}</b>}</p>)}</div>)}
        {s.menuPhoto && <button type="button" className={photo ? 'menu-photo big' : 'menu-photo'} aria-expanded={photo} onClick={() => setPhoto(!photo)}><img src={s.menuPhoto} alt={`Menu for ${s.name}`} loading="lazy" /><span>{photo ? 'Make smaller' : 'Tap to enlarge'}</span></button>}
      </section>}
      <section><h3>Opening hours</h3><dl className="week">{DAYS.map((d, i) => <div key={d} className={i === when.day ? 'today' : ''}><dt>{d}</dt><dd>{dayText(s.hours, i)}</dd></div>)}</dl></section>
      <section><h3>Closest to here</h3><ul className="near">{near.map((n) => <li key={n.id}><button type="button" onClick={() => show(n)}><span>{n.name}</span><span>{far(metres(n, s))}</span></button></li>)}</ul></section>
      <section className="own">{!s.confirmed && <p>These details come from public listings. Phone ahead before a long trip.</p>}
        <Link href={`/shop/${s.slug}/menu`}>Your business? Add {s.category === 'Food' ? 'your menu' : 'products and prices'}</Link>
        <button type="button" className="link" aria-expanded={fixing} onClick={() => setFixing(!fixing)}>Something wrong? Tell us</button>
        {fixing && <CorrectionForm slug={s.slug} />}</section>
    </article>
  );
}

const APPS: [EventType & keyof ReturnType<typeof tripLinks>, string, string][] = [['google', 'Google Maps', 'Route is set for you'], ['waze', 'Waze', 'Route is set for you'], ['apple', 'Apple Maps', 'Route is set for you'], ['uber', 'Uber', 'This shop is set as your drop-off'], ['bolt', 'Bolt', 'We copy the address. Paste it as your drop-off']];
function Trip({ shop: s, close }: { shop: Shop; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), links = tripLinks(s);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  const row = ([key, name, note]: (typeof APPS)[number]) => <a key={key} href={links[key]} target="_blank" rel="noopener" onClick={() => { track(key, { slug: s.slug }); if (key === 'bolt') navigator.clipboard?.writeText(`${s.name}, ${s.address}, Ennerdale`).catch(() => {}); }}><strong>{name}</strong><span>{note}</span></a>;
  return (
    <dialog ref={ref} className="trip" aria-labelledby="trip-title" onClose={close} onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close(); }}>
      <div><button type="button" className="close" aria-label="Close" onClick={() => ref.current?.close()}>×</button>
        <h2 id="trip-title">Get to {s.name}</h2><p>{s.address}</p><h3>Drive there</h3>{APPS.slice(0, 3).map(row)}<h3>Order a ride</h3>{APPS.slice(3).map(row)}</div>
    </dialog>
  );
}
