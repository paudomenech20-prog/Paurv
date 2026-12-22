export type Priority = 'baixa' | 'mitjana' | 'alta';
export type TaskKind = 'tema' | 'tasca';
export type EventType = 'examen' | 'entrega' | 'limit' | 'estudi';
export type ThemeMode = 'light' | 'dark' | 'system';
export type TaskStatus = 'pendent' | 'proces' | 'completada';
export type TaskSize = 'petita' | 'mitjana' | 'gran';

export interface Subject {
  id: string;
  name: string;
  /** Color en hexadecimal (#RRGGBB) */
  color: string;
  icon: string;
  /** Data d'examen YYYY-MM-DD */
  examDate: string | null;
  /** Nota final de l'assignatura (0–10) */
  grade: number | null;
  archived: boolean;
  order: number;
  createdAt: string;
}

export interface Task {
  id: string;
  subjectId: string;
  kind: TaskKind;
  title: string;
  description: string;
  notes: string;
  /** Enter entre 0 i 100 */
  progress: number;
  /** Progrés amb què es va crear la tasca (no compta com a progrés del dia) */
  initialProgress: number;
  /** Progrés previ quan es marca com a completada amb un sol toc */
  prevProgress: number | null;
  priority: Priority;
  /** Mida: quant pesa dins de la mitjana */
  size: TaskSize;
  dueDate: string | null;
  /** Darrer repàs (ISO) i nombre de repassos */
  lastReviewedAt: string | null;
  reviews: number;
  /** id de fase -> marcada */
  phases: Record<string, boolean>;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface Phase {
  id: string;
  name: string;
}

export interface StudyEvent {
  id: string;
  title: string;
  type: EventType;
  date: string;
  time: string | null;
  subjectId: string | null;
  notes: string;
  /** Temes o tasques que es treballaran en una sessió d'estudi */
  taskIds: string[];
  /** Nota obtinguda (exàmens i entregues) */
  grade: number | null;
}

/** Un canvi de progrés d'una tasca */
export interface ProgressLog {
  id: string;
  taskId: string;
  subjectId: string;
  taskTitle: string;
  from: number;
  to: number;
  /** ISO 8601 */
  at: string;
}

export interface NotificationPrefs {
  exams: boolean;
  deadlines: boolean;
  sessions: boolean;
  daily: boolean;
  /** Hora del recordatori diari, HH:MM */
  dailyTime: string;
}

export interface Settings {
  theme: ThemeMode;
  name: string;
  /** Hora en què acaba el «dia d'estudi» (0–6) */
  dayEndsAt: number;
  /** Mostra el ritme orientatiu per als exàmens */
  showPace: boolean;
  notifications: NotificationPrefs;
}

export interface AppData {
  subjects: Subject[];
  tasks: Task[];
  phases: Phase[];
  events: StudyEvent[];
  logs: ProgressLog[];
  settings: Settings;
}
