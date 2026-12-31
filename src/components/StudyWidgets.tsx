import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookMarked, CalendarPlus, CheckCircle2, Clock, GraduationCap, Package, RotateCcw, TrendingUp } from 'lucide-react';
import type { Subject, Task } from '../types';
import { useStore } from '../store/store';
import { buildAgenda } from '../lib/agenda';
import { daysUntil, toKey } from '../lib/dates';
import { NEUTRAL_COLOR } from '../lib/catalog';
import { currentStudyDay, fmtPerDay, paceFor, reviewCandidates, reviewLabel, type Pace } from '../lib/study';
import { Card, cx, deep, soft } from './ui';
import { EventForm } from './Forms';
import { useTaskActions } from './useTaskActions';

/** Fila compacta d'una tasca amb botons ràpids */
export const TaskMini = ({ task, subject, mode = 'progress' }: { task: Task; subject?: Subject; mode?: 'progress' | 'review' }) => {
  const actions = useTaskActions();
  const color = subject?.color ?? NEUTRAL_COLOR;
  const done = task.progress >= 100;
  return (
    <div className="flex items-center gap-3 py-2.5" data-testid="task-mini">
      <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
      <Link to={`/assignatures/${task.subjectId}?tasca=${task.id}`} className="min-w-0 flex-1">
        <span className={cx('block truncate text-[15px] font-semibold', done && mode === 'progress' && 'text-ink-3 line-through')}>{task.title}</span>
        <span className="block truncate text-[12.5px] text-ink-2">
          {mode === 'review' ? reviewLabel(task) : subject?.name}
          {mode === 'progress' && <b className="font-bold" style={{ color: deep(color) }}> · {task.progress}%</b>}
        </span>
      </Link>
      {mode === 'review' ? (
        <button
          type="button"
          onClick={() => actions.markReviewed(task)}
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl px-3 text-[13px] font-bold active:scale-95"
          style={{ background: soft(color, 30), color: deep(color) }}
        >
          <RotateCcw size={14} /> Repassat
        </button>
      ) : (
        !done && (
          <div className="flex shrink-0 gap-1.5">
            {[5, 10].map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`Augmenta un ${n}% ${task.title}`}
                onClick={() => actions.setProgress(task, task.progress + n)}
                className="h-10 min-w-[46px] rounded-xl text-sm font-bold active:scale-90"
                style={{ background: soft(color, 28), color: deep(color) }}
              >
                +{n}
              </button>
            ))}
          </div>
        )
      )}
    </div>
  );
};

