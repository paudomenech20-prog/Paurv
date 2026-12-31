import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { RotateCcw, Archive, ArchiveRestore, ChevronLeft, GraduationCap, ListChecks, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useStore } from '../store/store';
import { countByStatus, fmtPct, progressOf, statusOf } from '../lib/progress';
import { daysUntil, formatDayMonth } from '../lib/dates';
import { PRIORITY_RANK } from '../lib/catalog';
import type { Priority, Task, TaskStatus } from '../types';
import { Button, Card, cx, deep, EmptyState, inputCls, ProgressRing, soft, SubjectIcon, useConfirm, useToast, glassBg, tint, CountUp } from '../components/ui';
import { SubjectForm, TaskForm } from '../components/Forms';
import { DragHandle, TaskCard } from '../components/TaskCard';
import { SortableList } from '../components/Sortable';
import { PaceLine, TaskMini } from '../components/StudyWidgets';
import { paceFor, reviewCandidates } from '../lib/study';
import { Menu } from '../components/Menu';

type Filter = 'totes' | TaskStatus;
type Sort = 'manual' | 'data' | 'prioritat' | 'progres';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'totes', label: 'Totes' },
  { value: 'pendent', label: 'Sense començar' },
  { value: 'proces', label: 'En procés' },
  { value: 'completada', label: 'Completades' },
];

