import Link from 'next/link';
import { Chart } from '@/components/admin';
import { requireAdmin } from '@/lib/guard';
import { getStats } from '@/lib/stats';

export default async function Overview({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdmin();
  const { days } = await searchParams, range = days === '7' ? 7 : days === '90' ? 90 : 30, s = await getStats(range);
  const n = (v: number, one: string, many = `${one}s`) => <><b>{v.toLocaleString('en-ZA')}</b> {v === 1 ? one : many}</>;
  const most = Math.max(1, ...s.top.map((t) => t.count));
  return <><div className="page-head"><h1>Last {range} days</h1><nav className="ranges" aria-label="Period">{[7, 30, 90].map((d) => <Link key={d} href={`/admin?days=${d}`} aria-current={d === range ? 'page' : undefined}>{d} days</Link>)}</nav></div>
    <p className="summary">{n(s.visits, 'visit')} led to {n(s.shops, 'shop page view')}, {n(s.calls, 'call')}, {n(s.directions, 'trip', 'trips')} by map and {n(s.rides, 'ride')} by Uber or Bolt.</p>
    <Chart key={range} days={s.days} />
    <div className="two"><section><h2>Most calls and trips</h2>{s.top.length ? <ol className="top-list">{s.top.map((t) => <li key={t.name}><span>{t.name}</span><b>{t.count}</b><i style={{ width: `${(t.count / most) * 100}%` }} /></li>)}</ol> : <p className="muted">Nothing yet. This fills in when people tap Call or Get there.</p>}</section>
      <section><h2>Searched but not found</h2>{s.missing.length ? <ul className="miss">{s.missing.map((m) => <li key={m.term}><span>{m.term}</span><span>{m.count} {m.count === 1 ? 'search' : 'searches'}</span></li>)}</ul> : <p className="muted">Nothing yet. Searches with no result show here, so you know which businesses to add next.</p>}</section></div>
    <p className="muted">Your own visits are not counted while you are signed in.</p></>;
}
