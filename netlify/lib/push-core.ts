// Lògica del servidor de notificacions de PAURV (independent de Netlify per poder-la provar).
//
// Què es desa: per a cada dispositiu, la subscripció push i la llista d'avisos programats
// (id, hora, títol, text i enllaç). No es desa el progrés, les notes ni cap altra dada.

export interface PushSubscriptionJSON {
  endpoint: string;
  expirationTime?: number | null;
  keys: { p256dh: string; auth: string };
}

export interface Reminder {
  id: string;
  /** ISO 8601 (UTC) */
  at: string;
  title: string;
  body: string;
  url: string;
}

export interface DeviceRecord {
  subscription: PushSubscriptionJSON;
  reminders: Reminder[];
  sent: string[];
  updatedAt: string;
  lastTestAt?: string;
}

export interface KV {
  get(key: string): Promise<unknown | null>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
  list(prefix: string): Promise<string[]>;
}

export interface Payload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

/** Envia un missatge push. Ha de llançar un error amb statusCode 404/410 si la subscripció ja no existeix. */
export type Sender = (sub: PushSubscriptionJSON, payload: Payload) => Promise<void>;

export const MAX_REMINDERS = 300;
const deviceKey = (id: string) => `device/${id}`;

const isStr = (v: unknown, max: number) => typeof v === 'string' && v.length > 0 && v.length <= max;

export const validDeviceId = (id: unknown): id is string => typeof id === 'string' && /^[a-zA-Z0-9-]{16,64}$/.test(id);

export const validSubscription = (s: unknown): s is PushSubscriptionJSON => {
  const x = s as PushSubscriptionJSON;
  return (
    !!x &&
    isStr(x.endpoint, 1000) &&
    /^https:\/\//.test(x.endpoint) &&
    !!x.keys &&
    isStr(x.keys.p256dh, 200) &&
    isStr(x.keys.auth, 100)
  );
};

export const sanitizeReminders = (list: unknown, now = Date.now()): Reminder[] => {
  if (!Array.isArray(list)) return [];
  const out: Reminder[] = [];
  for (const r of list) {
    if (!r || typeof r !== 'object') continue;
    const x = r as Reminder;
    const t = Date.parse(x.at);
    if (!isStr(x.id, 120) || !Number.isFinite(t) || !isStr(x.title, 120)) continue;
    if (t < now - 60 * 60 * 1000 || t > now + 120 * 86_400_000) continue;
    out.push({
      id: x.id,
      at: new Date(t).toISOString(),
      title: x.title,
      body: typeof x.body === 'string' ? x.body.slice(0, 240) : '',
      url: typeof x.url === 'string' && x.url.startsWith('#/') ? x.url.slice(0, 200) : '#/',
    });
    if (out.length >= MAX_REMINDERS) break;
  }
  return out;
};

export const saveDevice = async (kv: KV, deviceId: string, subscription: PushSubscriptionJSON, reminders: Reminder[]) => {
  const prev = (await kv.get(deviceKey(deviceId))) as DeviceRecord | null;
  const ids = new Set(reminders.map((r) => r.id));
  const record: DeviceRecord = {
    subscription,
    reminders,
    // conserva els ja enviats perquè no es tornin a enviar
    sent: (prev?.sent ?? []).filter((id) => ids.has(id)),
    updatedAt: new Date().toISOString(),
    lastTestAt: prev?.lastTestAt,
  };
  await kv.set(deviceKey(deviceId), record);
  return record;
};

export const removeDevice = (kv: KV, deviceId: string) => kv.delete(deviceKey(deviceId));

const gone = (e: unknown) => {
  const code = (e as { statusCode?: number })?.statusCode;
  return code === 404 || code === 410;
};

/** Envia una notificació de prova (com a màxim una cada 20 segons) */
export const sendTest = async (kv: KV, send: Sender, deviceId: string) => {
  const rec = (await kv.get(deviceKey(deviceId))) as DeviceRecord | null;
  if (!rec) return { ok: false, status: 404, error: 'Dispositiu no registrat' };
  if (rec.lastTestAt && Date.now() - Date.parse(rec.lastTestAt) < 20_000) return { ok: false, status: 429, error: 'Espera uns segons' };
  try {
    await send(rec.subscription, {
      title: 'PAURV',
      body: 'Les notificacions funcionen. Cada petit progrés compta!',
      url: '#/',
      tag: 'paurv-test',
    });
  } catch (e) {
    if (gone(e)) await kv.delete(deviceKey(deviceId));
    return { ok: false, status: 502, error: 'No s\u2019ha pogut enviar' };
  }
  await kv.set(deviceKey(deviceId), { ...rec, lastTestAt: new Date().toISOString() });
  return { ok: true, status: 200 };
};

/**
 * Tasca programada: envia els avisos que ja han arribat a la seva hora.
 * Els avisos endarrerits més de 3 hores no s'envien (per no molestar a deshora).
 */
export const runDue = async (kv: KV, send: Sender, now = Date.now()) => {
  const keys = await kv.list('device/');
  let sentCount = 0;
  for (const key of keys) {
    const rec = (await kv.get(key)) as DeviceRecord | null;
    if (!rec) continue;
    const sent = new Set(rec.sent);
    const due = rec.reminders.filter((r) => !sent.has(r.id) && Date.parse(r.at) <= now);
    if (due.length === 0) continue;
    let removed = false;
    for (const r of due) {
      sent.add(r.id);
      if (now - Date.parse(r.at) > 3 * 3600_000) continue;
      try {
        await send(rec.subscription, { title: r.title, body: r.body, url: r.url, tag: r.id });
        sentCount++;
      } catch (e) {
        if (gone(e)) {
          await kv.delete(key);
          removed = true;
          break;
        }
      }
    }
    if (!removed) {
      // neteja: treu els avisos passats
      const keep = rec.reminders.filter((r) => Date.parse(r.at) > now - 86_400_000);
      const keepIds = new Set(keep.map((r) => r.id));
      await kv.set(key, { ...rec, reminders: keep, sent: [...sent].filter((id) => keepIds.has(id)) });
    }
  }
  return sentCount;
};