export const SubjectDetail = () => {
  const { id } = useParams();
  const [params] = useSearchParams();
  const highlightId = params.get('tasca');
  const nav = useNavigate();
  const subject = useStore((s) => s.subjects.find((x) => x.id === id));
  const allTasks = useStore((s) => s.tasks);
  const allSubjects = useStore((s) => s.subjects);
  const logs = useStore((s) => s.logs);
  const settings = useStore((s) => s.settings);
  const reorderTasks = useStore((s) => s.reorderTasks);
  const setArchived = useStore((s) => s.setArchived);
  const deleteSubject = useStore((s) => s.deleteSubject);
  const confirm = useConfirm();
  const toast = useToast();

  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('totes');
  const [prio, setPrio] = useState<'totes' | Priority>('totes');
  const [sort, setSort] = useState<Sort>('manual');
  const [showFilters, setShowFilters] = useState(false);
  const [taskForm, setTaskForm] = useState<{ open: boolean; task: Task | null }>({ open: false, task: null });
  const [editSubject, setEditSubject] = useState(false);

  const tasks = useMemo(() => allTasks.filter((t) => t.subjectId === id).sort((a, b) => a.order - b.order), [allTasks, id]);

  const shown = useMemo(() => {
    const norm = (s: string) => s.toLocaleLowerCase('ca').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const nq = norm(q.trim());
    let list = tasks.filter(
      (t) =>
        (filter === 'totes' || statusOf(t.progress) === filter) &&
        (prio === 'totes' || t.priority === prio) &&
        (!nq || norm(`${t.title} ${t.description} ${t.notes}`).includes(nq)),
    );
    if (sort === 'data') list = [...list].sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
    if (sort === 'prioritat') list = [...list].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
    if (sort === 'progres') list = [...list].sort((a, b) => b.progress - a.progress);
    return list;
  }, [tasks, q, filter, prio, sort]);

  if (!subject)
    return (
      <div className="pt-10">
        <EmptyState
          icon={<ListChecks />}
          title="No s'ha trobat l'assignatura"
          text="Potser s'ha eliminat."
          action={
            <Link to="/assignatures">
              <Button variant="soft">Torna a Assignatures</Button>
            </Link>
          }
        />
      </div>
    );

  const p = progressOf(tasks);
  const c = countByStatus(tasks);
  const exam = subject.examDate ? daysUntil(subject.examDate) : null;
  const pace = settings.showPace ? paceFor(subject, { subjects: allSubjects, tasks: allTasks, logs }, settings.dayEndsAt) : null;
  const reviews = exam !== null && exam >= 0 && exam <= 21 ? reviewCandidates(tasks, 3) : [];
  const canDrag = sort === 'manual' && filter === 'totes' && prio === 'totes' && !q.trim() && shown.length > 1;
  const filtered = filter !== 'totes' || prio !== 'totes' || q.trim() !== '';

  const remove = async () => {
    const ok = await confirm({
      title: `Vols eliminar «${subject.name}»?`,
      message: tasks.length ? `També s'eliminaran les seves ${tasks.length} tasques. Si només vols amagar-la, arxiva-la.` : 'Aquesta acció no es pot desfer.',
      confirmLabel: 'Elimina',
      danger: true,
    });
    if (ok) {
      const st = useStore.getState();
      const snap = { subject: subject, tasks: st.tasks.filter((t) => t.subjectId === subject.id), events: st.events.filter((e) => e.subjectId === subject.id).map((e) => e.id) };
      deleteSubject(subject.id);
      toast('Assignatura eliminada', { label: 'Desfés', run: () => useStore.getState().restoreSubject(snap.subject, snap.tasks, snap.events) });
      nav('/assignatures');
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between pt-2 lg:pt-5">
        <Link to="/assignatures" className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-xl px-2 font-semibold text-ink-2 hover:bg-card-2">
          <ChevronLeft size={20} /> Assignatures
        </Link>
        <Menu
          items={[
            { label: 'Edita l\u2019assignatura', icon: <Pencil size={18} />, onClick: () => setEditSubject(true) },
            subject.archived
              ? { label: 'Recupera', icon: <ArchiveRestore size={18} />, onClick: () => setArchived(subject.id, false) }
              : {
                  label: 'Arxiva',
                  icon: <Archive size={18} />,
                  onClick: () => {
                    setArchived(subject.id, true);
                    toast('Assignatura arxivada', { label: 'Desfés', run: () => setArchived(subject.id, false) });
                  },
                },
            { label: 'Elimina', icon: <Trash2 size={18} />, onClick: remove, danger: true },
          ]}
        />
      </div>

      <Card
        className="relative mt-2 overflow-hidden p-5 sm:p-6"
        style={{ background: glassBg(tint(subject.color, 56), tint(subject.color, 18)) }}
      >
        <div className="relative flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <SubjectIcon icon={subject.icon} color={subject.color} size={46} className="bg-card/80!" />
            <h1 className="mt-3 break-words font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.02em] sm:text-[40px]" style={{ color: deep(subject.color) }}>
              {subject.name}
            </h1>
            {subject.archived && <span className="mt-1 inline-block rounded-full bg-card/80 px-2 py-0.5 text-xs font-bold text-ink-2">Arxivada</span>}
          </div>
          <ProgressRing value={p} size={112} stroke={12} color={deep(subject.color)} track={soft(subject.color, 75)}>
            <span className="font-display text-[26px] font-extrabold" style={{ color: deep(subject.color) }} data-testid="subject-progress">
              <CountUp value={p} format={(n) => fmtPct(n)} />
            </span>
          </ProgressRing>
        </div>
        <div className="relative mt-4 flex flex-wrap gap-2">
          <span className="py-1 pr-1 text-[13.5px] font-medium text-ink-2">
            {c.completada}/{tasks.length} completades · queda un {fmtPct(100 - p)}
          </span>
          {subject.examDate ? (
            <button type="button" onClick={() => setEditSubject(true)} className="inline-flex items-center gap-1.5 rounded-full bg-card/80 px-3 py-1 text-[13px] font-bold" style={{ color: deep(subject.color) }}>
              <GraduationCap size={15} />
              {exam! < 0 ? `Examen fet (${formatDayMonth(subject.examDate)})` : exam === 0 ? 'Examen avui!' : `Examen en ${exam} ${exam === 1 ? 'dia' : 'dies'} · ${formatDayMonth(subject.examDate)}`}
            </button>
          ) : (
            <button type="button" onClick={() => setEditSubject(true)} className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-ink-3 px-3 py-1 text-[13px] font-semibold text-ink-2">
              <Plus size={14} /> Data d'examen
            </button>
          )}
          {subject.grade != null && (
            <span className="rounded-full bg-card/80 px-3 py-1 text-[13px] font-bold" style={{ color: deep(subject.color) }}>
              Nota: {String(subject.grade).replace('.', ',')}
            </span>
          )}
          {subject.grade == null && exam !== null && exam < 0 && (
            <button type="button" onClick={() => setEditSubject(true)} className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-ink-3 px-3 py-1 text-[13px] font-semibold text-ink-2">
              <Plus size={14} /> Afegeix la nota
            </button>
          )}
        </div>
        {pace && (
          <div className="relative mt-3 border-t border-[color-mix(in_srgb,var(--ink)_8%,transparent)] pt-3">
            <PaceLine pace={pace} compact />
          </div>
        )}
      </Card>

      {reviews.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 flex items-center gap-2 px-1 font-display text-xl font-bold">
            <RotateCcw size={19} /> Per repassar
          </h2>
          <div className="rounded-[24px] bg-card px-4 py-1 shadow-soft">
            <div className="divide-y divide-line">
              {reviews.map((t) => (
                <TaskMini key={t.id} task={t} subject={subject} mode="review" />
              ))}
            </div>
          </div>
          <p className="mt-2 px-1 text-xs text-ink-3">Temes estudiats que fa més temps que no repasses.</p>
        </section>
      )}

      <div className="mt-6 flex items-center gap-2">
        <div className="relative flex-1">
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
          <input className={cx(inputCls, 'bg-card pl-10 pr-10')} placeholder="Cerca temes i tasques" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cerca" type="search" />
          {q && (
            <button type="button" aria-label="Esborra la cerca" onClick={() => setQ('')} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-3">
              <X size={16} />
            </button>
          )}
        </div>
        <Button className="h-12 shrink-0 px-4" onClick={() => setTaskForm({ open: true, task: null })} aria-label="Afegeix tema o tasca">
          <Plus size={20} /> <span className="hidden sm:inline">Afegeix</span>
        </Button>
      </div>

      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            aria-pressed={filter === f.value}
            className={cx('min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition', filter === f.value ? 'bg-ink text-bg' : 'bg-card text-ink-2 shadow-soft')}
          >
            {f.label}
            {f.value !== 'totes' && <span className="ml-1.5 opacity-60">{c[f.value]}</span>}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          aria-expanded={showFilters}
          className={cx('min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition', showFilters || prio !== 'totes' || sort !== 'manual' ? 'bg-ink text-bg' : 'text-ink-2')}
        >
          Més filtres
        </button>
      </div>
      {showFilters && (
      <div className="anim-rise mt-2 flex gap-2">
        <select aria-label="Filtra per prioritat" className={cx(inputCls, 'min-h-11 min-w-0 flex-1 bg-card py-2 font-semibold')} value={prio} onChange={(e) => setPrio(e.target.value as typeof prio)}>
          <option value="totes">Totes les prioritats</option>
          <option value="alta">Alta</option>
          <option value="mitjana">Mitjana</option>
          <option value="baixa">Baixa</option>
        </select>
        <select aria-label="Ordena" className={cx(inputCls, 'min-h-11 min-w-0 flex-1 bg-card py-2 font-semibold')} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="manual">Ordre manual</option>
          <option value="data">Data límit</option>
          <option value="prioritat">Prioritat</option>
          <option value="progres">Progrés</option>
        </select>
      </div>
      )}

      <div className="mt-4">
        {tasks.length === 0 ? (
          <EmptyState
            icon={<ListChecks />}
            title="Encara no hi ha temes ni tasques"
            text="Afegeix el primer tema i registra el teu avenç poc a poc."
            action={
              <Button onClick={() => setTaskForm({ open: true, task: null })}>
                <Plus size={18} /> Afegeix el primer tema
              </Button>
            }
          />
        ) : shown.length === 0 ? (
          <EmptyState icon={<Search />} title="Cap resultat" text="Prova amb una altra cerca o canvia els filtres." />
        ) : canDrag ? (
          <SortableList
            className="space-y-3"
            items={shown}
            onReorder={(ids) => reorderTasks(subject.id, ids)}
            render={(t, h) => <TaskCard task={t} subject={subject} onEdit={(task) => setTaskForm({ open: true, task })} dragHandle={<DragHandle {...h} />} highlight={t.id === highlightId} />}
          />
        ) : (
          <div className="space-y-3">
            {shown.map((t) => (
              <TaskCard key={t.id} task={t} subject={subject} onEdit={(task) => setTaskForm({ open: true, task })} highlight={t.id === highlightId} />
            ))}
          </div>
        )}
        {filtered && shown.length > 0 && <p className="mt-3 px-1 text-xs text-ink-3">Mostrant {shown.length} de {tasks.length}.</p>}
      </div>

      <TaskForm open={taskForm.open} task={taskForm.task} defaultSubjectId={subject.id} onClose={() => setTaskForm({ open: false, task: null })} />
      <SubjectForm open={editSubject} subject={subject} onClose={() => setEditSubject(false)} />
    </div>
  );
};
