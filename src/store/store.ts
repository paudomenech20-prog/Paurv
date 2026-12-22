import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { AppData, Phase, Priority, Settings, StudyEvent, Subject, Task, TaskKind, TaskSize, ThemeMode } from '../types';
import { DEFAULT_SETTINGS, normalizeData } from '../lib/normalize';
import { DEFAULT_PHASES } from '../lib/catalog';
import { appendLog, clampProgress } from '../lib/progress';
import { hybridStorage } from '../lib/storage';

export const uid = () =>
  (crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

const nowIso = () => new Date().toISOString();

export const defaultPhases = (): Phase[] => DEFAULT_PHASES.map((name) => ({ id: uid(), name }));

export const emptyData = (): AppData => ({
  subjects: [],
  tasks: [],
  phases: defaultPhases(),
  events: [],
  logs: [],
  settings: { ...DEFAULT_SETTINGS },
});

export interface SubjectInput {
  name: string;
  color: string;
  icon: string;
  examDate: string | null;
  grade: number | null;
}

export interface TaskInput {
  subjectId: string;
  kind: TaskKind;
  title: string;
  description: string;
  notes: string;
  progress: number;
  priority: Priority;
  size: TaskSize;
  dueDate: string | null;
  phases: Record<string, boolean>;
}

export type EventInput = Omit<StudyEvent, 'id'>;

interface Actions {
  addSubject: (input: SubjectInput) => string;
  updateSubject: (id: string, patch: Partial<SubjectInput>) => void;
  deleteSubject: (id: string) => void;
  restoreSubject: (subject: Subject, tasks: Task[], eventIds: string[]) => void;
  setArchived: (id: string, archived: boolean) => void;
  reorderSubjects: (ids: string[]) => void;

  addTask: (input: TaskInput) => string;
  updateTask: (id: string, patch: Partial<Omit<TaskInput, 'progress'>>) => void;
  setProgress: (id: string, value: number) => void;
  toggleComplete: (id: string) => void;
  deleteTask: (id: string) => void;
  restoreTask: (task: Task) => void;
  markReviewed: (id: string) => void;
  setReviewState: (id: string, lastReviewedAt: string | null, reviews: number) => void;
  duplicateTask: (id: string) => string | null;
  reorderTasks: (subjectId: string, ids: string[]) => void;
  togglePhase: (taskId: string, phaseId: string) => void;

  addPhase: (name: string) => void;
  renamePhase: (id: string, name: string) => void;
  deletePhase: (id: string) => void;
  restorePhase: (phase: Phase, index: number, values: Record<string, boolean>) => void;
  reorderPhases: (ids: string[]) => void;

  addEvent: (input: EventInput) => string;
  updateEvent: (id: string, patch: Partial<EventInput>) => void;
  deleteEvent: (id: string) => void;
  restoreEvent: (event: StudyEvent) => void;

  updateSettings: (patch: Partial<Settings>) => void;
  setTheme: (theme: ThemeMode) => void;
  setName: (name: string) => void;

  replaceAll: (data: AppData) => void;
  resetAll: () => void;
}

export type Store = AppData & Actions & { savedAt: number };

const reorder = <T extends { id: string; order: number }>(items: T[], ids: string[]) => {
  const pos = new Map(ids.map((id, i) => [id, i]));
  return items.map((it) => (pos.has(it.id) ? { ...it, order: pos.get(it.id)! } : it));
};

export const pickData = (s: AppData): AppData => ({
  subjects: s.subjects,
  tasks: s.tasks,
  phases: s.phases,
  events: s.events,
  logs: s.logs,
  settings: s.settings,
});

export const useStore = create<Store>()(
  persist(
    (set, get) => {
      /** Canvia el progrés d'una tasca i en deixa constància a l'historial */
      const changeProgress = (id: string, value: number, extra: Partial<Task> = {}) => {
        const s = get();
        const task = s.tasks.find((t) => t.id === id);
        if (!task) return;
        const to = clampProgress(value);
        if (to === task.progress && Object.keys(extra).length === 0) return;
        const at = nowIso();
        set({
          tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...extra, progress: to, updatedAt: at } : t)),
          logs: appendLog(
            s.logs,
            { id: uid(), taskId: id, subjectId: task.subjectId, taskTitle: task.title, from: task.progress, to, at },
            s.settings.dayEndsAt ?? 0,
          ),
        });
      };

      return {
        ...emptyData(),
        savedAt: 0,

        addSubject: (input) => {
          const id = uid();
          const order = Math.max(-1, ...get().subjects.map((s) => s.order)) + 1;
          const subject: Subject = { id, ...input, name: input.name.trim(), archived: false, order, createdAt: nowIso() };
          set({ subjects: [...get().subjects, subject] });
          return id;
        },
        updateSubject: (id, patch) =>
          set({ subjects: get().subjects.map((s) => (s.id === id ? { ...s, ...patch } : s)) }),
        deleteSubject: (id) =>
          set({
            subjects: get().subjects.filter((s) => s.id !== id),
            tasks: get().tasks.filter((t) => t.subjectId !== id),
            events: get().events.map((e) => (e.subjectId === id ? { ...e, subjectId: null } : e)),
          }),
        restoreSubject: (subject, tasks, eventIds) => {
          const s = get();
          if (s.subjects.some((x) => x.id === subject.id)) return;
          const ids = new Set(eventIds);
          set({
            subjects: [...s.subjects, subject],
            tasks: [...s.tasks, ...tasks.filter((t) => !s.tasks.some((x) => x.id === t.id))],
            events: s.events.map((e) => (ids.has(e.id) ? { ...e, subjectId: subject.id } : e)),
          });
        },
        setArchived: (id, archived) =>
          set({ subjects: get().subjects.map((s) => (s.id === id ? { ...s, archived } : s)) }),
        reorderSubjects: (ids) => set({ subjects: reorder(get().subjects, ids) }),

        addTask: (input) => {
          const id = uid();
          const at = nowIso();
          const siblings = get().tasks.filter((t) => t.subjectId === input.subjectId);
          const order = Math.max(-1, ...siblings.map((t) => t.order)) + 1;
          const progress = clampProgress(input.progress);
          const task: Task = {
            id,
            ...input,
            title: input.title.trim(),
            progress,
            initialProgress: progress,
            prevProgress: null,
            lastReviewedAt: null,
            reviews: 0,
            order,
            createdAt: at,
            updatedAt: at,
          };
          set({ tasks: [...get().tasks, task] });
          return id;
        },
        updateTask: (id, patch) => {
          const at = nowIso();
          const s = get();
          const task = s.tasks.find((t) => t.id === id);
          if (!task) return;
          let order = task.order;
          if (patch.subjectId && patch.subjectId !== task.subjectId) {
            order = Math.max(-1, ...s.tasks.filter((t) => t.subjectId === patch.subjectId).map((t) => t.order)) + 1;
          }
          set({
            tasks: s.tasks.map((t) =>
              t.id === id ? { ...t, ...patch, title: (patch.title ?? t.title).trim(), order, updatedAt: at } : t,
            ),
          });
        },
        setProgress: (id, value) => {
          const task = get().tasks.find((t) => t.id === id);
          if (!task) return;
          changeProgress(id, value, clampProgress(value) < 100 ? { prevProgress: null } : {});
        },
        toggleComplete: (id) => {
          const task = get().tasks.find((t) => t.id === id);
          if (!task) return;
          if (task.progress >= 100) changeProgress(id, task.prevProgress ?? 0, { prevProgress: null });
          else changeProgress(id, 100, { prevProgress: task.progress });
        },
        deleteTask: (id) => set({ tasks: get().tasks.filter((t) => t.id !== id) }),
        restoreTask: (task) => {
          const s = get();
          if (s.tasks.some((t) => t.id === task.id) || !s.subjects.some((x) => x.id === task.subjectId)) return;
          set({ tasks: [...s.tasks, task] });
        },
        markReviewed: (id) =>
          set({
            tasks: get().tasks.map((t) =>
              t.id === id ? { ...t, lastReviewedAt: nowIso(), reviews: (t.reviews ?? 0) + 1, updatedAt: nowIso() } : t,
            ),
          }),
        setReviewState: (id, lastReviewedAt, reviews) =>
          set({ tasks: get().tasks.map((t) => (t.id === id ? { ...t, lastReviewedAt, reviews } : t)) }),
        duplicateTask: (id) => {
          const s = get();
          const t = s.tasks.find((x) => x.id === id);
          if (!t) return null;
          const newId = uid();
          const at = nowIso();
          const copy: Task = {
            ...t,
            id: newId,
            title: `${t.title} (còpia)`,
            initialProgress: t.progress,
            prevProgress: null,
            lastReviewedAt: null,
            reviews: 0,
            phases: { ...t.phases },
            order: t.order + 0.5,
            createdAt: at,
            updatedAt: at,
          };
          const list = [...s.tasks, copy];
          // renumera l'ordre de l'assignatura
          const ordered = list.filter((x) => x.subjectId === t.subjectId).sort((a, b) => a.order - b.order);
          set({ tasks: reorder(list, ordered.map((x) => x.id)) });
          return newId;
        },
        reorderTasks: (_subjectId, ids) => set({ tasks: reorder(get().tasks, ids) }),
        togglePhase: (taskId, phaseId) =>
          set({
            tasks: get().tasks.map((t) =>
              t.id === taskId ? { ...t, phases: { ...t.phases, [phaseId]: !t.phases[phaseId] }, updatedAt: nowIso() } : t,
            ),
          }),

        addPhase: (name) => set({ phases: [...get().phases, { id: uid(), name: name.trim() }] }),
        renamePhase: (id, name) =>
          set({ phases: get().phases.map((p) => (p.id === id ? { ...p, name: name.trim() } : p)) }),
        deletePhase: (id) =>
          set({
            phases: get().phases.filter((p) => p.id !== id),
            tasks: get().tasks.map((t) => {
              if (!(id in t.phases)) return t;
              const phases = { ...t.phases };
              delete phases[id];
              return { ...t, phases };
            }),
          }),
        restorePhase: (phase, index, values) => {
          const s = get();
          if (s.phases.some((p) => p.id === phase.id)) return;
          const phases = [...s.phases];
          phases.splice(Math.min(index, phases.length), 0, phase);
          set({
            phases,
            tasks: s.tasks.map((t) => (t.id in values ? { ...t, phases: { ...t.phases, [phase.id]: values[t.id] } } : t)),
          });
        },
        reorderPhases: (ids) => {
          const byId = new Map(get().phases.map((p) => [p.id, p]));
          set({ phases: ids.map((id) => byId.get(id)!).filter(Boolean) });
        },

        addEvent: (input) => {
          const id = uid();
          set({ events: [...get().events, { id, ...input, title: input.title.trim() }] });
          return id;
        },
        updateEvent: (id, patch) => set({ events: get().events.map((e) => (e.id === id ? { ...e, ...patch } : e)) }),
        deleteEvent: (id) => set({ events: get().events.filter((e) => e.id !== id) }),
        restoreEvent: (event) => {
          if (get().events.some((e) => e.id === event.id)) return;
          set({ events: [...get().events, event] });
        },

        updateSettings: (patch) => set({ settings: { ...get().settings, ...patch } }),

        setTheme: (theme) => set({ settings: { ...get().settings, theme } }),
        setName: (name) => set({ settings: { ...get().settings, name } }),

        replaceAll: (data) => set({ ...pickData(normalizeData(data as never)) }),
        resetAll: () => set({ ...emptyData() }),
      };
    },
    {
      name: 'paurv-data',
      version: 2,
      storage: createJSONStorage(() => hybridStorage),
      partialize: (s) => ({ ...pickData(s), savedAt: Date.now() }),
      // Les dades desades amb versions anteriors es completen amb els camps nous
      migrate: (persisted) => persisted as Store,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Store>;
        if (!p.subjects) return current;
        return { ...current, ...normalizeData(p as never), savedAt: Number(p.savedAt ?? 0) };
      },
    },
  ),
);

export const getData = (): AppData => pickData(useStore.getState());
