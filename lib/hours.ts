/** Opening hours. One list of [start, end] minutes for each day, Monday first.
 *  An end after 1440 runs past midnight into the next day. */
export type Week = [number, number][][];
export type State = 'open' | 'soon' | 'closed' | 'unknown';
export interface Status { state: State; text: string }

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY = 1440;

export function clock(minutes: number): string {
  const m = ((minutes % DAY) + DAY) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function parseClock(text: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  if (min > 59 || h > 24 || (h === 24 && min)) return null;
  return h * 60 + min;
}

/** Turns "18:00" to "02:00" into one span that runs past midnight. */
export function span(from: number, to: number): [number, number] {
  return to <= from ? [from, to + DAY] : [from, to];
}

/** The span that is open now, with times counted from the start of `day`. */
function current(week: Week, day: number, t: number): [number, number] | null {
  const today = week[day].find(([a, b]) => t >= a && t < b);
  if (today) return today;
  const late = week[(day + 6) % 7].find(([, b]) => t < b - DAY);
  return late ? [late[0] - DAY, late[1] - DAY] : null;
}

export function isOpen(week: Week | null, day: number, t: number): boolean {
  return !!week && current(week, day, t) !== null;
}

export function status(week: Week | null, day: number, t: number): Status {
  if (!week) return { state: 'unknown', text: 'Hours not listed' };
  const now = current(week, day, t);
  if (now) {
    if (week.every((d) => d.some(([a, b]) => a === 0 && b >= DAY))) return { state: 'open', text: 'Open 24 hours' };
    const end = now[1];
    if (end === DAY && week[(day + 1) % 7].some(([a]) => a === 0)) return { state: 'open', text: 'Open past midnight' };
    return end - t <= 60 ? { state: 'soon', text: `Closes soon, ${clock(end)}` } : { state: 'open', text: `Open until ${clock(end)}` };
  }
  const later = week[day].filter(([a]) => a > t).sort((x, y) => x[0] - y[0])[0];
  if (later) return { state: 'closed', text: `Closed, opens ${clock(later[0])}` };
  for (let i = 1; i <= 7; i++) {
    const d = (day + i) % 7;
    if (week[d].length) return { state: 'closed', text: `Closed, opens ${DAYS[d].slice(0, 3)} ${clock(Math.min(...week[d].map((s) => s[0])))}` };
  }
  return { state: 'closed', text: 'Closed' };
}

export function dayText(week: Week | null, day: number): string {
  if (!week) return 'Not listed';
  if (!week[day].length) return 'Closed';
  return week[day].map(([a, b]) => (a === 0 && b === DAY ? 'All day' : `${clock(a)} to ${clock(b)}`)).join(', ');
}

/** Day and time in South Africa, which is always two hours ahead of UTC. */
export function nowInSA(ms = Date.now()): { day: number; t: number; date: string } {
  const d = new Date(ms + 2 * 3600_000);
  return { day: (d.getUTCDay() + 6) % 7, t: d.getUTCHours() * 60 + d.getUTCMinutes(), date: d.toISOString().slice(0, 10) };
}
