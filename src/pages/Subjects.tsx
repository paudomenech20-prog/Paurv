import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Archive, ArchiveRestore, ChevronDown, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store/store';
import { countByStatus, fmtPct, progressOf } from '../lib/progress';
import { Button, cx, deep, EmptyState, IconButton, ProgressBar, SubjectIcon, useConfirm, useToast, CountUp } from '../components/ui';
import { PageHeader } from '../components/Layout';
import { SubjectForm } from '../components/Forms';
import { SortableList } from '../components/Sortable';
import { DragHandle } from '../components/TaskCard';
import { Menu } from '../components/Menu';
import type { Subject } from '../types';

export const Subjects = () => {
  const subjects = useStore((s) => s.subjects);
  const tasks = useStore((s) => s.tasks);
  const reorderSubjects = useStore((s) => s.reorderSubjects);
  const setArchived = useStore((s) => s.setArchived);
  const deleteSubject = useStore((s) => s.deleteSubject);
  const confirm = useConfirm();
  const toast = useToast();
  const nav = useNavigate();
  const [form, setForm] = useState<{ open: boolean; subject: Subject | null }>({ open: false, subject: null });
  const [showArchived, setShowArchived] = useState(false);

  const active = useMemo(() => subjects.filter((s) => !s.archived).sort((a, b) => a.order - b.order), [subjects]);
  const archived = useMemo(() => subjects.filter((s) => s.archived).sort((a, b) => a.order - b.order), [subjects]);

  const remove = async (s: Subject) => {
    const n = tasks.filter((t) => t.subjectId === s.id).length;
    const ok = await confirm({
      title: `Vols eliminar «${s.name}»?`,
      message: n > 0 ? `També s'eliminaran les seves ${n} tasques. Aquesta acció no es pot desfer. Si només vols amagar-la, arxiva-la.` : 'Aquesta acció no es pot desfer.',
      confirmLabel: 'Elimina',
      danger: true,
    });
    if (ok) {
      const st = useStore.getState();
      const snap = { subject: s, tasks: st.tasks.filter((t) => t.subjectId === s.id), events: st.events.filter((e) => e.subjectId === s.id).map((e) => e.id) };
      deleteSubject(s.id);
      toast('Assignatura eliminada', { label: 'Desfés', run: () => useStore.getState().restoreSubject(snap.subject, snap.tasks, snap.events) });
    }
  };

  const archive = (s: Subject, value: boolean) => {
    setArchived(s.id, value);
    toast(value ? 'Assignatura arxivada' : 'Assignatura recuperada', { label: 'Desfés', run: () => setArchived(s.id, !value) });
  };

  const row = (s: Subject, handle?: React.HTMLAttributes<HTMLButtonElement>) => {
    const own = tasks.filter((t) => t.subjectId === s.id);
    const p = progressOf(own);
    const c = countByStatus(own);
    return (
      <div className="flex items-center gap-2 rounded-[24px] bg-card p-3 pr-2 shadow-soft" data-testid="subject-row">
        {handle && <DragHandle {...handle} />}
        <Link to={`/assignatures/${s.id}`} className="flex min-w-0 flex-1 items-center gap-3">
          <SubjectIcon icon={s.icon} color={s.color} size={48} />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <p className="truncate font-display text-lg font-bold tracking-tight">{s.name}</p>
              <p className="shrink-0 font-display text-lg font-extrabold" style={{ color: deep(s.color) }}>
                <CountUp value={p} format={(n) => fmtPct(n)} />
              </p>
            </div>
            <ProgressBar value={p} color={s.color} className="mt-1.5" />
            <p className="mt-1.5 text-[12.5px] font-medium text-ink-2">
              {own.length === 0
                ? 'Sense tasques'
                : `${c.completada} completades · ${c.proces} en procés · ${c.pendent} pendents`}
            </p>
          </div>
        </Link>
        <Menu
          items={[
            { label: 'Edita', icon: <Pencil size={18} />, onClick: () => setForm({ open: true, subject: s }) },
            s.archived
              ? { label: 'Recupera', icon: <ArchiveRestore size={18} />, onClick: () => archive(s, false) }
              : { label: 'Arxiva', icon: <Archive size={18} />, onClick: () => archive(s, true) },
            { label: 'Elimina', icon: <Trash2 size={18} />, onClick: () => remove(s), danger: true },
          ]}
        />
      </div>
    );
  };

  return (
    <div>
      <PageHeader
        eyebrow={`${active.length} ${active.length === 1 ? 'assignatura activa' : 'assignatures actives'}`}
        title="Assignatures"
        action={
          <Button className="h-12 px-4" onClick={() => setForm({ open: true, subject: null })}>
            <Plus size={20} /> <span className="hidden sm:inline">Nova</span>
            <span className="sr-only sm:hidden">Nova assignatura</span>
          </Button>
        }
      />

      {active.length === 0 ? (
        <EmptyState
          icon={<Plus />}
          title="Cap assignatura activa"
          text="Crea una assignatura per començar a afegir temes i tasques."
          action={<Button onClick={() => setForm({ open: true, subject: null })}>Crea una assignatura</Button>}
        />
      ) : (
        <>
          <SortableList className="space-y-3" items={active} onReorder={reorderSubjects} render={(s, h) => row(s, h)} />
          {active.length > 1 && <p className="mt-3 px-1 text-xs text-ink-3">Arrossega la nansa ⋮⋮ per canviar l'ordre.</p>}
        </>
      )}

      {archived.length > 0 && (
        <section className="mt-8">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="flex min-h-11 items-center gap-2 rounded-xl px-1 font-display text-lg font-bold text-ink-2"
            aria-expanded={showArchived}
          >
            {showArchived ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
            Arxivades ({archived.length})
          </button>
          {showArchived && (
            <div className="mt-2 space-y-3 opacity-80">
              {archived.map((s) => (
                <div key={s.id} className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    {row(s)}
                  </div>
                  <IconButton label={`Recupera ${s.name}`} onClick={() => archive(s, false)} className={cx('bg-card shadow-soft')}>
                    <ArchiveRestore size={19} />
                  </IconButton>
                </div>
              ))}
              <p className="px-1 text-xs text-ink-3">Les assignatures arxivades no compten en el progrés global.</p>
            </div>
          )}
        </section>
      )}

      <SubjectForm
        open={form.open}
        subject={form.subject}
        onClose={() => setForm({ open: false, subject: null })}
        onSaved={(id) => {
          if (!form.subject) nav(`/assignatures/${id}`);
        }}
      />
    </div>
  );
};
