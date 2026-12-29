'use client';
import { memo, useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import type { State } from '@/lib/hours';
import { BOUNDS, CENTRE } from '@/lib/types';

type Label = [string, number, number, number, number, number];
interface Data { d: string; c: string; b: string; a: string; rail: string; park: string; school: string; water: string; stream: string; labels: Label[] }
export interface Pin { id: number; name: string; lat: number; lon: number; state: State }
interface View { x: number; y: number; z: number }

// Map units are metres east and south of the middle of Ennerdale.
const toX = (lon: number) => (lon - CENTRE.lon) * 99700;
const toY = (lat: number) => (CENTRE.lat - lat) * 110800;
const EDGE = { l: toX(BOUNDS.west), r: toX(BOUNDS.east), t: toY(BOUNDS.north), b: toY(BOUNDS.south) };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const fit = (v: View): View => ({ x: clamp(v.x, EDGE.l, EDGE.r), y: clamp(v.y, EDGE.t, EDGE.b), z: clamp(v.z, 0.06, 6) });

let loading: Promise<Data> | undefined;
const load = () => (loading ??= fetch('/ennerdale-map.json').then((r) => { if (!r.ok) throw new Error(); return r.json(); }).catch((e) => { loading = undefined; throw e; }));

const Streets = memo(function Streets({ m }: { m: Data }) {
  return <>
    <path className="m-school" d={m.school} /><path className="m-park" d={m.park} /><path className="m-water" d={m.water} /><path className="m-stream" d={m.stream} />
    {(['d', 'c', 'b', 'a'] as const).map((k) => <path key={k} className={`m-edge m-${k}`} d={m[k]} />)}
    {(['d', 'c', 'b', 'a'] as const).map((k) => <path key={k} className={`m-road m-${k}`} d={m[k]} />)}
    <path className="m-rail" d={m.rail} />
  </>;
});

type Box = [number, number, number, number];
const hits = (b: Box, list: Box[]) => list.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);

