import type { AppData, EventType } from '../types';
import { todayKey } from './dates';

export interface AgendaItem {
  id: string;
  title: string;
  type: EventType;
  date: string;
  time: string | null;
  subjectId: string | null;
  source: 'event' | 'exam' | 'task';
  refId: string;
  done?: boolean;
  notes?: string;
  taskIds?: string[];
  grade?: number | null;
}

/** Esdeveniments del calendari + exàmens de les assignatures + dates límit de les tasques */
export const buildAgenda = (data: Pick<AppData, 'subjects' | 'tasks' | 'events'>): AgendaItem[] => {
  const visible = new Map(data.subjects.filter((s) => !s.archived).map((s) => [s.id, s]));
  const items: AgendaItem[] = [];
  for (const e of data.events) {
    if (e.subjectId && !visible.has(e.subjectId) && data.subjects.some((s) => s.id === e.subjectId)) continue;
    items.push({ id: e.id, title: e.title, type: e.type, date: e.date, time: e.time, subjectId: e.subjectId, source: 'event', refId: e.id, notes: e.notes, taskIds: e.taskIds, grade: e.grade });
  }
  for (const s of visible.values()) {
    if (s.examDate)
      items.push({ id: `exam-${s.id}`, title: `Examen · ${s.name}`, type: 'examen', date: s.examDate, time: null, subjectId: s.id, source: 'exam', refId: s.id, grade: s.grade });
  }
  for (const t of data.tasks) {
    if (!t.dueDate || !visible.has(t.subjectId)) continue;
    items.push({ id: `task-${t.id}`, title: t.title, type: 'limit', date: t.dueDate, time: null, subjectId: t.subjectId, source: 'task', refId: t.id, done: t.progress >= 100 });
  }
  return items.sort((a, b) => (a.date + (a.time ?? '99')).localeCompare(b.date + (b.time ?? '99')));
};

export const upcoming = (items: AgendaItem[], types: EventType[] = ['examen', 'entrega', 'limit']) => {
  const today = todayKey();
  return items.filter((i) => i.date >= today && types.includes(i.type) && !i.done);
};

export const itemsByDate = (items: AgendaItem[]) => {
  const map = new Map<string, AgendaItem[]>();
  for (const i of items) {
    const arr = map.get(i.date) ?? [];
    arr.push(i);
    map.set(i.date, arr);
  }
  return map;
};
