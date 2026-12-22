import { describe, expect, it, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import {
  activeTasks, appendLog, clampProgress, countByStatus, deltasInRange, fmtGain, globalProgressAt,
  progressOf, statusOf, summarizeRange,
} from '../src/lib/progress';
import { buildBackup, parseBackup } from '../src/lib/backup';
import { useStore, emptyData, getData } from '../src/store/store';
import { addDays, startOfDay, studyDayBounds, studyDayOf } from '../src/lib/dates';
import { normalizeData } from '../src/lib/normalize';

const reset = () => useStore.setState({ ...emptyData() });

describe('percentatges', () => {
  it('limita el progrés entre 0 i 100 i arrodoneix', () => {
    expect(clampProgress(-5)).toBe(0);
    expect(clampProgress(130)).toBe(100);
    expect(clampProgress(33.6)).toBe(34);
    expect(clampProgress(NaN)).toBe(0);
  });
  it('estats automàtics', () => {
    expect(statusOf(0)).toBe('pendent');
    expect(statusOf(1)).toBe('proces');
    expect(statusOf(99)).toBe('proces');
    expect(statusOf(100)).toBe('completada');
  });
  it('format de guany', () => {
    expect(fmtGain(15, ' pp')).toBe('+15 pp');
    expect(fmtGain(3.333)).toBe('+3,3%');
    expect(fmtGain(0)).toBe('0%');
    expect(fmtGain(-5, ' pp')).toBe('−5 pp');
  });
});

describe('store i càlculs', () => {
  beforeEach(reset);

  it('progrés d’assignatura = mitjana; les tasques parcials compten', () => {
    const s = useStore.getState();
    const a = s.addSubject({ name: 'Biologia', color: '#9CC097', icon: 'dna', examDate: null, grade: null });
    const t1 = s.addTask({ subjectId: a, kind: 'tema', title: 'Tema 1', description: '', notes: '', progress: 0, priority: 'mitjana', size: 'mitjana' as const, dueDate: null, phases: {} });
    const t2 = s.addTask({ subjectId: a, kind: 'tema', title: 'Tema 2', description: '', notes: '', progress: 0, priority: 'mitjana', size: 'mitjana' as const, dueDate: null, phases: {} });
    useStore.getState().setProgress(t1, 100);
    useStore.getState().setProgress(t2, 10);
    const d = getData();
    expect(progressOf(d.tasks)).toBe(55);
    expect(countByStatus(d.tasks)).toEqual({ pendent: 0, proces: 1, completada: 1 });
  });

  it('el general es calcula sobre totes les tasques actives (no la mitjana d’assignatures)', () => {
    const s = useStore.getState();
    const a = s.addSubject({ name: 'A', color: '#9CC097', icon: 'book', examDate: null, grade: null });
    const b = s.addSubject({ name: 'B', color: '#9CC097', icon: 'book', examDate: null, grade: null });
    const base = { kind: 'tasca' as const, description: '', notes: '', priority: 'baixa' as const, size: 'mitjana' as const, dueDate: null, phases: {} };
    s.addTask({ ...base, subjectId: a, title: 'a1', progress: 100 });
    s.addTask({ ...base, subjectId: b, title: 'b1', progress: 0 });
    s.addTask({ ...base, subjectId: b, title: 'b2', progress: 50 });
    expect(progressOf(activeTasks(getData()))).toBe(50);
    // arxivar B la treu del càlcul general
    useStore.getState().setArchived(b, true);
    expect(progressOf(activeTasks(getData()))).toBe(100);
  });

  it('20% → 35% en diversos tocs = +15 punts avui, sense duplicar', () => {
    const s = useStore.getState();
    const a = s.addSubject({ name: 'Bio', color: '#9CC097', icon: 'book', examDate: null, grade: null });
    const t = s.addTask({ subjectId: a, kind: 'tema', title: 'Tema 4', description: '', notes: '', progress: 20, priority: 'alta', size: 'mitjana' as const, dueDate: null, phases: {} });
    for (const v of [25, 30, 28, 35]) useStore.getState().setProgress(t, v);
    const d = getData();
    const today = startOfDay(new Date());
    const deltas = deltasInRange(d.logs, today, addDays(today, 1));
    expect(deltas).toHaveLength(1);
    expect(deltas[0].from).toBe(20);
    expect(deltas[0].to).toBe(35);
    expect(deltas[0].delta).toBe(15);
    // els canvis seguits es fusionen en una entrada
    expect(d.logs).toHaveLength(1);
    // el progrés inicial no compta com a progrés del dia
    const sum = summarizeRange(d, today, addDays(today, 1));
    expect(sum.points).toBe(15);
    expect(sum.globalGain).toBe(15); // una sola tasca
  });

  it('guany global = suma de canvis nets / nombre de tasques (no suma de percentatges)', () => {
    const s = useStore.getState();
    const a = s.addSubject({ name: 'A', color: '#9CC097', icon: 'book', examDate: null, grade: null });
    const base = { subjectId: a, kind: 'tasca' as const, description: '', notes: '', priority: 'baixa' as const, size: 'mitjana' as const, dueDate: null, phases: {}, progress: 0 };
    const ids = [1, 2, 3, 4].map((i) => s.addTask({ ...base, title: `t${i}` }));
    useStore.getState().setProgress(ids[0], 40);
    useStore.getState().setProgress(ids[1], 20);
    const d = getData();
    const today = startOfDay(new Date());
    const sum = summarizeRange(d, today, addDays(today, 1));
    expect(sum.points).toBe(60);
    expect(sum.globalGain).toBe(15); // (40+20)/4
    expect(progressOf(activeTasks(d))).toBe(15);
  });

  it('reduir el progrés resta del canvi del dia', () => {
    const s = useStore.getState();
    const a = s.addSubject({ name: 'A', color: '#9CC097', icon: 'book', examDate: null, grade: null });
    const t = s.addTask({ subjectId: a, kind: 'tasca', title: 'x', description: '', notes: '', progress: 50, priority: 'baixa', size: 'mitjana' as const, dueDate: null, phases: {} });
    useStore.getState().setProgress(t, 70);
    useStore.getState().setProgress(t, 60);
    const today = startOfDay(new Date());
    const deltas = deltasInRange(getData().logs, today, addDays(today, 1));
    expect(deltas[0].delta).toBe(10);
  });

  it('completar amb un toc i desfer recupera el valor anterior', () => {
    const s = useStore.getState();
    const a = s.addSubject({ name: 'A', color: '#9CC097', icon: 'book', examDate: null, grade: null });
    const t = s.addTask({ subjectId: a, kind: 'tasca', title: 'x', description: '', notes: '', progress: 40, priority: 'baixa', size: 'mitjana' as const, dueDate: null, phases: {} });
    useStore.getState().toggleComplete(t);
    expect(getData().tasks[0].progress).toBe(100);
    useStore.getState().toggleComplete(t);
    expect(getData().tasks[0].progress).toBe(40);
  });

  it('historial: fusiona només dins la finestra de temps', () => {
    const base = { taskId: 't', subjectId: 's', taskTitle: 'x' };
    let logs = appendLog([], { ...base, id: '1', from: 0, to: 10, at: '2026-01-10T10:00:00' });
    logs = appendLog(logs, { ...base, id: '2', from: 10, to: 20, at: '2026-01-10T10:05:00' });
    expect(logs).toHaveLength(1);
    logs = appendLog(logs, { ...base, id: '3', from: 20, to: 30, at: '2026-01-10T12:00:00' });
    expect(logs).toHaveLength(2);
    // tornar al valor inicial dins la finestra elimina l'entrada
    logs = appendLog(logs, { ...base, id: '4', from: 30, to: 20, at: '2026-01-10T12:01:00' });
    expect(logs).toHaveLength(1);
  });

  it('reconstrueix el progrés general en el passat', () => {
    const task = { id: 't', subjectId: 's', progress: 60, createdAt: '2026-01-01T00:00:00' } as never;
    const logs = [
      { id: '1', taskId: 't', subjectId: 's', taskTitle: 'x', from: 0, to: 30, at: '2026-01-05T10:00:00' },
      { id: '2', taskId: 't', subjectId: 's', taskTitle: 'x', from: 30, to: 60, at: '2026-01-07T10:00:00' },
    ];
    expect(globalProgressAt([task], logs, new Date('2026-01-04T00:00:00').getTime())).toBe(0);
    expect(globalProgressAt([task], logs, new Date('2026-01-06T00:00:00').getTime())).toBe(30);
    expect(globalProgressAt([task], logs, new Date('2026-01-08T00:00:00').getTime())).toBe(60);
  });
});

describe('pes i dia d’estudi', () => {
  beforeEach(reset);
  it('les tasques grans pesen més a la mitjana', () => {
    const s = useStore.getState();
    const a = s.addSubject({ name: 'A', color: '#9CC097', icon: 'book', examDate: null, grade: null });
    const base = { subjectId: a, kind: 'tema' as const, description: '', notes: '', priority: 'baixa' as const, dueDate: null, phases: {} };
    s.addTask({ ...base, title: 'gran', progress: 100, size: 'gran' });
    s.addTask({ ...base, title: 'petita', progress: 0, size: 'petita' });
    // (100·3 + 0·1) / 4 = 75
    expect(progressOf(getData().tasks)).toBe(75);
  });
  it('a les 2 de la matinada encara és el dia anterior', () => {
    const night = new Date(2026, 11, 22, 2, 0);
    expect(studyDayOf(night, 4).getDate()).toBe(21);
    expect(studyDayOf(new Date(2026, 11, 22, 5, 0), 4).getDate()).toBe(22);
    const [s, e] = studyDayBounds(new Date(2026, 11, 21), 4);
    expect(s.getHours()).toBe(4);
    expect(e.getDate()).toBe(22);
  });
  it('migra dades antigues sense perdre res', () => {
    const old = { subjects: [{ id: 's', name: 'X', color: '#9CC097', icon: 'book', examDate: null, archived: false, order: 0, createdAt: '' }], tasks: [{ id: 't', subjectId: 's', title: 'T', progress: 40, priority: 'alta', dueDate: null, order: 0, createdAt: '', updatedAt: '' }], phases: [], events: [{ id: 'e', title: 'E', type: 'examen', date: '2027-01-01' }], logs: [], settings: { theme: 'dark', name: 'M' } };
    const d = normalizeData(old as never);
    expect(d.tasks[0].size).toBe('mitjana');
    expect(d.tasks[0].progress).toBe(40);
    expect(d.events[0].taskIds).toEqual([]);
    expect(d.settings.dayEndsAt).toBe(4);
    expect(d.settings.theme).toBe('dark');
  });
});

describe('còpies de seguretat', () => {
  beforeEach(reset);
  it('exporta i torna a importar sense pèrdues', () => {
    const s = useStore.getState();
    const a = s.addSubject({ name: 'Història', color: '#E7A9B4', icon: 'landmark', examDate: '2027-01-20', grade: null });
    const t = s.addTask({ subjectId: a, kind: 'tema', title: 'Tema 1', description: 'd', notes: 'n', progress: 0, priority: 'alta', size: 'mitjana' as const, dueDate: '2027-01-10', phases: {} });
    useStore.getState().setProgress(t, 45);
    s.addEvent({ title: 'Parcial', type: 'examen', date: '2027-01-20', time: '09:00', subjectId: a, notes: '', taskIds: [], grade: null });
    const json = JSON.stringify(buildBackup(getData()));
    const parsed = parseBackup(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data).toEqual(getData());
      expect(parsed.summary.tasques).toBe(1);
    }
  });
  it('rebutja fitxers no vàlids', () => {
    expect(parseBackup('hola').ok).toBe(false);
    expect(parseBackup('{"a":1}').ok).toBe(false);
    const bad = buildBackup(getData()) as { data: { tasks: unknown[] } };
    bad.data.tasks.push({ id: 'x', subjectId: 'no-existeix', title: 't', progress: 10, priority: 'alta', size: 'mitjana' as const, dueDate: null, order: 0, createdAt: '', updatedAt: '' });
    const r = parseBackup(JSON.stringify(bad));
    expect(r.ok).toBe(false);
  });
});
