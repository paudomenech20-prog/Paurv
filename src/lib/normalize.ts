// Completa les dades antigues amb els camps nous (migració segura, sense perdre res).
import type { AppData, NotificationPrefs, Settings, StudyEvent, Subject, Task } from '../types';

export const DEFAULT_NOTIFICATIONS: NotificationPrefs = {
  exams: true,
  deadlines: true,
  sessions: true,
  daily: false,
  dailyTime: '20:00',
};

export const DEFAULT_SETTINGS: Settings = {
  theme: 'light',
  name: '',
  dayEndsAt: 4,
  showPace: true,
  notifications: DEFAULT_NOTIFICATIONS,
};

type Loose<T> = Partial<T> & Record<string, unknown>;

export const normalizeSubject = (s: Loose<Subject>): Subject =>
  ({ grade: null, examDate: null, archived: false, ...s }) as Subject;

export const normalizeTask = (t: Loose<Task>): Task =>
  ({
    kind: 'tasca',
    description: '',
    notes: '',
    initialProgress: 0,
    prevProgress: null,
    size: 'mitjana',
    lastReviewedAt: null,
    reviews: 0,
    phases: {},
    ...t,
  }) as Task;

export const normalizeEvent = (e: Loose<StudyEvent>): StudyEvent =>
  ({ notes: '', taskIds: [], grade: null, time: null, subjectId: null, ...e }) as StudyEvent;

export const normalizeSettings = (s: Loose<Settings> | undefined): Settings => ({
  ...DEFAULT_SETTINGS,
  ...(s ?? {}),
  notifications: { ...DEFAULT_NOTIFICATIONS, ...((s?.notifications as Partial<NotificationPrefs>) ?? {}) },
});

export const normalizeData = (d: Loose<AppData>): AppData => ({
  subjects: ((d.subjects as Loose<Subject>[]) ?? []).map(normalizeSubject),
  tasks: ((d.tasks as Loose<Task>[]) ?? []).map(normalizeTask),
  phases: (d.phases as AppData['phases']) ?? [],
  events: ((d.events as Loose<StudyEvent>[]) ?? []).map(normalizeEvent),
  logs: (d.logs as AppData['logs']) ?? [],
  settings: normalizeSettings(d.settings as Loose<Settings>),
});
