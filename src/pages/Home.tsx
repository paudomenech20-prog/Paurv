import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarClock, ChartLine, Flag, Plus, Sparkles, Target } from 'lucide-react';
import { useStore } from '../store/store';
import { activeTasks, countByStatus, fmtGain, fmtPct, progressOf, summarizeRange } from '../lib/progress';
import { daysUntil, formatLongDate, greeting } from '../lib/dates';
import { todayBounds } from '../lib/study';
import { PaceCard, TodayPlan } from '../components/StudyWidgets';
import { buildAgenda, upcoming } from '../lib/agenda';
import { PRIORITY_RANK } from '../lib/catalog';
import { Button, Card, EmptyState, ProgressRing, SectionTitle, CountUp } from '../components/ui';
import { SubjectForm, TaskForm } from '../components/Forms';
import { TaskCard } from '../components/TaskCard';
import { SubjectCard } from '../components/SubjectCard';
import { AgendaRow } from '../components/AgendaRow';
import type { Task } from '../types';

export const Welcome = () => {
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  return (
    <div className="flex min-h-[calc(100dvh-140px)] flex-col items-center justify-center py-8 text-center">
      <div className="relative mb-8 h-44 w-44">
        <div className="absolute -left-6 top-2 h-24 w-24 rounded-full bg-rose/60 blur-xl" />
        <div className="absolute -right-4 bottom-0 h-24 w-24 rounded-full bg-sage/60 blur-xl" />
        <div className="absolute right-6 top-0 h-16 w-16 rounded-full bg-lilac/60 blur-xl" />
        <div className="relative flex h-full w-full items-center justify-center rounded-[44px] bg-card shadow-lift">
          <ProgressRing value={72} size={120} stroke={14} gradient={['#E7A9B4', '#B9A3E3', '#9CC097']}>
            <span className="font-display text-4xl font-extrabold">P</span>
          </ProgressRing>
        </div>
      </div>
      <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 text-sm font-semibold text-ink-2 shadow-soft">
        <Sparkles size={15} className="text-[#C99A2E]" /> Cada petit progrés compta
      </p>
      <h1 className="font-display text-[44px] font-extrabold leading-[1] tracking-[-0.03em] sm:text-[56px]">
        Benvinguda
        <br />a <span className="bg-gradient-to-r from-[#D98A9A] via-[#A78BD8] to-[#7FAE78] bg-clip-text text-transparent">PAURV</span>
      </h1>
      <p className="mx-auto mt-4 max-w-sm text-[17px] leading-relaxed text-ink-2">
        Organitza les assignatures, registra cada avenç —encara que sigui un 5%— i mira com creix el teu progrés.
      </p>
      <div className="mt-7 grid w-full max-w-sm gap-2 text-left">
        {[
          { icon: <Target size={18} />, t: 'Progrés en percentatge, no només fet o pendent', c: 'var(--sage)' },
          { icon: <CalendarClock size={18} />, t: 'Exàmens, entregues i compte enrere', c: 'var(--rose)' },
          { icon: <ChartLine size={18} />, t: 'El teu avenç de cada dia, setmana i mes', c: 'var(--lilac)' },
        ].map((f) => (
          <div key={f.t} className="flex items-center gap-3 rounded-2xl bg-card/80 px-4 py-3 shadow-soft">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${f.c} 40%, var(--card))` }}>
              {f.icon}
            </span>
            <span className="text-[15px] font-medium">{f.t}</span>
          </div>
        ))}
      </div>
      <Button className="mt-8 h-14 w-full max-w-sm text-[17px]" onClick={() => setOpen(true)}>
        <Plus size={20} /> Crea la primera assignatura
      </Button>
      <SubjectForm open={open} onClose={() => setOpen(false)} onSaved={(id) => nav(`/assignatures/${id}`)} />
    </div>
  );
};

export const Home = () => {
  const subjects = useStore((s) => s.subjects);
  const tasks = useStore((s) => s.tasks);
  const logs = useStore((s) => s.logs);
  const events = useStore((s) => s.events);
  const name = useStore((s) => s.settings.name);
  const dayEndsAt = useStore((s) => s.settings.dayEndsAt);
  const [editing, setEditing] = useState<Task | null>(null);
  const [creating, setCreating] = useState(false);

  const data = useMemo(() => ({ subjects, tasks, logs }), [subjects, tasks, logs]);
  const act = useMemo(() => activeTasks(data), [data]);
  const global = progressOf(act);
  const counts = countByStatus(act);
  const [dayStart, dayEnd] = todayBounds(dayEndsAt);
  const sum = useMemo(() => summarizeRange(data, dayStart, dayEnd), [data, dayStart.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const visibleSubjects = subjects.filter((s) => !s.archived).sort((a, b) => a.order - b.order);
  const agenda = useMemo(() => upcoming(buildAgenda({ subjects, tasks, events })).slice(0, 5), [subjects, tasks, events]);
  const priority = useMemo(() => {
    const open = act
      .filter((t) => t.progress < 100)
      .sort(
        (a, b) =>
          PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
          (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') ||
          b.progress - a.progress,
      );
    // Prioritàries: prioritat alta o data límit en els pròxims 7 dies
    const flagged = open.filter((t) => t.priority === 'alta' || (t.dueDate && daysUntil(t.dueDate) <= 7));
    return (flagged.length ? flagged : open).slice(0, 4);
  }, [act]);
  const subjectById = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  if (subjects.length === 0) return <Welcome />;

  return (
    <div>
      <header className="mb-5 flex items-start justify-between gap-3 pt-3 lg:pt-6">
        <div>
          <p className="text-sm font-semibold text-ink-2">{formatLongDate(new Date())}</p>
          <h1 className="mt-1 font-display text-[34px] font-extrabold leading-[1.05] tracking-[-0.02em] sm:text-[42px]">
            {greeting()}
            {name ? `, ${name}` : ''}
          </h1>
        </div>
        <div className="hidden sm:block">
          <Button className="h-12" onClick={() => setCreating(true)} disabled={visibleSubjects.length === 0}>
            <Plus size={18} /> Nova tasca
          </Button>
        </div>
      </header>

      {/* Element principal: el progrés global */}
      <section className="glass-tint relative overflow-hidden rounded-[32px] px-6 pb-6 pt-7 sm:px-8 sm:pt-8" style={{ background: 'linear-gradient(150deg, color-mix(in srgb, var(--lilac) 34%, transparent), color-mix(in srgb, var(--rose) 24%, transparent) 60%, color-mix(in srgb, var(--butter) 22%, transparent)), var(--glass)' }}>
        <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:gap-8 sm:text-left">
          <ProgressRing value={global} size={176} stroke={16} track="color-mix(in srgb, var(--card) 72%, transparent)" gradient={['#E7A9B4', '#B9A3E3', '#9CC097']}>
            <span className="flex flex-col items-center">
              <span className="font-display text-[46px] font-extrabold leading-none tracking-tight" data-testid="global-progress">
                <CountUp value={global} format={(n) => fmtPct(n)} />
              </span>
              <span className="mt-1 text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-2">completat</span>
            </span>
          </ProgressRing>
          <div className="min-w-0">
            <p className="font-display text-[22px] font-bold leading-tight tracking-tight sm:text-[26px]">
              {sum.points > 0 ? (
                <>
                  Avui has sumat <span className="text-[#5E8F57] dark:text-sage" data-testid="today-gain"><CountUp value={sum.globalGain} format={(n) => fmtGain(n)} /></span>
                </>
              ) : (
                <>
                  Avui encara cap avenç<span className="sr-only" data-testid="today-gain">{fmtGain(sum.globalGain)}</span>
                </>
              )}
            </p>
            <p className="mt-1.5 text-[15px] text-ink-2">
              {sum.points > 0 ? 'Cada petit progrés compta.' : 'Un 5% ja és un bon començament.'} Queda un {fmtPct(100 - global)}.
            </p>
          </div>
        </div>
      </section>

      {/* Resum secundari, discret */}
      <Link to="/activitat" className="glass mt-3 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-[14px] text-ink-2 transition hover:bg-card/60">
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span><b className="font-bold text-ink"><CountUp value={counts.completada} /></b> completades</span>
          <span><b className="font-bold text-ink"><CountUp value={counts.proces} /></b> en procés</span>
          <span><b className="font-bold text-ink"><CountUp value={counts.pendent} /></b> pendents</span>
          {sum.worked > 0 && <span><b className="font-bold text-ink">{sum.worked}</b> treballades avui</span>}
        </span>
        <ArrowRight size={16} className="shrink-0" />
      </Link>

      <TodayPlan />
      <PaceCard />

      <SectionTitle
        action={
          <Link to="/assignatures" className="inline-flex min-h-9 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-ink-2 hover:bg-card-2">
            Totes <ArrowRight size={15} />
          </Link>
        }
      >
        Assignatures
      </SectionTitle>
      {visibleSubjects.length === 0 ? (
        <EmptyState icon={<BookOpen />} title="Totes les assignatures estan arxivades" text="Pots recuperar-les des d'Assignatures." />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {visibleSubjects.map((s) => (
            <SubjectCard key={s.id} subject={s} tasks={tasks} />
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
        <section>
          <SectionTitle
            action={
              <Link to="/calendari" className="inline-flex min-h-9 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-ink-2 hover:bg-card-2">
                Calendari <ArrowRight size={15} />
              </Link>
            }
          >
            Pròxims exàmens i entregues
          </SectionTitle>
          {agenda.length === 0 ? (
            <EmptyState icon={<CalendarClock />} title="Res a la vista" text="Afegeix exàmens i entregues des del calendari o a cada assignatura." />
          ) : (
            <Card className="divide-y divide-line px-2">
              {agenda.map((i) => (
                <AgendaRow key={i.id} item={i} subject={i.subjectId ? subjectById.get(i.subjectId) : undefined} countdown />
              ))}
            </Card>
          )}
        </section>

        <section>
          <SectionTitle>Tasques prioritàries</SectionTitle>
          {priority.length === 0 ? (
            <EmptyState
              icon={<Flag />}
              title={act.length === 0 ? 'Encara no hi ha tasques' : 'Tot completat!'}
              text={act.length === 0 ? 'Crea temes i tasques dins de cada assignatura.' : 'Has completat totes les tasques actives.'}
              action={
                visibleSubjects.length > 0 && (
                  <Button variant="soft" onClick={() => setCreating(true)}>
                    <Plus size={18} /> Nova tasca
                  </Button>
                )
              }
            />
          ) : (
            <div className="space-y-3">
              {priority.map((t) => (
                <TaskCard key={t.id} task={t} subject={subjectById.get(t.subjectId)} showSubject onEdit={setEditing} />
              ))}
            </div>
          )}
        </section>
      </div>

      {visibleSubjects.length > 0 && (
        <button
          type="button"
          onClick={() => setCreating(true)}
          aria-label="Nova tasca"
          className="fixed right-5 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-ink text-bg shadow-lift transition active:scale-90 sm:hidden"
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 92px)' }}
        >
          <Plus size={26} />
        </button>
      )}

      <TaskForm open={creating} onClose={() => setCreating(false)} />
      <TaskForm open={!!editing} task={editing} onClose={() => setEditing(null)} />
    </div>
  );
};
