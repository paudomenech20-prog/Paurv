// Connecta la lògica de push amb Netlify Blobs i web-push.
import { getStore } from '@netlify/blobs';
import * as webpush from 'web-push';
import type { KV, Sender } from './push-core';

const store = () => getStore({ name: 'paurv-push', consistency: 'strong' });

export const kv: KV = {
  get: (key) => store().get(key, { type: 'json' }),
  set: async (key, value) => {
    await store().setJSON(key, value);
  },
  delete: (key) => store().delete(key),
  list: async (prefix) => (await store().list({ prefix })).blobs.map((b) => b.key),
};

interface Vapid {
  publicKey: string;
  privateKey: string;
}

/** Les claus VAPID es generen la primera vegada i es guarden a Blobs: no cal configurar cap secret. */
export const getVapid = async (): Promise<Vapid> => {
  const existing = (await kv.get('vapid')) as Vapid | null;
  if (existing?.publicKey && existing?.privateKey) return existing;
  const keys = webpush.generateVAPIDKeys();
  await kv.set('vapid', keys);
  return keys;
};

export const makeSender = async (): Promise<Sender> => {
  const v = await getVapid();
  const subject = process.env.URL?.startsWith('https://') ? process.env.URL : 'mailto:paurv@example.com';
  return async (sub, payload) => {
    await webpush.sendNotification(sub, JSON.stringify(payload), {
      TTL: 6 * 3600,
      urgency: 'normal',
      vapidDetails: { subject, publicKey: v.publicKey, privateKey: v.privateKey },
    });
  };
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
