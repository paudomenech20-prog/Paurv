// Càlculs de progrés de PAURV. Funcions pures (sense estat) per poder-les provar.
import type { AppData, ProgressLog, Subject, Task, TaskSize, TaskStatus } from '../types';
import { addDays, studyDayOf, toKey } from './dates';

export const clampProgress = (n: number) => {
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, Math.round(n)));
};

export const statusOf = (progress: number): TaskStatus =>
  progress >= 100 ? 'completada' : progress <= 0 ? 'pendent' : 'proces';

export const STATUS_LABEL: Record<TaskStatus, string> = {
  pendent: 'Sense començar',
  proces: 'En procés',
  completada: 'Completada',
};

export const mean = (values: number[]) =>
  values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;

/** Tasques que compten per al progrés general: les de les assignatures no arxivades */
export const activeTasks = (data: Pick<AppData, 'subjects' | 'tasks'>) => {
  const active = new Set(data.subjects.filter((s) => !s.archived).map((s) => s.id));
  return data.tasks.filter((t) => active.has(t.subjectId));
};

export const tasksOf = (tasks: Task[], subjectId: string) =>
  tasks.filter((t) => t.subjectId === subjectId).sort((a, b) => a.order - b.order);

/** Pes de cada mida de tasca dins de la mitjana */
export const SIZE_WEIGHT: Record<TaskSize, number> = { petita: 1, mitjana: 2, gran: 3 };
export const weightOf = (t: Pick<Task, 'size'>) => SIZE_WEIGHT[t.size] ?? 2;

/** Mitjana ponderada del progrés de les tasques (les parcials hi contribueixen) */
export const weightedMean = (items: { value: number; weight: number }[]) => {
  const w = items.reduce((a, i) => a + i.weight, 0);
  return w === 0 ? 0 : items.reduce((a, i) => a + i.value * i.weight, 0) / w;
};

export const progressOf = (tasks: Task[]) => weightedMean(tasks.map((t) => ({ value: t.progress, weight: weightOf(t) })));

export const subjectProgress = (subject: Subject, tasks: Task[]) =>
  progressOf(tasks.filter((t) => t.subjectId === subject.id));

export const countByStatus = (tasks: Task[]) => {
  const out = { pendent: 0, proces: 0, completada: 0 };
  for (const t of tasks) out[statusOf(t.progress)]++;
  return out;
};

/** Format de percentatge: enters si és exacte, si no un decimal (coma catalana) */
export const fmtPct = (n: number, decimals = 0) => {
  const v = Number(n.toFixed(decimals));
  return `${v.toLocaleString('ca-ES', { maximumFractionDigits: decimals })}%`;
};

/** Format d'un guany: +3,2% */
export const fmtGain = (n: number, unit = '%') => {
  const abs = Math.abs(n);
  const decimals = abs > 0 && abs < 10 && !Number.isInteger(Number(abs.toFixed(1))) ? 1 : 0;
  const v = Number(abs.toFixed(decimals)).toLocaleString('ca-ES', { maximumFractionDigits: decimals });
  const sign = n > 0.0001 ? '+' : n < -0.0001 ? '−' : '';
  return `${sign}${v}${unit}`;
};

// ───────────────────────── Historial ─────────────────────────

const MERGE_WINDOW_MS = 10 * 60 * 1000;

/**
 * Afegeix un canvi de progrés a l'historial. Els canvis consecutius de la mateixa
 * tasca en pocs minuts (i el mateix dia) es fusionen en una sola entrada, de manera
 * que l'historial queda net i el progrés no es duplica.
 */
export const appendLog = (
  logs: ProgressLog[],
  entry: Omit<ProgressLog, 'id'> & { id: string },
  dayEndHour = 0,
): ProgressLog[] => {
  if (entry.from === entry.to) return logs;
  const now = new Date(entry.at).getTime();
  for (let i = logs.length - 1; i >= 0; i--) {
    const l = logs[i];
    if (l.taskId !== entry.taskId) continue;
    const t = new Date(l.at).getTime();
    const sameDay = toKey(studyDayOf(new Date(l.at), dayEndHour)) === toKey(studyDayOf(new Date(entry.at), dayEndHour));
    if (sameDay && now - t <= MERGE_WINDOW_MS && l.to === entry.from) {
      const merged = { ...l, to: entry.to, at: entry.at, taskTitle: entry.taskTitle, subjectId: entry.subjectId };
      const rest = logs.filter((_, j) => j !== i);
      return merged.from === merged.to ? rest : [...rest, merged];
    }
    break; // només mirem l'última entrada d'aquesta tasca
  }
  return [...logs, entry];
};

const sortedLogs = (logs: ProgressLog[]) =>
  [...logs].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

export interface TaskDelta {
  taskId: string;
  subjectId: string;
  title: string;
  from: number;
  to: number;
  delta: number;
  completed: boolean;
  lastAt: string;
}

/**
 * Canvi net de cada tasca en un interval [start, end): valor al final menys valor
 * a l'inici. Modificar una tasca diverses vegades no duplica el progrés.
 */
