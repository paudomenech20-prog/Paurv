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
import { Button, Card, EmptyState, ProgressRing, SectionTitle } from '../components/ui';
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
        {/* Progrés global */}
        <Card className="relative overflow-hidden p-5 sm:p-6" style={{ background: 'linear-gradient(140deg, color-mix(in srgb, var(--lilac) 30%, var(--card)), color-mix(in srgb, var(--rose) 26%, var(--card)) 55%, color-mix(in srgb, var(--butter) 24%, var(--card)))' }}>
          <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-2">Progrés global</p>
          <div className="mt-3 flex items-center gap-5">
            <ProgressRing value={global} size={132} stroke={14} track="color-mix(in srgb, var(--card) 70%, transparent)" gradient={['#E7A9B4', '#B9A3E3', '#9CC097']}>
              <span className="font-display text-[34px] font-extrabold tracking-tight" data-testid="global-progress">
                {fmtPct(global)}
              </span>
            </ProgressRing>
            <div className="min-w-0 space-y-3">
              <div>
                <p className="font-display text-2xl font-extrabold leading-none">{fmtPct(global)}</p>
                <p className="text-sm font-medium text-ink-2">de la feina completada</p>
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold leading-none text-ink-2">{fmtPct(100 - global)}</p>
                <p className="text-sm font-medium text-ink-2">pendent</p>
              </div>
            </div>
          </div>
          <div className="mt-5 flex items-center gap-2 rounded-2xl bg-card/70 px-4 py-3 backdrop-blur">
            <Sparkles size={18} className="shrink-0 text-[#C99A2E]" />
            <p className="text-[15px] font-medium">
              {sum.points > 0 ? (
                <>
                  Avui has sumat <b className="font-extrabold">{fmtGain(sum.globalGain)}</b> al progrés global. Cada pas compta!
                </>
              ) : (
                'Qualsevol petit avenç d\u2019avui comptarà. Comença per un 5%.'
              )}
            </p>
          </div>
        </Card>

        {/* Avui i estats */}
        <div className="grid gap-4">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-2">Avui</p>
              <Link to="/activitat" className="inline-flex min-h-9 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-ink-2 hover:bg-card-2">
                Activitat <ArrowRight size={15} />
              </Link>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <div>
                <p className="font-display text-[28px] font-extrabold leading-none text-[#5E8F57] dark:text-sage" data-testid="today-gain">{fmtGain(sum.globalGain)}</p>
                <p className="mt-1 text-xs font-medium text-ink-2">progrés global</p>
              </div>
              <div>
                <p className="font-display text-[28px] font-extrabold leading-none">{sum.worked}</p>
                <p className="mt-1 text-xs font-medium text-ink-2">tasques treballades</p>
              </div>
              <div>
                <p className="font-display text-[28px] font-extrabold leading-none">{sum.completed.length}</p>
                <p className="mt-1 text-xs font-medium text-ink-2">finalitzades</p>
              </div>
            </div>
          </Card>
          <div className="grid grid-cols-3 gap-3">
            {[
              { n: counts.completada, l: 'Completades', c: 'var(--sage)' },
              { n: counts.proces, l: 'En procés', c: 'var(--butter)' },
              { n: counts.pendent, l: 'Pendents', c: 'var(--rose)' },
            ].map((x) => (
              <Card key={x.l} className="p-4" style={{ background: `color-mix(in srgb, ${x.c} 26%, var(--card))` }}>
                <p className="font-display text-[30px] font-extrabold leading-none">{x.n}</p>
                <p className="mt-1.5 text-[12.5px] font-semibold text-ink-2">{x.l}</p>
              </Card>
            ))}
          </div>
        </div>
      </div>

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
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 80px)' }}
        >
          <Plus size={26} />
        </button>
      )}

      <TaskForm open={creating} onClose={() => setCreating(false)} />
      <TaskForm open={!!editing} task={editing} onClose={() => setEditing(null)} />
    </div>
  );
};
