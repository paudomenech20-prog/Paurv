import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { CalendarClock, Check, ChevronDown, Copy, GripVertical, Pencil, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import type { Subject, Task } from '../types';
import { useStore } from '../store/store';
import { NEUTRAL_COLOR, PRIORITY_COLOR, SIZE_LABEL } from '../lib/catalog';
import { daysUntil, formatDayMonth } from '../lib/dates';
import { statusOf } from '../lib/progress';
import { phaseSuggestion, reviewLabel } from '../lib/study';
import { Confetti, cx, deep, soft, useConfirm } from './ui';
import { PercentInput, ProgressSlider, QuickButtons } from './ProgressControls';
import { Menu } from './Menu';
import { useTaskActions } from './useTaskActions';

interface Props {
  task: Task;
  subject?: Subject;
  showSubject?: boolean;
  onEdit: (task: Task) => void;
  dragHandle?: ReactNode;
  highlight?: boolean;
}

export const DragHandle = (props: React.HTMLAttributes<HTMLButtonElement>) => (
  <button
    type="button"
    aria-label="Arrossega per reordenar"
    {...props}
    className="-ml-1 flex h-11 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-ink-3 active:cursor-grabbing"
  >
    <GripVertical size={18} />
  </button>
);

const DueChip = ({ date, done }: { date: string; done: boolean }) => {
  const n = daysUntil(date);
  const late = !done && n < 0;
  const soon = !done && n >= 0 && n <= 3;
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
        late ? 'bg-[#F6D5DA] text-[#9E3C4E] dark:bg-[#4A2730] dark:text-[#F4B6C0]' : soon ? 'bg-[#F7E8C2] text-[#7A5A12] dark:bg-[#43391F] dark:text-[#F0D58C]' : 'bg-card-2 text-ink-2',
      )}
    >
      <CalendarClock size={12} />
      {n === 0 ? 'Avui' : n === 1 ? 'Demà' : formatDayMonth(date)}
    </span>
  );
};

