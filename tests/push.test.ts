import { describe, expect, it, beforeEach } from 'vitest';
import { runDue, sanitizeReminders, saveDevice, sendTest, type KV, type Payload } from '../netlify/lib/push-core';
import { buildReminders } from '../src/lib/push';
import { paceFor, phaseSuggestion, reviewCandidates } from '../src/lib/study';
import { normalizeData } from '../src/lib/normalize';
import { emptyData } from '../src/store/store';
import type { AppData } from '../src/types';

const memKV = (): KV & { data: Map<string, unknown> } => {
  const data = new Map<string, unknown>();
  return {
    data,
    get: async (k) => (data.has(k) ? structuredClone(data.get(k)) : null),
    set: async (k, v) => void data.set(k, structuredClone(v)),
    delete: async (k) => void data.delete(k),
    list: async (p) => [...data.keys()].filter((k) => k.startsWith(p)),
  };
};
const sub = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: 'p'.repeat(87), auth: 'a'.repeat(22) } };

describe('servidor de notificacions', () => {
  let kv: ReturnType<typeof memKV>;
  let sent: Payload[];
  const send = async (_s: unknown, p: Payload) => void sent.push(p);
  beforeEach(() => {
    kv = memKV();
    sent = [];
  });

  it('envia cada avís una sola vegada quan arriba la seva hora', async () => {
    const now = Date.now();
    const r = sanitizeReminders([
      { id: 'a', at: new Date(now - 60_000).toISOString(), title: 'A', body: '', url: '#/' },
      { id: 'b', at: new Date(now + 3600_000).toISOString(), title: 'B', body: '', url: '#/' },
    ], now);
    await saveDevice(kv, 'device-1234567890abcdef', sub, r);
    expect(await runDue(kv, send, now)).toBe(1);
    expect(sent.map((p) => p.title)).toEqual(['A']);
    expect(await runDue(kv, send, now + 60_000)).toBe(0); // no es repeteix
    expect(await runDue(kv, send, now + 3601_000)).toBe(1);
    expect(sent.map((p) => p.title)).toEqual(['A', 'B']);
  });

  it('en tornar a sincronitzar no es reenvien els ja enviats', async () => {
    const now = Date.now();
    const r = [{ id: 'a', at: new Date(now - 1000).toISOString(), title: 'A', body: '', url: '#/' }];
    await saveDevice(kv, 'device-1234567890abcdef', sub, r);
    await runDue(kv, send, now);
    await saveDevice(kv, 'device-1234567890abcdef', sub, r);
    await runDue(kv, send, now + 1000);
    expect(sent).toHaveLength(1);
  });

  it('esborra el dispositiu si la subscripció ja no existeix', async () => {
    const now = Date.now();
    await saveDevice(kv, 'device-1234567890abcdef', sub, [{ id: 'a', at: new Date(now - 1000).toISOString(), title: 'A', body: '', url: '#/' }]);
    await runDue(kv, async () => { throw Object.assign(new Error('gone'), { statusCode: 410 }); }, now);
    expect(kv.data.size).toBe(0);
  });

  it('no envia avisos endarrerits més de 3 hores', async () => {
    const now = Date.now();
    await saveDevice(kv, 'device-1234567890abcdef', sub, sanitizeReminders([{ id: 'a', at: new Date(now - 50 * 60_000).toISOString(), title: 'A', body: '', url: '#/' }], now));
    expect(await runDue(kv, send, now + 4 * 3600_000)).toBe(0);
  });

  it('rebutja avisos no vàlids i limita la prova', async () => {
    expect(sanitizeReminders([{ id: 'x', at: 'no', title: 'A' }, { id: 'y', at: new Date().toISOString(), title: '' }])).toHaveLength(0);
    expect(sanitizeReminders([{ id: 'z', at: new Date(Date.now() + 1000).toISOString(), title: 'T', url: 'https://mal.example' }])[0].url).toBe('#/');
    await saveDevice(kv, 'device-1234567890abcdef', sub, []);
    expect((await sendTest(kv, send, 'device-1234567890abcdef')).ok).toBe(true);
    expect((await sendTest(kv, send, 'device-1234567890abcdef')).status).toBe(429);
  });
});

