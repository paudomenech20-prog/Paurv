// Notificacions push al mòbil (iPhone amb iOS 16.4+ i PAURV instal·lada a la pantalla d'inici).
// El servidor només rep els avisos programats (títol, text i hora); el progrés es queda al mòbil.
import type { AppData } from '../types';
import { addDays, fromKey, startOfDay, toKey } from './dates';
import { buildAgenda } from './agenda';
import { isStandalone } from './storage';
import { currentStudyDay, todayBounds } from './study';
import { summarizeRange } from './progress';

export interface Reminder {
  id: string;
  at: string;
  title: string;
  body: string;
  url: string;
}

interface PushLocal {
  deviceId: string;
  enabled: boolean;
  lastHash?: string;
  lastSync?: number;
}

const LS_KEY = 'paurv-push';
const API = './api/push';

const readLocal = (): PushLocal | null => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) ?? 'null');
  } catch {
    return null;
  }
};
const writeLocal = (v: PushLocal) => {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(v));
  } catch {
    /* res */
  }
};

export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export type PushSupport = 'ok' | 'install-first' | 'unsupported';
export const pushSupport = (): PushSupport => {
  const hasApi = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (isIOS() && !isStandalone()) return 'install-first';
  return hasApi ? 'ok' : 'unsupported';
};

export const pushEnabled = () => !!readLocal()?.enabled && typeof Notification !== 'undefined' && Notification.permission === 'granted';

const b64ToBytes = (b64: string) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

const newDeviceId = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`);

/** Hora local a ISO (UTC) */
const at = (dateKey: string, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const d = fromKey(dateKey);
  d.setHours(h, m, 0, 0);
  return d;
};

const shortList = (items: string[], max = 3) =>
  items.length <= max ? items.join(', ') : `${items.slice(0, max).join(', ')} i ${items.length - max} més`;

/** Calcula els avisos dels pròxims 45 dies a partir de les dades i les preferències */
export const buildReminders = (data: AppData, now = new Date()): Reminder[] => {
  const prefs = data.settings.notifications;
  const out: Reminder[] = [];
  const horizon = addDays(now, 45).getTime();
  const push = (r: Omit<Reminder, 'at'> & { when: Date }) => {
    const t = r.when.getTime();
    if (t <= now.getTime() + 60_000 || t > horizon) return;
    out.push({ id: r.id, title: r.title, body: r.body, url: r.url, at: r.when.toISOString() });
  };
  const subjectName = new Map(data.subjects.map((s) => [s.id, s.name]));
  const agenda = buildAgenda(data);

  for (const i of agenda) {
    const name = i.subjectId ? subjectName.get(i.subjectId) : undefined;
    const url = i.source === 'exam' ? `#/assignatures/${i.refId}` : i.source === 'task' ? `#/assignatures/${i.subjectId}?tasca=${i.refId}` : `#/calendari?dia=${i.date}`;
    const what = i.source === 'exam' ? `l'examen de ${name}` : `«${i.title}»`;
    const time = i.time ? ` a les ${i.time}` : '';

    if (i.type === 'examen' && prefs.exams) {
      push({ id: `ex3-${i.id}-${i.date}`, when: at(toKey(addDays(fromKey(i.date), -3)), '19:00'), title: 'Examen d\u2019aquí a 3 dies', body: `${cap(what)}. Encara hi ha temps per fer un bon repàs.`, url });
      push({ id: `ex1-${i.id}-${i.date}`, when: at(toKey(addDays(fromKey(i.date), -1)), '19:00'), title: 'Demà tens examen', body: `${cap(what)}${time}. Descansa bé, ho tens!`, url });
      push({ id: `ex0-${i.id}-${i.date}`, when: at(i.date, '08:00'), title: 'Avui és el dia', body: `${cap(what)}${time}. Molta sort!`, url });
    }
    if ((i.type === 'entrega' || i.type === 'limit') && prefs.deadlines && !i.done) {
      const label = i.type === 'entrega' ? 'Entrega' : 'Data límit';
      push({ id: `dl1-${i.id}-${i.date}`, when: at(toKey(addDays(fromKey(i.date), -1)), '19:00'), title: `${label} demà`, body: `${i.title}${name && i.source !== 'exam' ? ` · ${name}` : ''}${time}`, url });
      push({ id: `dl0-${i.id}-${i.date}`, when: at(i.date, '09:00'), title: `${label} avui`, body: `${i.title}${time}`, url });
    }
    if (i.type === 'estudi' && prefs.sessions) {
      const topics = (i.taskIds ?? []).map((id) => data.tasks.find((t) => t.id === id)?.title).filter(Boolean) as string[];
      const when = i.time ? new Date(at(i.date, i.time).getTime() - 10 * 60_000) : at(i.date, '09:00');
      push({
        id: `st-${i.id}-${i.date}-${i.time ?? ''}`,
        when,
        title: i.time ? `Sessió d'estudi a les ${i.time}` : 'Avui tens una sessió d\u2019estudi',
        body: topics.length ? `${i.title}: ${shortList(topics)}` : i.title,
        url: '#/',
      });
    }
  }

  if (prefs.daily) {
    const [ts, te] = todayBounds(data.settings.dayEndsAt, now);
    const workedToday = summarizeRange(data, ts, te).points > 0;
    const today = currentStudyDay(data.settings.dayEndsAt, now);
    for (let k = 0; k < 14; k++) {
      const day = addDays(startOfDay(today), k);
      if (k === 0 && workedToday) continue; // avui ja hi ha progrés: no cal recordar-ho
      push({
        id: `daily-${toKey(day)}-${prefs.dailyTime}`,
        when: at(toKey(day), prefs.dailyTime),
        title: 'Un petit pas avui?',
        body: 'Encara que sigui un 5%, compta. Cada petit progrés compta.',
        url: '#/',
      });
    }
  }
  return out.sort((a, b) => a.at.localeCompare(b.at)).slice(0, 300);
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const hash = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i);
  return (h >>> 0).toString(36);
};

