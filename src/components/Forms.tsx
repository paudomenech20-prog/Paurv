import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { EventType, Priority, StudyEvent, Subject, Task, TaskKind, TaskSize } from '../types';
import { useStore, type TaskInput } from '../store/store';
import { EVENT_LABEL, PRESET_COLORS, PRIORITY_COLOR, PRIORITY_LABEL, SUBJECT_ICONS } from '../lib/catalog';
import { todayKey } from '../lib/dates';
import { Button, cx, deep, Field, IconButton, inputCls, Segmented, Sheet, soft, SubjectIcon, useConfirm, useToast } from './ui';
import { ProgressSlider } from './ProgressControls';

/** Camp de nota 0–10 (accepta coma decimal) */
const GradeField = ({ value, onChange, label }: { value: number | null; onChange: (v: number | null) => void; label: string }) => {
  const [text, setText] = useState(value === null ? '' : String(value).replace('.', ','));
  useEffect(() => setText(value === null ? '' : String(value).replace('.', ',')), [value]);
  return (
    <Field label={label} hint="De 0 a 10. Pots deixar-ho buit.">
      <input
        className={inputCls}
        inputMode="decimal"
        placeholder="Ex.: 8,5"
        value={text}
        onChange={(e) => {
          const t = e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5);
          setText(t);
          const n = Number(t.replace(',', '.'));
          onChange(t.trim() === '' || !Number.isFinite(n) ? null : Math.min(10, Math.max(0, Math.round(n * 100) / 100)));
        }}
      />
    </Field>
  );
};

const DateField = ({ value, onChange, label, hint }: { value: string | null; onChange: (v: string | null) => void; label: string; hint?: string }) => (
  <Field label={label} hint={hint}>
    <div className="flex gap-2">
      <input type="date" className={cx(inputCls, 'flex-1')} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} />
      {value && (
        <IconButton label="Treu la data" onClick={() => onChange(null)} className="h-12 w-12 bg-card-2">
          <X size={18} />
        </IconButton>
      )}
    </div>
  </Field>
);

// ───────────────────────── Assignatura ─────────────────────────
export const SubjectForm = ({ open, onClose, subject, onSaved }: {
  open: boolean;
  onClose: () => void;
  subject?: Subject | null;
  onSaved?: (id: string) => void;
}) => {
  const addSubject = useStore((s) => s.addSubject);
  const updateSubject = useStore((s) => s.updateSubject);
  const count = useStore((s) => s.subjects.length);
  const [name, setName] = useState('');
  const [color, setColor] = useState(PRESET_COLORS[0].hex);
  const [icon, setIcon] = useState('book');
  const [examDate, setExamDate] = useState<string | null>(null);
  const [grade, setGrade] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(subject?.name ?? '');
    setColor(subject?.color ?? PRESET_COLORS[count % PRESET_COLORS.length].hex);
    setIcon(subject?.icon ?? 'book');
    setExamDate(subject?.examDate ?? null);
    setGrade(subject?.grade ?? null);
  }, [open, subject, count]);

  const save = () => {
    if (!name.trim()) return;
    const input = { name: name.trim(), color, icon, examDate, grade };
    if (subject) {
      updateSubject(subject.id, input);
      onSaved?.(subject.id);
    } else onSaved?.(addSubject(input));
    onClose();
  };

  const isPreset = PRESET_COLORS.some((c) => c.hex.toLowerCase() === color.toLowerCase());

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={subject ? 'Edita l\u2019assignatura' : 'Nova assignatura'}
      footer={
        <Button className="w-full" onClick={save} disabled={!name.trim()}>
          {subject ? 'Desa els canvis' : 'Crea l\u2019assignatura'}
        </Button>
      }
    >
      <form
        className="space-y-5 pt-1"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="flex items-center gap-4 rounded-[22px] p-4" style={{ background: soft(color, 30) }}>
          <SubjectIcon icon={icon} color={color} size={56} className="bg-card!" />
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-bold" style={{ color: deep(color) }}>
              {name.trim() || 'Nom de l\u2019assignatura'}
            </p>
            <p className="text-sm text-ink-2">Previsualització</p>
          </div>
        </div>

        <Field label="Nom">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Psicologia Social" autoFocus={!subject} maxLength={60} />
        </Field>

        <div>
          <span className="mb-2 block text-[13px] font-semibold text-ink-2">Color</span>
          <div className="flex flex-wrap gap-2.5">
            {PRESET_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                aria-label={c.name}
                title={c.name}
                onClick={() => setColor(c.hex)}
                className="flex h-11 w-11 items-center justify-center rounded-full transition active:scale-90"
                style={{ background: c.hex, boxShadow: color === c.hex ? `0 0 0 3px var(--card), 0 0 0 5px ${c.hex}` : undefined }}
              >
                {color === c.hex && <Check size={18} strokeWidth={3} color="#fff" />}
              </button>
            ))}
            <label
              className="relative flex h-11 w-11 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-ink-3"
              title="Color personalitzat"
              style={!isPreset ? { background: color, borderStyle: 'solid', borderColor: color, boxShadow: `0 0 0 3px var(--card), 0 0 0 5px ${color}` } : undefined}
            >
              {isPreset ? <Plus size={18} className="text-ink-2" /> : <Check size={18} strokeWidth={3} color="#fff" />}
              <input type="color" aria-label="Color personalitzat" className="absolute inset-0 cursor-pointer opacity-0" value={color} onChange={(e) => setColor(e.target.value)} />
            </label>
          </div>
        </div>

        <div>
          <span className="mb-2 block text-[13px] font-semibold text-ink-2">Icona</span>
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
            {Object.entries(SUBJECT_ICONS).map(([key, Icon]) => (
              <button
                key={key}
                type="button"
                aria-label={`Icona ${key}`}
                aria-pressed={icon === key}
                onClick={() => setIcon(key)}
                className="flex aspect-square items-center justify-center rounded-2xl transition active:scale-90"
                style={icon === key ? { background: soft(color, 45), color: deep(color) } : { background: 'var(--card-2)', color: 'var(--ink-2)' }}
              >
                <Icon size={22} />
              </button>
            ))}
          </div>
        </div>

        <DateField label="Data d'examen (opcional)" value={examDate} onChange={setExamDate} hint="Apareixerà al calendari i al compte enrere." />
        {subject && <GradeField label="Nota final (opcional)" value={grade} onChange={setGrade} />}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
};

