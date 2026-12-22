// Eines d'estudi: ritme orientatiu, repàs i suggeriments a partir de les fases.
import type { AppData, Phase, Subject, Task } from '../types';
import { addDays, daysUntil, studyDayBounds, studyDayOf } from './dates';
import { progressOf, summarizeRange } from './progress';

/** Dia d'estudi actual (a mitjanit) i els seus límits */
export const currentStudyDay = (endHour: number, now = new Date()) => studyDayOf(now, endHour);
export const todayBounds = (endHour: number, now = new Date()) => studyDayBounds(currentStudyDay(endHour, now), endHour);

export interface Pace {
  subject: Subject;
  remaining: number;
  days: number;
  perDay: number;
  /** Mitjana dels últims 7 dies (en punts del progrés de l'assignatura) */
  recentPerDay: number;
  onTrack: boolean;
}

/**
 * Ritme orientatiu: quant cal avançar cada dia per acabar l'assignatura abans de
 * l'examen. És només informatiu (sense alarmes).
 */
export const paceFor = (subject: Subject, data: Pick<AppData, 'subjects' | 'tasks' | 'logs'>, endHour: number, now = new Date()): Pace | null => {
  if (!subject.examDate || subject.archived) return null;
  const days = daysUntil(subject.examDate, now);
  const own = data.tasks.filter((t) => t.subjectId === subject.id);
  if (own.length === 0 || days < 1) return null;
  const remaining = 100 - progressOf(own);
  if (remaining <= 0.5) return null;
  const [, todayEnd] = todayBounds(endHour, now);
  const weekStart = addDays(todayEnd, -7);
  const week = summarizeRange(data, weekStart, todayEnd);
  const recentPerDay = (week.bySubject.find((b) => b.subjectId === subject.id)?.gain ?? 0) / 7;
  const perDay = remaining / days;
  return { subject, remaining, days, perDay, recentPerDay, onTrack: recentPerDay >= perDay * 0.95 };
};

export const fmtPerDay = (n: number) =>
  n < 1 ? '<1%' : `${Number(n.toFixed(n < 10 ? 1 : 0)).toLocaleString('ca-ES', { maximumFractionDigits: 1 })}%`;

/** Dies des del darrer repàs (null si mai) */
export const daysSinceReview = (t: Task, now = new Date()) =>
  t.lastReviewedAt ? Math.floor((now.getTime() - new Date(t.lastReviewedAt).getTime()) / 86_400_000) : null;

/**
 * Temes a repassar: els que ja s'han estudiat bastant (≥ 50%), començant pels que
 * fa més temps que no es repassen (o que no s'han repassat mai).
 */
export const reviewCandidates = (tasks: Task[], limit = 3, now = new Date()) =>
  tasks
    .filter((t) => t.kind === 'tema' && t.progress >= 50 && (daysSinceReview(t, now) ?? 999) >= 2)
    .sort((a, b) => {
      const da = daysSinceReview(a, now) ?? 999;
      const db = daysSinceReview(b, now) ?? 999;
      return db - da || b.progress - a.progress;
    })
    .slice(0, limit);

export const reviewLabel = (t: Task, now = new Date()) => {
  const d = daysSinceReview(t, now);
  if (d === null) return 'Encara no repassat';
  if (d === 0) return 'Repassat avui';
  if (d === 1) return 'Repassat ahir';
  return `Repassat fa ${d} dies`;
};

/** Percentatge suggerit segons les fases marcades (arrodonit a 5) */
export const phaseSuggestion = (task: Task, phases: Phase[]) => {
  if (phases.length === 0) return null;
  const done = phases.filter((p) => task.phases[p.id]).length;
  if (done === 0) return null;
  const pct = Math.round(((done / phases.length) * 100) / 5) * 5;
  return pct > task.progress + 4 ? { done, total: phases.length, pct } : null;
};
