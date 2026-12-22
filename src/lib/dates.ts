// Utilitats de dates en hora local. Les dates de calendari es guarden com a 'YYYY-MM-DD'.

const pad = (n: number) => String(n).padStart(2, '0');

export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const todayKey = () => toKey(new Date());

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Suma dies conservant l'hora (és segur amb els canvis d'horari d'estiu) */
export const addDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());

export const withHour = (d: Date, h: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h);

// ── «Dia d'estudi»: acaba a l'hora indicada (p. ex. 4:00), no a mitjanit ──

/** Data (a mitjanit) del dia d'estudi al qual pertany un instant */
export const studyDayOf = (d: Date, endHour: number) => {
  const day = startOfDay(d);
  return d.getHours() < endHour ? addDays(day, -1) : day;
};

/** Límits [inici, final) d'un dia d'estudi */
export const studyDayBounds = (day: Date, endHour: number): [Date, Date] => {
  const s = withHour(day, endHour);
  return [s, addDays(s, 1)];
};

export const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1);

/** Dilluns de la setmana de la data */
export const startOfWeek = (d: Date) => {
  const day = (d.getDay() + 6) % 7; // 0 = dilluns
  return addDays(startOfDay(d), -day);
};

export const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);

/** Dies naturals des d'avui fins a la data (negatiu si ja ha passat) */
export const daysUntil = (key: string, now = new Date()) =>
  Math.round((fromKey(key).getTime() - startOfDay(now).getTime()) / 86_400_000);

export const isSameDay = (a: Date, b: Date) => toKey(a) === toKey(b);

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('ca-ES', opts);

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const formatLongDate = (d: Date) => cap(fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(d));
export const formatShortDate = (d: Date) => fmt({ day: 'numeric', month: 'short' }).format(d).replace('.', '');
export const formatDayMonth = (key: string) => formatShortDate(fromKey(key));
export const formatMonthYear = (d: Date) => cap(fmt({ month: 'long', year: 'numeric' }).format(d));
export const formatWeekday = (d: Date) => cap(fmt({ weekday: 'long' }).format(d));
export const formatWeekdayShort = (d: Date) => fmt({ weekday: 'short' }).format(d).replace('.', '');
export const formatTime = (iso: string) => fmt({ hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

export const WEEKDAY_INITIALS = ['dl', 'dt', 'dc', 'dj', 'dv', 'ds', 'dg'];

export const relativeDays = (key: string) => {
  const n = daysUntil(key);
  if (n === 0) return 'Avui';
  if (n === 1) return 'Demà';
  if (n === -1) return 'Ahir';
  if (n > 1) return `D'aquí a ${n} dies`;
  return `Fa ${-n} dies`;
};

export const greeting = (d = new Date()) => {
  const h = d.getHours();
  if (h < 6) return 'Bona nit';
  if (h < 13) return 'Bon dia';
  if (h < 20) return 'Bona tarda';
  return 'Bon vespre';
};
