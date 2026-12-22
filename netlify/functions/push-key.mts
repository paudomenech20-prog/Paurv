import type { Config } from '@netlify/functions';
import { getVapid, json } from '../lib/netlify-adapter';

/** Retorna la clau pública VAPID que necessita el navegador per subscriure's */
export default async () => {
  const { publicKey } = await getVapid();
  return json({ publicKey });
};

export const config: Config = { path: '/api/push/key' };