export const TaskCard = memo(function TaskCard({ task, subject, showSubject, onEdit, dragHandle, highlight }: Props) {
  const color = subject?.color ?? NEUTRAL_COLOR;
  const phases = useStore((s) => s.phases);
  const togglePhase = useStore((s) => s.togglePhase);
  const actions = useTaskActions();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [celebrate, setCelebrate] = useState(0);
  const [confetti, setConfetti] = useState(false);
  const prev = useRef(task.progress);
  const el = useRef<HTMLDivElement>(null);

  const done = task.progress >= 100;
  const isTema = task.kind === 'tema';
  const status = statusOf(task.progress);
  const phaseDone = phases.filter((p) => task.phases[p.id]).length;
  const suggestion = task.kind === 'tema' ? phaseSuggestion(task, phases) : null;
  const set = (v: number) => actions.setProgress(task, v);

  useEffect(() => {
    if (prev.current < 100 && task.progress >= 100) {
      setCelebrate((c) => c + 1);
      setConfetti(true);
      const t = window.setTimeout(() => setConfetti(false), 1100);
      prev.current = task.progress;
      return () => window.clearTimeout(t);
    }
    prev.current = task.progress;
  }, [task.progress]);

  // Reacció visual a cada canvi de progrés
  const [bump, setBump] = useState(0);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setBump((b) => b + 1);
  }, [task.progress]);

  useEffect(() => {
    if (highlight) el.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [highlight]);

  const remove = async () => {
    const ok = await confirm({
      title: 'Vols eliminar aquesta tasca?',
      message: <>S'eliminarà «{task.title}». L'historial d'activitat es conserva.</>,
      confirmLabel: 'Elimina',
      danger: true,
    });
    if (ok) actions.remove(task);
  };

  return (
    <div
      ref={el}
      className={cx(
        'relative rounded-[24px] bg-card p-4 pr-2.5 shadow-soft transition',
        highlight && 'ring-2 ring-offset-2 ring-offset-bg',
        bump > 0 && (bump % 2 ? 'card-bump' : 'card-bump-b'),
      )}
      style={{ ['--bump' as string]: color, ...(highlight ? { ['--tw-ring-color' as string]: color } : {}) } as React.CSSProperties}
      data-testid="task-card"
    >
      <div className="flex items-start gap-2.5">
        {dragHandle}
        <button
          type="button"
          onClick={() => actions.toggleComplete(task)}
          aria-label={done ? 'Desmarca com a completada' : 'Marca com a completada'}
          className="relative mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-90"
          style={done ? { background: color, borderColor: color, color: deep(color) } : { borderColor: soft(color, 70) }}
        >
          {done && (
            <svg key={celebrate} viewBox="0 0 24 24" width="18" height="18" className="anim-check" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          )}
          {!done && status === 'proces' && <span className="h-3 w-3 rounded-full" style={{ background: soft(color, 85) }} />}
          {confetti && <Confetti key={celebrate} colors={[color, '#E7A9B4', '#B9A3E3', '#EDCF7E', '#94BCE6']} />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1 pt-1">
              <p
                className={cx('break-words text-[16px] font-semibold leading-snug transition', done && 'text-ink-3 line-through decoration-2')}
                style={done ? { textDecorationColor: color } : undefined}
              >
                {task.title}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {showSubject && subject && (
                  <span className="rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: soft(color, 30), color: deep(color) }}>
                    {subject.name}
                  </span>
                )}
                {task.kind === 'tasca' && <span className="rounded-full bg-card-2 px-2 py-0.5 text-xs font-semibold text-ink-2">Tasca</span>}
                {task.size !== 'mitjana' && (
                  <span className="rounded-full bg-card-2 px-2 py-0.5 text-xs font-semibold text-ink-2" title="Mida dins de la mitjana">
                    {SIZE_LABEL[task.size]}
                  </span>
                )}
                {task.priority === 'alta' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-card-2 px-2 py-0.5 text-xs font-semibold text-ink-2">
                    <span className="h-2 w-2 rounded-full" style={{ background: PRIORITY_COLOR.alta }} />
                    Prioritat alta
                  </span>
                )}
                {task.dueDate && <DueChip date={task.dueDate} done={done} />}
              </div>
            </div>
            <PercentInput value={task.progress} onChange={set} className="mt-0.5 px-1 text-[22px] leading-none" color={done ? deep(color) : undefined} />
            <Menu
              className="-mt-1.5"
              items={[
                { label: 'Edita', icon: <Pencil size={18} />, onClick: () => onEdit(task) },
                { label: 'Duplica', icon: <Copy size={18} />, onClick: () => actions.duplicate(task) },
                { label: 'Elimina', icon: <Trash2 size={18} />, onClick: remove, danger: true },
              ]}
            />
          </div>

          {task.description && <p className="mt-1.5 line-clamp-2 pr-2 text-sm text-ink-2">{task.description}</p>}
        </div>
      </div>

      <div className="pl-1">
        <div className="mt-1 pr-1.5">
          <ProgressSlider value={task.progress} color={color} onCommit={set} label={`Progrés de ${task.title}`} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pr-1">
          <QuickButtons value={task.progress} color={color} onChange={set} />
          {(isTema || task.notes) && (
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              className="inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-[13px] font-semibold text-ink-2 transition hover:bg-card-2"
            >
              {isTema ? (
                <>
                  Fases {phases.length > 0 && <span className="tabular-nums">{phaseDone}/{phases.length}</span>}
                </>
              ) : (
                'Notes'
              )}
              <ChevronDown size={16} className={cx('transition', open && 'rotate-180')} />
            </button>
          )}
        </div>

        {open && (
          <div className="anim-rise mt-2 pr-1.5">
            {isTema && (phases.length === 0 ? (
              <p className="text-sm text-ink-3">No hi ha fases definides. Les pots afegir a Configuració.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {phases.map((p) => {
                  const on = !!task.phases[p.id];
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => togglePhase(task.id, p.id)}
                      className="inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition active:scale-95"
                      style={on ? { background: soft(color, 32), borderColor: 'transparent', color: deep(color) } : { borderColor: 'var(--line)', color: 'var(--ink-2)' }}
                    >
                      <span
                        className="flex h-5 w-5 items-center justify-center rounded-md border-2"
                        style={on ? { background: color, borderColor: color, color: '#fff' } : { borderColor: 'var(--ink-3)' }}
                      >
                        {on && <Check size={13} strokeWidth={3.5} className="check-pop" />}
                      </span>
                      {p.name}
                    </button>
                  );
                })}
              </div>
            ))}

            {isTema && suggestion && (
              <button
                type="button"
                onClick={() => set(suggestion.pct)}
                className="anim-rise mt-3 flex min-h-11 w-full items-center gap-2 rounded-2xl px-3 py-2 text-left text-sm font-semibold"
                style={{ background: soft(color, 24), color: deep(color) }}
                data-testid="phase-suggestion"
              >
                <Sparkles size={16} className="shrink-0" />
                <span className="flex-1">
                  Has marcat {suggestion.done} de {suggestion.total} fases. Vols posar-lo al <b>{suggestion.pct}%</b>?
                </span>
                <span className="shrink-0 rounded-xl bg-card px-2.5 py-1 text-[13px] font-bold">Sí</span>
              </button>
            )}

            {isTema && (
            <div className="mt-3 flex items-center gap-2 rounded-2xl bg-card-2 px-3 py-2">
              <RotateCcw size={16} className="shrink-0 text-ink-3" />
              <span className="flex-1 text-sm text-ink-2" data-testid="review-label">
                {reviewLabel(task)}
                {task.reviews > 1 && ` · ${task.reviews} repassos`}
              </span>
              <button
                type="button"
                onClick={() => actions.markReviewed(task)}
                className="min-h-9 shrink-0 rounded-xl bg-card px-3 text-[13px] font-bold shadow-soft active:scale-95"
              >
                He repassat avui
              </button>
            </div>
            )}

            {task.notes && (
              <div className="mt-3 first:mt-0 whitespace-pre-wrap rounded-2xl bg-card-2 p-3 text-sm text-ink-2">
                <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-ink-3">Notes</span>
                {task.notes}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
