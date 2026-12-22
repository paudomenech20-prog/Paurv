import type { Config } from '@netlify/functions';
import { json, kv, makeSender } from '../lib/netlify-adapter';
import { sendTest, validDeviceId } from '../lib/push-core';

/** Envia una notificació de prova al dispositiu */
export default async (req: Request) => {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'JSON no vàlid' }, 400);
  }
  if (!validDeviceId(body.deviceId)) return json({ error: 'Dispositiu no vàlid' }, 400);
  const res = await sendTest(kv, await makeSender(), body.deviceId);
  return json(res, res.status);
};

export const config: Config = { path: '/api/push/test', method: 'POST' };