const sample = (): AppData => {
  const d = normalizeData({
    ...emptyData(),
    subjects: [{ id: 's1', name: 'Biologia', color: '#9CC097', icon: 'dna', examDate: '2027-01-20', archived: false, order: 0, createdAt: '2026-12-01T00:00:00Z' }],
    tasks: [
      { id: 't1', kind: 'tema', subjectId: 's1', title: 'Tema 1', progress: 80, priority: 'alta', dueDate: '2027-01-10', order: 0, createdAt: '2026-12-01T00:00:00Z', updatedAt: '', lastReviewedAt: '2027-01-01T10:00:00Z' },
      { id: 't2', kind: 'tema', subjectId: 's1', title: 'Tema 2', progress: 60, priority: 'alta', dueDate: null, order: 1, createdAt: '2026-12-01T00:00:00Z', updatedAt: '' },
      { id: 't3', kind: 'tema', subjectId: 's1', title: 'Tema 3', progress: 0, priority: 'alta', dueDate: null, order: 2, createdAt: '2026-12-01T00:00:00Z', updatedAt: '' },
    ],
    events: [{ id: 'e1', title: 'Estudi', type: 'estudi', date: '2027-01-05', time: '17:00', subjectId: 's1', taskIds: ['t2', 't3'] }],
  } as never);
  d.settings.notifications.daily = true;
  return d;
};

describe('avisos programats al mòbil', () => {
  const now = new Date(2027, 0, 2, 12, 0);
  it('crea avisos per a exàmens, dates límit, sessions i el recordatori diari', () => {
    const r = buildReminders(sample(), now);
    const ids = r.map((x) => x.id.split('-')[0]);
    expect(ids).toContain('ex3');
    expect(ids).toContain('ex1');
    expect(ids).toContain('ex0');
    expect(ids).toContain('dl1');
    expect(ids).toContain('st');
    expect(ids.filter((i) => i === 'daily')).toHaveLength(14);
    const st = r.find((x) => x.id.startsWith('st-'))!;
    expect(new Date(st.at).getHours()).toBe(16);
    expect(new Date(st.at).getMinutes()).toBe(50);
    expect(st.body).toContain('Tema 2');
    // tot en el futur
    expect(r.every((x) => Date.parse(x.at) > now.getTime())).toBe(true);
  });
  it('respecta les preferències', () => {
    const d = sample();
    d.settings.notifications = { exams: false, deadlines: false, sessions: false, daily: false, dailyTime: '20:00' };
    expect(buildReminders(d, now)).toHaveLength(0);
  });
});

describe('eines d’estudi', () => {
  it('ritme orientatiu: el que queda dividit pels dies fins a l’examen', () => {
    const d = sample();
    const p = paceFor(d.subjects[0], d, 4, new Date(2027, 0, 10, 12))!;
    // progrés (80+60+0)/3 ≈ 46,7 → queden 53,3 en 10 dies
    expect(p.days).toBe(10);
    expect(p.perDay).toBeCloseTo(5.33, 1);
  });
  it('repàs: primer els temes mai repassats', () => {
    const d = sample();
    const r = reviewCandidates(d.tasks, 3, new Date(2027, 0, 10));
    expect(r.map((t) => t.id)).toEqual(['t2', 't1']);
  });
  it('suggeriment per fases', () => {
    const phases = [1, 2, 3, 4, 5, 6, 7].map((i) => ({ id: `p${i}`, name: `F${i}` }));
    const task = { ...sample().tasks[2], phases: { p1: true, p2: true, p3: true, p4: true, p5: true } };
    expect(phaseSuggestion(task, phases)).toEqual({ done: 5, total: 7, pct: 70 });
    expect(phaseSuggestion({ ...task, progress: 70 }, phases)).toBeNull();
  });
});
