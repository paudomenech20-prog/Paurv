import type { Config } from '@netlify/functions';
import { kv, makeSender } from '../lib/netlify-adapter';
import { runDue } from '../lib/push-core';

/** Cada 5 minuts: envia els avisos que han arribat a la seva hora */
export default async () => {
  const sent = await runDue(kv, await makeSender());
  console.log(`PAURV push: ${sent} enviades`);
};

export const config: Config = { schedule: '*/5 * * * *' };