const currentSubscription = async () => {
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
};

/** Envia al servidor la subscripció i els avisos (només si han canviat, o cada 12 hores) */
export const syncReminders = async (data: AppData, force = false) => {
  const local = readLocal();
  if (!local?.enabled || pushSupport() !== 'ok' || Notification.permission !== 'granted') return { ok: false, skipped: true };
  const sub = await currentSubscription();
  if (!sub) return { ok: false, error: 'Sense subscripció' };
  const reminders = buildReminders(data);
  const payload = JSON.stringify({ deviceId: local.deviceId, subscription: sub.toJSON(), reminders });
  const h = hash(payload);
  if (!force && h === local.lastHash && Date.now() - (local.lastSync ?? 0) < 12 * 3600_000) return { ok: true, skipped: true };
  const res = await fetch(`${API}/sync`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: payload });
  if (!res.ok) throw new Error(`Error del servidor (${res.status})`);
  writeLocal({ ...local, lastHash: h, lastSync: Date.now() });
  return { ok: true, count: reminders.length };
};

/** Demana permís, crea la subscripció i la registra al servidor */
export const enablePush = async (data: AppData) => {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error(perm === 'denied' ? 'denied' : 'dismissed');
  const reg = await navigator.serviceWorker.ready;
  const keyRes = await fetch(`${API}/key`, { cache: 'no-store' });
  if (!keyRes.ok) throw new Error('No s\u2019ha pogut connectar amb el servidor de notificacions');
  const { publicKey } = (await keyRes.json()) as { publicKey: string };
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
  const prev = readLocal();
  writeLocal({ deviceId: prev?.deviceId ?? newDeviceId(), enabled: true });
  return syncReminders(data, true);
};

export const disablePush = async () => {
  const local = readLocal();
  try {
    const sub = await currentSubscription();
    await sub?.unsubscribe();
  } catch {
    /* res */
  }
  if (local?.deviceId) {
    await fetch(`${API}/sync`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ deviceId: local.deviceId }) }).catch(() => {});
  }
  if (local) writeLocal({ ...local, enabled: false, lastHash: undefined });
};

export const sendTestPush = async () => {
  const local = readLocal();
  if (!local) throw new Error('Activa primer les notificacions');
  const res = await fetch(`${API}/test`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ deviceId: local.deviceId }) });
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(body.error ?? `Error ${res.status}`);
};

export const upcomingCount = (data: AppData) => buildReminders(data).length;