/** «Avui toca»: sessions planificades, exàmens i entregues imminents, i repassos suggerits */
export const TodayPlan = () => {
  const subjects = useStore((s) => s.subjects);
  const tasks = useStore((s) => s.tasks);
  const events = useStore((s) => s.events);
  const dayEndsAt = useStore((s) => s.settings.dayEndsAt);
  const [plan, setPlan] = useState(false);
  const subjectById = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const todayKey = toKey(currentStudyDay(dayEndsAt));

  const sessions = events
    .filter((e) => e.type === 'estudi' && e.date === todayKey && (!e.subjectId || subjectById.get(e.subjectId)?.archived !== true))
    .sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));
  const soon = useMemo(
    () =>
      buildAgenda({ subjects, tasks, events }).filter((i) => {
        const n = daysUntil(i.date);
        return i.type !== 'estudi' && !i.done && n >= 0 && n <= 1;
      }),
    [subjects, tasks, events],
  );
  // repassos: assignatures amb examen en els pròxims 14 dies
  const reviews = useMemo(() => {
    const near = subjects.filter((s) => !s.archived && s.examDate && daysUntil(s.examDate) >= 0 && daysUntil(s.examDate) <= 14);
    return near
      .flatMap((s) => reviewCandidates(tasks.filter((t) => t.subjectId === s.id), 2))
      .slice(0, 3);
  }, [subjects, tasks]);

  const empty = sessions.length === 0 && soon.length === 0 && reviews.length === 0;

  return (
    <section className="mt-11">
      <div className="mb-3 flex items-end justify-between gap-3 px-1">
        <h2 className="font-display text-[20px] font-bold tracking-tight">Avui toca</h2>
        <button type="button" onClick={() => setPlan(true)} className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-ink-2 hover:bg-card-2">
          <CalendarPlus size={16} /> Planifica
        </button>
      </div>
      {empty ? (
        <button
          type="button"
          onClick={() => setPlan(true)}
          className="flex w-full items-center gap-3 rounded-[24px] border border-dashed border-line px-5 py-4 text-left"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-card-2 text-ink-2">
            <BookMarked size={20} />
          </span>
          <span>
            <span className="block font-semibold">Res planificat per avui</span>
            <span className="block text-sm text-ink-2">Tria quins temes vols treballar i apareixeran aquí.</span>
          </span>
        </button>
      ) : (
        <div className="rounded-[26px] bg-card px-4 py-2 shadow-soft" data-testid="today-plan">
          {soon.map((i) => {
            const s = i.subjectId ? subjectById.get(i.subjectId) : undefined;
            const Icon = i.type === 'examen' ? GraduationCap : i.type === 'entrega' ? Package : Clock;
            const n = daysUntil(i.date);
            return (
              <div key={i.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl" style={{ background: soft(s?.color ?? NEUTRAL_COLOR, 40), color: deep(s?.color ?? NEUTRAL_COLOR) }}>
                  <Icon size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{i.title}</span>
                  <span className="block text-[12.5px] text-ink-2">{n === 0 ? 'Avui' : 'Demà'}{i.time ? ` · ${i.time}` : ''}</span>
                </span>
              </div>
            );
          })}
          {sessions.map((e) => {
            const s = e.subjectId ? subjectById.get(e.subjectId) : undefined;
            const linked = e.taskIds.map((id) => taskById.get(id)).filter(Boolean) as Task[];
            const done = linked.length > 0 && linked.every((t) => t.progress >= 100);
            return (
              <div key={e.id} className="border-b border-line py-3 last:border-0">
                <div className="flex items-center gap-2">
                  <BookMarked size={16} style={{ color: deep(s?.color ?? NEUTRAL_COLOR) }} />
                  <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{e.title}</span>
                  {e.time && <span className="text-[13px] font-semibold text-ink-2">{e.time}</span>}
                  {done && <CheckCircle2 size={18} className="text-[#7FAE78]" />}
                </div>
                {linked.length > 0 && (
                  <div className="mt-1 divide-y divide-line pl-1">
                    {linked.map((t) => (
                      <TaskMini key={t.id} task={t} subject={subjectById.get(t.subjectId)} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {reviews.length > 0 && (
            <div className="py-3">
              <p className="flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wide text-ink-3">
                <RotateCcw size={14} /> Per repassar abans de l'examen
              </p>
              <div className="divide-y divide-line">
                {reviews.map((t) => (
                  <TaskMini key={t.id} task={t} subject={subjectById.get(t.subjectId)} mode="review" />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      <EventForm open={plan} onClose={() => setPlan(false)} defaultDate={todayKey} defaultType="estudi" />
    </section>
  );
};

export const PaceLine = ({ pace, compact }: { pace: Pace; compact?: boolean }) => {
  const c = pace.subject.color;
  return (
    <div className={cx('flex items-start gap-2', compact ? 'text-[13px]' : 'text-[14.5px]')} data-testid="pace">
      <TrendingUp size={compact ? 15 : 17} className="mt-0.5 shrink-0" style={{ color: deep(c) }} />
      <p className="leading-snug">
        Queda un <b>{Math.round(pace.remaining)}%</b> i {pace.days === 1 ? 'hi ha 1 dia' : `hi ha ${pace.days} dies`}: amb{' '}
        <b style={{ color: deep(c) }}>{pace.perDay < 1 ? 'menys d\u2019un 1% al dia' : `~${fmtPerDay(pace.perDay)} al dia`}</b> n'hi ha prou.
        {pace.recentPerDay > 0 && (
          <span className="text-ink-2">
            {' '}
            {pace.onTrack ? 'Al ritme d\u2019aquesta setmana hi arribes amb temps.' : `Aquesta setmana: ~${fmtPerDay(pace.recentPerDay)} al dia.`}
          </span>
        )}
      </p>
    </div>
  );
};

/** Ritme orientatiu per a tots els exàmens propers (Inici) */
export const PaceCard = () => {
  const subjects = useStore((s) => s.subjects);
  const tasks = useStore((s) => s.tasks);
  const logs = useStore((s) => s.logs);
  const { dayEndsAt, showPace } = useStore((s) => s.settings);
  const paces = useMemo(
    () =>
      subjects
        .map((s) => paceFor(s, { subjects, tasks, logs }, dayEndsAt))
        .filter((p): p is Pace => !!p)
        .sort((a, b) => a.days - b.days)
        .slice(0, 3),
    [subjects, tasks, logs, dayEndsAt],
  );
  if (!showPace || paces.length === 0) return null;
  return (
    <section className="mt-11">
      <h2 className="mb-3 px-1 font-display text-[20px] font-bold tracking-tight">Ritme per als exàmens</h2>
      <Card className="divide-y divide-line px-4">
        {paces.map((p) => (
          <Link key={p.subject.id} to={`/assignatures/${p.subject.id}`} className="block py-3">
            <p className="mb-1 font-semibold" style={{ color: deep(p.subject.color) }}>
              {p.subject.name}
            </p>
            <PaceLine pace={p} compact />
          </Link>
        ))}
      </Card>
      <p className="mt-2 px-1 text-xs text-ink-3">És només orientatiu. Ho pots amagar a Configuració.</p>
    </section>
  );
};
