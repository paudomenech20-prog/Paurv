import type { Config } from '@netlify/functions';
import { json, kv } from '../lib/netlify-adapter';
import { removeDevice, sanitizeReminders, saveDevice, validDeviceId, validSubscription } from '../lib/push-core';

/** Desa (POST) o elimina (DELETE) la subscripció i els avisos programats d'un dispositiu */
export default async (req: Request) => {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'JSON no vàlid' }, 400);
  }
  if (!validDeviceId(body.deviceId)) return json({ error: 'Dispositiu no vàlid' }, 400);

  if (req.method === 'DELETE') {
    await removeDevice(kv, body.deviceId);
    return json({ ok: true });
  }
  if (req.method !== 'POST') return json({ error: 'Mètode no permès' }, 405);
  if (!validSubscription(body.subscription)) return json({ error: 'Subscripció no vàlida' }, 400);
  const reminders = sanitizeReminders(body.reminders);
  await saveDevice(kv, body.deviceId, body.subscription, reminders);
  return json({ ok: true, reminders: reminders.length });
};

export const config: Config = { path: '/api/push/sync', method: ['POST', 'DELETE'] };