export const deltasInRange = (logs: ProgressLog[], start: Date, end: Date): TaskDelta[] => {
  const s = start.getTime();
  const e = end.getTime();
  const map = new Map<string, TaskDelta>();
  for (const l of sortedLogs(logs)) {
    const t = new Date(l.at).getTime();
    if (t < s || t >= e) continue;
    const cur = map.get(l.taskId);
    if (!cur) {
      map.set(l.taskId, {
        taskId: l.taskId,
        subjectId: l.subjectId,
        title: l.taskTitle,
        from: l.from,
        to: l.to,
        delta: l.to - l.from,
        completed: false,
        lastAt: l.at,
      });
    } else {
      cur.to = l.to;
      cur.delta = cur.to - cur.from;
      cur.title = l.taskTitle;
      cur.subjectId = l.subjectId;
      cur.lastAt = l.at;
    }
  }
  const out = [...map.values()];
  for (const d of out) d.completed = d.from < 100 && d.to >= 100;
  return out.sort((a, b) => b.delta - a.delta);
};

/** Progrés que tenia una tasca en un instant donat, reconstruït amb l'historial */
export const progressAt = (task: Task, logs: ProgressLog[], time: number) => {
  let before: ProgressLog | null = null;
  let after: ProgressLog | null = null;
  for (const l of logs) {
    if (l.taskId !== task.id) continue;
    const t = new Date(l.at).getTime();
    if (t <= time) {
      if (!before || t >= new Date(before.at).getTime()) before = l;
    } else if (!after || t < new Date(after.at).getTime()) after = l;
  }
  if (before) return before.to;
  if (after) return after.from;
  return task.progress;
};

/** Progrés general (mitjana ponderada de les tasques actives que ja existien) en un instant */
export const globalProgressAt = (tasks: Task[], logs: ProgressLog[], time: number) => {
  const existing = tasks.filter((t) => new Date(t.createdAt).getTime() <= time);
  return weightedMean(existing.map((t) => ({ value: progressAt(t, logs, time), weight: weightOf(t) })));
};

export interface RangeSummary {
  deltas: TaskDelta[];
  /** Aportació al progrés general: suma ponderada dels canvis nets / pes total de les tasques actives */
  globalGain: number;
  /** Suma de punts percentuals positius (esforç, no és un percentatge global) */
  points: number;
  worked: number;
  completed: TaskDelta[];
  activeDays: number;
  bySubject: { subjectId: string; gain: number; worked: number }[];
}

export const summarizeRange = (
  data: Pick<AppData, 'subjects' | 'tasks' | 'logs'>,
  start: Date,
  end: Date,
): RangeSummary => {
  const act = activeTasks(data);
  const byId = new Map(act.map((t) => [t.id, t]));
  const deltas = deltasInRange(data.logs, start, end);
  const inScope = deltas.filter((d) => byId.has(d.taskId));
  const existing = act.filter((t) => new Date(t.createdAt).getTime() < end.getTime());
  const totalW = (existing.length ? existing : act).reduce((a, t) => a + weightOf(t), 0);
  const net = inScope.reduce((a, d) => a + d.delta * weightOf(byId.get(d.taskId)!), 0);
  const globalGain = totalW ? net / totalW : 0;

  const bySubjectMap = new Map<string, { subjectId: string; gain: number; worked: number }>();
  for (const d of inScope) {
    const task = byId.get(d.taskId)!;
    const sid = task.subjectId;
    const w = act.filter((t) => t.subjectId === sid).reduce((a, t) => a + weightOf(t), 0) || 1;
    const cur = bySubjectMap.get(sid) ?? { subjectId: sid, gain: 0, worked: 0 };
    cur.gain += (d.delta * weightOf(task)) / w;
    cur.worked += 1;
    bySubjectMap.set(sid, cur);
  }

  // dies amb algun progrés positiu
  const days = new Set<string>();
  for (let d = start; d < end; d = addDays(d, 1)) {
    const dd = deltasInRange(data.logs, d, addDays(d, 1));
    if (dd.some((x) => x.delta > 0)) days.add(toKey(d));
  }

  return {
    deltas,
    globalGain,
    points: deltas.reduce((a, d) => a + Math.max(0, d.delta), 0),
    worked: deltas.length,
    completed: deltas.filter((d) => d.completed),
    activeDays: days.size,
    bySubject: [...bySubjectMap.values()].sort((a, b) => b.gain - a.gain),
  };
};

/**
 * Sèrie diària per als gràfics: guany del dia i progrés general al final del dia.
 * `start` ha de ser l'inici del primer dia d'estudi (p. ex. a les 4:00).
 */
export const dailySeries = (data: Pick<AppData, 'subjects' | 'tasks' | 'logs'>, start: Date, days: number) => {
  const act = activeTasks(data);
  const out: { key: string; date: Date; gain: number; global: number }[] = [];
  const now = Date.now();
  for (let i = 0; i < days; i++) {
    const d = addDays(start, i);
    const end = addDays(d, 1);
    const s = summarizeRange({ ...data, tasks: data.tasks }, d, end);
    const at = Math.min(end.getTime() - 1, now);
    out.push({
      key: toKey(d), // el dia d'estudi comença a l'hora límit, així que la data és la correcta
      date: d,
      gain: d.getTime() > now ? 0 : s.globalGain,
      global: d.getTime() > now ? NaN : globalProgressAt(act, data.logs, at),
    });
  }
  return out;
};
