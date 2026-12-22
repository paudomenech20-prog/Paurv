// Accions sobre tasques amb un avís que permet desfer-les.
import { useCallback } from 'react';
import type { Task } from '../types';
import { useStore } from '../store/store';
import { clampProgress } from '../lib/progress';
import { useToast } from './ui';

const short = (s: string, n = 26) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const current = (id: string) => useStore.getState().tasks.find((t) => t.id === id);

export const useTaskActions = () => {
  const toast = useToast();

  /** Canvia el progrés i ofereix desfer-lo durant uns segons */
  const setProgress = useCallback(
    (task: Task, value: number) => {
      const before = current(task.id);
      if (!before) return;
      const from = before.progress;
      const to = clampProgress(value);
      if (from === to) return;
      useStore.getState().setProgress(task.id, to);
      toast(`${short(before.title)}: ${from}% → ${to}%`, {
        label: 'Desfés',
        run: () => {
          if (current(task.id)?.progress === to) useStore.getState().setProgress(task.id, from);
        },
      });
    },
    [toast],
  );

  const toggleComplete = useCallback(
    (task: Task) => {
      const before = current(task.id);
      if (!before) return;
      useStore.getState().toggleComplete(task.id);
      const after = current(task.id)!;
      toast(after.progress >= 100 ? `Completada! ${short(before.title)}` : `${short(before.title)}: ${after.progress}%`, {
        label: 'Desfés',
        run: () => {
          const now = current(task.id);
          if (now?.progress !== after.progress) return;
          useStore.getState().setProgress(task.id, before.progress);
          useStore.setState((s) => ({ tasks: s.tasks.map((t) => (t.id === task.id ? { ...t, prevProgress: before.prevProgress } : t)) }));
        },
      });
    },
    [toast],
  );

  const remove = useCallback(
    (task: Task) => {
      const snapshot = current(task.id);
      if (!snapshot) return;
      useStore.getState().deleteTask(task.id);
      toast('Tasca eliminada', { label: 'Desfés', run: () => useStore.getState().restoreTask(snapshot) });
    },
    [toast],
  );

  const duplicate = useCallback(
    (task: Task) => {
      const id = useStore.getState().duplicateTask(task.id);
      if (id) toast('Tasca duplicada', { label: 'Desfés', run: () => useStore.getState().deleteTask(id) });
    },
    [toast],
  );

  const markReviewed = useCallback(
    (task: Task) => {
      const before = current(task.id);
      if (!before) return;
      useStore.getState().markReviewed(task.id);
      toast(`Repàs registrat: ${short(before.title)}`, {
        label: 'Desfés',
        run: () => useStore.getState().setReviewState(task.id, before.lastReviewedAt, before.reviews),
      });
    },
    [toast],
  );

  return { setProgress, toggleComplete, remove, duplicate, markReviewed };
};