export function EnnerdaleMap({ pins, selected, onSelect, pick, label }: {
  pins: Pin[]; selected?: number | null; onSelect?: (id: number) => void; label: string;
  pick?: { lat: number | null; lon: number | null; onPick: (lat: number, lon: number) => void };
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [v, setView] = useState<View>({ x: 0, y: 100, z: 0.165 });
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false), start = useRef({ x: 0, y: 0 });

  const home = (w: number): View => ({ x: 0, y: 100, z: clamp(w / 5700, 0.075, 0.18) });
  useEffect(() => { load().then(setData, () => setFailed(true)); }, []);
  useEffect(() => {
    const el = box.current!;
    let first = true;
    const ro = new ResizeObserver(([e]) => {
      const { width: w, height: h } = e.contentRect;
      if (!w) return;
      setSize({ w, h });
      if (first) { first = false; setView((old) => (old.z === 0.165 ? home(w) : old)); }
    });
    ro.observe(el);
    // React's wheel listener cannot stop the page from scrolling, so add one directly.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey && !matchMedia('(min-width: 900px)').matches) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-clamp(e.deltaY, -120, 120) * 0.0035), e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => { ro.disconnect(); el.removeEventListener('wheel', wheel); };
  }, []);

  const chosen = pins.find((p) => p.id === selected);
  const focus = pick?.lat != null && pick.lon != null ? { lat: pick.lat, lon: pick.lon } : chosen;
  const focusKey = pick ? '' : (chosen?.id ?? '');
  useEffect(() => { if (chosen) setView((o) => fit({ x: toX(chosen.lon), y: toY(chosen.lat) + 40, z: Math.max(o.z, 1.1) })); }, [focusKey]);
  const pickKey = pick ? `${pick.lat},${pick.lon}` : '';
  useEffect(() => { if (pick && focus) setView((o) => fit({ x: toX(focus.lon), y: toY(focus.lat), z: Math.max(o.z, 0.5) })); }, [pickKey]);

  function zoomAt(f: number, px = 0, py = 0) {
    setView((o) => { const z = clamp(o.z * f, 0.06, 6); return fit({ x: o.x + px / o.z - px / z, y: o.y + py / o.z - py / z, z }); });
  }
  function down(e: RPE<HTMLDivElement>) {
    if (!fingers.current.size) { moved.current = false; start.current = { x: e.clientX, y: e.clientY }; }
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  function move(e: RPE<HTMLDivElement>) {
    const old = fingers.current.get(e.pointerId);
    if (!old) return;
    if (!moved.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) < 6) return;
    if (!moved.current) { moved.current = true; e.currentTarget.setPointerCapture(e.pointerId); }
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const r = e.currentTarget.getBoundingClientRect();
      const before = Math.hypot(old.x - other.x, old.y - other.y), after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (before > 5) zoomAt(after / before, (e.clientX + other.x) / 2 - r.left - r.width / 2, (e.clientY + other.y) / 2 - r.top - r.height / 2);
    } else {
      const dx = e.clientX - old.x, dy = e.clientY - old.y;
      setView((o) => fit({ ...o, x: o.x - dx / o.z, y: o.y - dy / o.z }));
    }
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  function up(e: RPE<HTMLDivElement>) { fingers.current.delete(e.pointerId); }
  function tap(e: React.MouseEvent<HTMLDivElement>) {
    if (moved.current) { e.stopPropagation(); e.preventDefault(); return; }
    if (!pick) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = v.x + (e.clientX - r.left - r.width / 2) / v.z, y = v.y + (e.clientY - r.top - r.height / 2) / v.z;
    pick.onPick(+(CENTRE.lat - y / 110800).toFixed(6), +(CENTRE.lon + x / 99700).toFixed(6));
  }

  const { groups, names } = useMemo(() => {
    const hw = size.w / 2, hh = size.h / 2;
    const groups: { x: number; y: number; pins: Pin[]; label: string }[] = [];
    const sx = (lon: number) => (toX(lon) - v.x) * v.z, sy = (lat: number) => (toY(lat) - v.y) * v.z;
    for (const p of pins) {
      const x = sx(p.lon), y = sy(p.lat);
      if (Math.abs(x) > hw + 60 || Math.abs(y) > hh + 60) continue;
      const near = v.z < 5.5 && p.id !== selected && groups.find((g) => g.pins[0].id !== selected && Math.hypot(g.x - x, g.y - y) < 34);
      if (near) { const n = near.pins.length; near.x = (near.x * n + x) / (n + 1); near.y = (near.y * n + y) / (n + 1); near.pins.push(p); } else groups.push({ x, y, pins: [p], label: '' });
    }
    const taken: Box[] = groups.map((g) => [g.x - 17, g.y - 17, g.x + 17, g.y + 17]);
    for (const g of [...groups].sort((a, b) => Number(b.pins[0].id === selected) - Number(a.pins[0].id === selected))) {
      if (g.pins.length > 1) continue;
      const b: Box = [g.x + 18, g.y - 9, g.x + 26 + g.pins[0].name.length * 7, g.y + 9];
      if (g.pins[0].id === selected || (b[2] < hw && !hits(b, taken))) { g.label = g.pins[0].name; taken.push(b); }
    }
    const names: { n: string; x: number; y: number; r: number }[] = [];
    for (const [n, mx, my, r, , len] of data?.labels ?? []) {
      if (names.length > 45) break;
      const x = (mx - v.x) * v.z, y = (my - v.y) * v.z, w = n.length * 6.4 + 10;
      if (Math.abs(x) > hw - 16 || Math.abs(y) > hh - 10 || len * v.z < w * 1.2) continue;
      const a = (r * Math.PI) / 180, dx = (Math.abs(Math.cos(a)) * w) / 2 + 7, dy = (Math.abs(Math.sin(a)) * w) / 2 + 8, b: Box = [x - dx, y - dy, x + dx, y + dy];
      if (hits(b, taken)) continue;
      taken.push(b); names.push({ n, x, y, r });
    }
    return { groups, names };
  }, [pins, selected, v, size, data]);

  const f = clamp(Math.pow(v.z / 0.19, 0.62), 0.55, 3.6);
  const style = { '--d': `${2.6 * f}px`, '--c': `${5 * f}px`, '--b': `${6.5 * f}px`, '--a': `${8.5 * f}px` } as React.CSSProperties;
  const at = (x: number, y: number) => ({ transform: `translate(${(size.w / 2 + x).toFixed(1)}px, ${(size.h / 2 + y).toFixed(1)}px)` });

  return (
    <div className="map" role="region" aria-label={label}>
      <div className={pick ? 'map-field picking' : 'map-field'} ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={tap}>
        <svg aria-hidden="true" style={style}>{data && size.w > 0 && <g transform={`translate(${size.w / 2 - v.x * v.z} ${size.h / 2 - v.y * v.z}) scale(${v.z})`}><Streets m={data} /></g>}</svg>
        {names.map((l) => <span key={l.n + l.x} className="street" aria-hidden="true" style={{ transform: `${at(l.x, l.y).transform} translate(-50%, -50%) rotate(${l.r}deg)` }}>{l.n}</span>)}
        {groups.map((g) => {
          const n = g.pins.length, p = g.pins[0], open = g.pins.filter((q) => q.state === 'open' || q.state === 'soon').length, shut = g.pins.filter((q) => q.state === 'closed').length;
          if (n > 1) {
            const ring = `conic-gradient(var(--open) ${(open / n) * 360}deg, var(--shut) 0 ${((open + shut) / n) * 360}deg, var(--unknown) 0)`;
            return <div key={p.id} className="pin many" style={at(g.x, g.y)}><button type="button" aria-label={`${n} places here, ${open} open. Zoom in`} onClick={() => setView((o) => fit({ x: o.x + g.x / o.z, y: o.y + g.y / o.z, z: o.z * 2.4 }))}><i style={{ background: ring }}><b>{n}</b></i></button></div>;
          }
          return <div key={p.id} className={`pin ${p.state}${p.id === selected ? ' on' : ''}`} style={at(g.x, g.y)}><button type="button" aria-label={p.name} onClick={() => onSelect?.(p.id)}><i /></button>{g.label && <span aria-hidden="true">{g.label}</span>}</div>;
        })}
        {pick && focus && <div className="pin chosen" style={at((toX(focus.lon) - v.x) * v.z, (toY(focus.lat) - v.y) * v.z)}><svg aria-hidden="true" width="34" height="44" viewBox="0 0 22 28"><path d="M11 0a11 11 0 0 0-11 11c0 8 11 17 11 17s11-9 11-17A11 11 0 0 0 11 0z" /><circle cx="11" cy="11" r="4.5" fill="#fff" /></svg></div>}
      </div>
      {failed && <p className="map-failed" role="alert">The map did not load. Refresh the page to try again.</p>}
      <div className="map-zoom"><button type="button" aria-label="Zoom in" onClick={() => zoomAt(1.6)}>+</button><button type="button" aria-label="Zoom out" onClick={() => zoomAt(1 / 1.6)}>−</button><button type="button" className="all" onClick={() => setView(home(size.w))}>All</button></div>
      <p className="map-credit">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, <a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a></p>
    </div>
  );
}
