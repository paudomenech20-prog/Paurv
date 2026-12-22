// Exportació i importació de còpies de seguretat en JSON, amb validació prèvia.
import { z } from 'zod';
import type { AppData } from '../types';
import { clampProgress } from './progress';

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

const subject = z.object({
  id: z.string().min(1),
  name: z.string(),
  color: hex,
  icon: z.string(),
  examDate: dateKey.nullable(),
  grade: z.number().min(0).max(10).nullable().default(null),
  archived: z.boolean(),
  order: z.number(),
  createdAt: z.string(),
});

const task = z.object({
  id: z.string().min(1),
  subjectId: z.string().min(1),
  kind: z.enum(['tema', 'tasca']).default('tasca'),
  title: z.string(),
  description: z.string().default(''),
  notes: z.string().default(''),
  progress: z.number().min(0).max(100),
  initialProgress: z.number().min(0).max(100).default(0),
  prevProgress: z.number().nullable().default(null),
  priority: z.enum(['baixa', 'mitjana', 'alta']),
  size: z.enum(['petita', 'mitjana', 'gran']).default('mitjana'),
  dueDate: dateKey.nullable(),
  lastReviewedAt: z.string().nullable().default(null),
  reviews: z.number().int().min(0).default(0),
  phases: z.record(z.string(), z.boolean()).default({}),
  order: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const phase = z.object({ id: z.string().min(1), name: z.string() });

const event = z.object({
  id: z.string().min(1),
  title: z.string(),
  type: z.enum(['examen', 'entrega', 'limit', 'estudi']),
  date: dateKey,
  time: z.string().nullable(),
  subjectId: z.string().nullable(),
  notes: z.string().default(''),
  taskIds: z.array(z.string()).default([]),
  grade: z.number().min(0).max(10).nullable().default(null),
});

const log = z.object({
  id: z.string().min(1),
  taskId: z.string(),
  subjectId: z.string(),
  taskTitle: z.string(),
  from: z.number().min(0).max(100),
  to: z.number().min(0).max(100),
  at: z.string(),
});

const settings = z.object({
  theme: z.enum(['light', 'dark', 'system']).default('light'),
  name: z.string().default(''),
  dayEndsAt: z.number().int().min(0).max(6).default(4),
  showPace: z.boolean().default(true),
  notifications: z
    .object({
      exams: z.boolean().default(true),
      deadlines: z.boolean().default(true),
      sessions: z.boolean().default(true),
      daily: z.boolean().default(false),
      dailyTime: z.string().regex(/^\d{2}:\d{2}$/).default('20:00'),
    })
    .default({ exams: true, deadlines: true, sessions: true, daily: false, dailyTime: '20:00' }),
});

const backupSchema = z.object({
  app: z.literal('PAURV'),
  version: z.number(),
  exportedAt: z.string(),
  data: z.object({
    subjects: z.array(subject),
    tasks: z.array(task),
    phases: z.array(phase),
    events: z.array(event),
    logs: z.array(log),
    settings,
  }),
});

export const BACKUP_VERSION = 2;

export const buildBackup = (data: AppData) => ({
  app: 'PAURV' as const,
  version: BACKUP_VERSION,
  exportedAt: new Date().toISOString(),
  data,
});

export const backupFileName = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `PAURV-copia-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
};

export type ParsedBackup =
  | { ok: true; data: AppData; exportedAt: string; summary: Record<string, number> }
  | { ok: false; error: string };

export const parseBackup = (text: string): ParsedBackup => {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: 'El fitxer no és un JSON vàlid.' };
  }
  const res = backupSchema.safeParse(json);
  if (!res.success) {
    const issue = res.error.issues[0];
    const where = issue?.path?.join(' › ') || 'fitxer';
    if ((json as { app?: string })?.app !== 'PAURV')
      return { ok: false, error: 'Aquest fitxer no és una còpia de seguretat de PAURV.' };
    return { ok: false, error: `La còpia té dades no vàlides (${where}).` };
  }
  const d = res.data.data;
  // Coherència: tasques amb assignatura existent i progrés enter
  const subjectIds = new Set(d.subjects.map((s) => s.id));
  const orphan = d.tasks.filter((t) => !subjectIds.has(t.subjectId)).length;
  if (orphan > 0) return { ok: false, error: `Hi ha ${orphan} tasques sense assignatura vàlida.` };
  const ids = [...d.subjects, ...d.tasks, ...d.events].map((x) => x.id);
  if (new Set(ids).size !== ids.length) return { ok: false, error: 'La còpia conté identificadors duplicats.' };

  const data: AppData = {
    ...d,
    tasks: d.tasks.map((t) => ({ ...t, progress: clampProgress(t.progress) })),
  };
  return {
    ok: true,
    data,
    exportedAt: res.data.exportedAt,
    summary: {
      assignatures: d.subjects.length,
      tasques: d.tasks.length,
      esdeveniments: d.events.length,
      registres: d.logs.length,
    },
  };
};