// ───────────────────────── Tasca ─────────────────────────
export const TaskForm = ({ open, onClose, task, defaultSubjectId }: {
  open: boolean;
  onClose: () => void;
  task?: Task | null;
  defaultSubjectId?: string;
}) => {
  const subjects = useStore((s) => s.subjects);
  const phases = useStore((s) => s.phases);
  const addTask = useStore((s) => s.addTask);
  const updateTask = useStore((s) => s.updateTask);
  const setProgress = useStore((s) => s.setProgress);
  const toast = useToast();
  const active = subjects.filter((s) => !s.archived || s.id === task?.subjectId).sort((a, b) => a.order - b.order);

  const blank = (): TaskInput => ({
    subjectId: defaultSubjectId ?? active[0]?.id ?? '',
    kind: 'tema',
    title: '',
    description: '',
    notes: '',
    progress: 0,
    priority: 'mitjana',
    size: 'mitjana',
    dueDate: null,
    phases: {},
  });
  const [f, setF] = useState<TaskInput>(blank);

  useEffect(() => {
    if (!open) return;
    setF(task ? { ...task } : blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task]);

  const upd = <K extends keyof TaskInput>(k: K, v: TaskInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const color = subjects.find((s) => s.id === f.subjectId)?.color ?? PRESET_COLORS[0].hex;

  const save = () => {
    if (!f.title.trim() || !f.subjectId) return;
    if (task) {
      const { progress, ...rest } = f;
      updateTask(task.id, rest);
      if (progress !== task.progress) setProgress(task.id, progress);
      toast('Canvis desats');
    } else {
      addTask(f);
      toast(f.kind === 'tema' ? 'Tema creat' : 'Tasca creada');
    }
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={task ? 'Edita' : f.kind === 'tema' ? 'Nou tema' : 'Nova tasca'}
      footer={
        <Button className="w-full" onClick={save} disabled={!f.title.trim() || !f.subjectId}>
          {task ? 'Desa els canvis' : 'Afegeix'}
        </Button>
      }
    >
      <form
        className="space-y-5 pt-1"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Segmented<TaskKind>
          value={f.kind}
          onChange={(v) => upd('kind', v)}
          options={[
            { value: 'tema', label: 'Tema' },
            { value: 'tasca', label: 'Tasca' },
          ]}
        />
        <Field label="Títol">
          <input
            className={inputCls}
            value={f.title}
            onChange={(e) => upd('title', e.target.value)}
            placeholder={f.kind === 'tema' ? 'Ex.: Tema 4 · La cèl·lula' : 'Ex.: Resum del capítol 2'}
            autoFocus={!task}
            maxLength={120}
          />
        </Field>

        {(active.length > 1 || !defaultSubjectId || task) && (
          <Field label="Assignatura">
            <select className={inputCls} value={f.subjectId} onChange={(e) => upd('subjectId', e.target.value)}>
              {active.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        )}

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[13px] font-semibold text-ink-2">{task ? 'Progrés' : 'Progrés inicial'}</span>
            <span className="font-display text-xl font-extrabold tabular-nums">{f.progress}%</span>
          </div>
          <ProgressSlider value={f.progress} color={color} onCommit={(v) => upd('progress', v)} label="Progrés" />
          {!task && <p className="mt-1 text-xs text-ink-3">El progrés inicial no compta com a progrés d'avui.</p>}
        </div>

        <div>
          <span className="mb-2 block text-[13px] font-semibold text-ink-2">Prioritat</span>
          <Segmented<Priority>
            value={f.priority}
            onChange={(v) => upd('priority', v)}
            options={(['baixa', 'mitjana', 'alta'] as Priority[]).map((p) => ({
              value: p,
              label: (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: PRIORITY_COLOR[p] }} />
                  {PRIORITY_LABEL[p]}
                </span>
              ),
            }))}
          />
        </div>

        <div>
          <span className="mb-2 block text-[13px] font-semibold text-ink-2">Mida</span>
          <Segmented<TaskSize>
            value={f.size}
            onChange={(v) => upd('size', v)}
            options={[
              { value: 'petita', label: 'Petita' },
              { value: 'mitjana', label: 'Mitjana' },
              { value: 'gran', label: 'Gran' },
            ]}
          />
          <p className="mt-1 text-xs text-ink-3">Un tema gran compta el triple que una tasca petita en el progrés de l'assignatura.</p>
        </div>

        <DateField label="Data límit (opcional)" value={f.dueDate} onChange={(v) => upd('dueDate', v)} />

        <Field label="Descripció (opcional)">
          <textarea className={cx(inputCls, 'min-h-20 resize-y')} value={f.description} onChange={(e) => upd('description', e.target.value)} rows={2} />
        </Field>
        <Field label="Notes (opcional)">
          <textarea className={cx(inputCls, 'min-h-24 resize-y')} value={f.notes} onChange={(e) => upd('notes', e.target.value)} rows={3} />
        </Field>

        {f.kind === 'tema' && phases.length > 0 && (
          <div>
            <span className="mb-2 block text-[13px] font-semibold text-ink-2">Fases d'estudi</span>
            <div className="flex flex-wrap gap-2">
              {phases.map((p) => {
                const on = !!f.phases[p.id];
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => upd('phases', { ...f.phases, [p.id]: !on })}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition"
                    style={on ? { background: soft(color, 32), borderColor: 'transparent', color: deep(color) } : { borderColor: 'var(--line)', color: 'var(--ink-2)' }}
                  >
                    {on && <Check size={14} strokeWidth={3} className="check-pop" />}
                    {p.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
};

// ───────────────────────── Esdeveniment ─────────────────────────
export const EventForm = ({ open, onClose, event, defaultDate, defaultType }: {
  open: boolean;
  onClose: () => void;
  event?: StudyEvent | null;
  defaultDate?: string;
  defaultType?: EventType;
}) => {
  const subjects = useStore((s) => s.subjects);
  const addEvent = useStore((s) => s.addEvent);
  const updateEvent = useStore((s) => s.updateEvent);
  const deleteEvent = useStore((s) => s.deleteEvent);
  const confirm = useConfirm();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [type, setType] = useState<EventType>('estudi');
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [date, setDate] = useState(todayKey());
  const [time, setTime] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [taskIds, setTaskIds] = useState<string[]>([]);
  const [grade, setGrade] = useState<number | null>(null);
  const allTasks = useStore((s) => s.tasks);
  const restoreEvent = useStore((s) => s.restoreEvent);

  useEffect(() => {
    if (!open) return;
    setTaskIds(event?.taskIds ?? []);
    setGrade(event?.grade ?? null);
    setTitle(event?.title ?? '');
    setType(event?.type ?? defaultType ?? 'estudi');
    setSubjectId(event?.subjectId ?? subjects.find((s) => !s.archived)?.id ?? null);
    setDate(event?.date ?? defaultDate ?? todayKey());
    setTime(event?.time ?? null);
    setNotes(event?.notes ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event, defaultDate]);

  const subjectName = subjects.find((s) => s.id === subjectId)?.name;
  const finalTitle = title.trim() || (subjectName ? `${EVENT_LABEL[type]} · ${subjectName}` : EVENT_LABEL[type]);

  const save = () => {
    if (!date) return;
    const input = {
      title: finalTitle,
      type,
      subjectId,
      date,
      time,
      notes,
      taskIds: type === 'estudi' ? taskIds.filter((id) => allTasks.some((t) => t.id === id)) : [],
      grade: type === 'examen' || type === 'entrega' ? grade : null,
    };
    if (event) updateEvent(event.id, input);
    else addEvent(input);
    toast(event ? 'Esdeveniment actualitzat' : 'Esdeveniment afegit');
    onClose();
  };

  const remove = async () => {
    if (!event) return;
    const ok = await confirm({ title: 'Vols eliminar l\u2019esdeveniment?', message: `S'eliminarà «${event.title}».`, confirmLabel: 'Elimina', danger: true });
    if (ok) {
      const snapshot = event;
      deleteEvent(event.id);
      toast('Esdeveniment eliminat', { label: 'Desfés', run: () => restoreEvent(snapshot) });
      onClose();
    }
  };

  const types: EventType[] = ['examen', 'entrega', 'limit', 'estudi'];
  const sessionTasks = allTasks
    .filter((t) => t.subjectId === subjectId)
    .sort((a, b) => Number(a.progress >= 100) - Number(b.progress >= 100) || a.order - b.order);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={event ? 'Edita l\u2019esdeveniment' : 'Nou esdeveniment'}
      footer={
        <div className="flex gap-3">
          {event && (
            <Button variant="soft" onClick={remove} aria-label="Elimina l'esdeveniment" className="px-4 text-[#C9576A]">
              <Trash2 size={18} />
            </Button>
          )}
          <Button className="flex-1" onClick={save}>
            {event ? 'Desa' : 'Afegeix al calendari'}
          </Button>
        </div>
      }
    >
      <form
        className="space-y-5 pt-1"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          {types.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              aria-pressed={type === t}
              className={cx('min-h-12 rounded-2xl px-3 text-sm font-semibold transition', type === t ? 'bg-ink text-bg' : 'bg-card-2 text-ink-2')}
            >
              {EVENT_LABEL[t]}
            </button>
          ))}
        </div>
        <Field label="Títol" hint={!title.trim() ? `Si el deixes buit: «${finalTitle}»` : undefined}>
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Parcial tema 1–4" maxLength={100} />
        </Field>
        <Field label="Assignatura">
          <select className={inputCls} value={subjectId ?? ''} onChange={(e) => setSubjectId(e.target.value || null)}>
            <option value="">Cap</option>
            {subjects
              .filter((s) => !s.archived || s.id === subjectId)
              .sort((a, b) => a.order - b.order)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data">
            <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Hora (opcional)">
            <div className="relative">
              <input type="time" className={inputCls} value={time ?? ''} onChange={(e) => setTime(e.target.value || null)} />
            </div>
          </Field>
        </div>
        {type === 'estudi' && (
          <div>
            <span className="mb-2 block text-[13px] font-semibold text-ink-2">Què estudiaràs? (opcional)</span>
            {sessionTasks.length === 0 ? (
              <p className="text-sm text-ink-3">{subjectId ? 'Aquesta assignatura encara no té temes.' : 'Tria una assignatura per veure els seus temes.'}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {sessionTasks.map((t) => {
                  const on = taskIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => setTaskIds((ids) => (on ? ids.filter((x) => x !== t.id) : [...ids, t.id]))}
                      className={cx('inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-xl border px-3 text-left text-sm font-semibold transition', on ? 'border-transparent bg-ink text-bg' : 'border-line text-ink-2')}
                    >
                      {on && <Check size={14} strokeWidth={3} className="shrink-0" />}
                      <span className="truncate">{t.title}</span>
                      <span className="shrink-0 opacity-60">{t.progress}%</span>
                    </button>
                  );
                })}
              </div>
            )}
            <p className="mt-1 text-xs text-ink-3">Apareixeran a «Avui toca» a l'Inici el dia de la sessió.</p>
          </div>
        )}
        {(type === 'examen' || type === 'entrega') && date <= todayKey() && (
          <GradeField label="Nota obtinguda (opcional)" value={grade} onChange={setGrade} />
        )}
        <Field label="Notes (opcional)">
          <textarea className={cx(inputCls, 'min-h-20 resize-y')} value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
};

// ───────────────────────── Fases d'estudi ─────────────────────────
export const PhaseManager = () => {
  const phases = useStore((s) => s.phases);
  const addPhase = useStore((s) => s.addPhase);
  const renamePhase = useStore((s) => s.renamePhase);
  const deletePhase = useStore((s) => s.deletePhase);
  const reorderPhases = useStore((s) => s.reorderPhases);
  const confirm = useConfirm();
  const toast = useToast();
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [newName, setNewName] = useState('');

  const move = (i: number, dir: -1 | 1) => {
    const ids = phases.map((p) => p.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    reorderPhases(ids);
  };

  return (
    <div>
      <ul className="divide-y divide-line">
        {phases.map((p, i) => (
          <li key={p.id} className="flex min-h-14 items-center gap-1 py-1.5" data-testid="phase-row">
            {editing === p.id ? (
              <form
                className="flex flex-1 items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (text.trim()) renamePhase(p.id, text);
                  setEditing(null);
                }}
              >
                <input className={cx(inputCls, 'min-h-11 py-2')} value={text} onChange={(e) => setText(e.target.value)} autoFocus maxLength={40} aria-label="Nom de la fase" />
                <IconButton label="Desa el nom" type="submit" className="bg-ink text-bg hover:bg-ink">
                  <Check size={18} />
                </IconButton>
              </form>
            ) : (
              <>
                <span className="flex-1 pl-1 font-medium">{p.name}</span>
                <IconButton label={`Puja ${p.name}`} onClick={() => move(i, -1)} disabled={i === 0} className="disabled:opacity-25">
                  <ArrowUp size={18} />
                </IconButton>
                <IconButton label={`Baixa ${p.name}`} onClick={() => move(i, 1)} disabled={i === phases.length - 1} className="disabled:opacity-25">
                  <ArrowDown size={18} />
                </IconButton>
                <IconButton
                  label={`Canvia el nom de ${p.name}`}
                  onClick={() => {
                    setEditing(p.id);
                    setText(p.name);
                  }}
                >
                  <Pencil size={17} />
                </IconButton>
                <IconButton
                  label={`Elimina ${p.name}`}
                  onClick={async () => {
                    const ok = await confirm({
                      title: `Vols eliminar la fase «${p.name}»?`,
                      message: 'Es traurà de totes les tasques. El percentatge de progrés no canvia.',
                      confirmLabel: 'Elimina',
                      danger: true,
                    });
                    if (ok) {
                      const values: Record<string, boolean> = {};
                      for (const t of useStore.getState().tasks) if (p.id in t.phases) values[t.id] = t.phases[p.id];
                      deletePhase(p.id);
                      toast(`Fase «${p.name}» eliminada`, { label: 'Desfés', run: () => useStore.getState().restorePhase(p, i, values) });
                    }
                  }}
                >
                  <Trash2 size={17} />
                </IconButton>
              </>
            )}
          </li>
        ))}
      </ul>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!newName.trim()) return;
          addPhase(newName);
          setNewName('');
        }}
      >
        <input className={inputCls} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nova fase (ex.: Flashcards)" maxLength={40} aria-label="Nova fase" />
        <Button type="submit" variant="soft" disabled={!newName.trim()} className="px-4" aria-label="Afegeix la fase">
          <Plus size={20} />
        </Button>
      </form>
    </div>
  );
};
