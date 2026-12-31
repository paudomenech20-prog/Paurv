import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, GraduationCap, Plus } from 'lucide-react';
import { useStore } from '../store/store';
import { buildAgenda, itemsByDate, upcoming } from '../lib/agenda';
import {
  addDays, addMonths, daysUntil, formatDayMonth, formatLongDate, formatMonthYear, formatWeekday, fromKey,
  startOfMonth, startOfWeek, toKey, todayKey, WEEKDAY_INITIALS,
} from '../lib/dates';
import { NEUTRAL_COLOR } from '../lib/catalog';
import { PageHeader } from '../components/Layout';
import { Button, Card, cx, deep, IconButton, Segmented, glassBg, tint } from '../components/ui';
import { AgendaRow } from '../components/AgendaRow';
import { EventForm } from '../components/Forms';
import type { StudyEvent } from '../types';

export const Calendar = () => {
  const subjects = useStore((s) => s.subjects);
  const tasks = useStore((s) => s.tasks);
  const events = useStore((s) => s.events);
  const [params] = useSearchParams();
  const initial = params.get('dia') ?? todayKey();
  const [view, setView] = useState<'mes' | 'setmana'>('mes');
  const [cursor, setCursor] = useState(() => fromKey(initial));
  const [selected, setSelected] = useState(initial);
  const [form, setForm] = useState<{ open: boolean; event: StudyEvent | null; date?: string }>({ open: false, event: null });

  const agenda = useMemo(() => buildAgenda({ subjects, tasks, events }), [subjects, tasks, events]);
  const byDate = useMemo(() => itemsByDate(agenda), [agenda]);
  const subjectById = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const exams = useMemo(() => upcoming(agenda, ['examen']).slice(0, 6), [agenda]);
  const colorOf = (sid: string | null) => (sid && subjectById.get(sid)?.color) || NEUTRAL_COLOR;
  const openEvent = (id: string) => setForm({ open: true, event: events.find((e) => e.id === id) ?? null });
  const today = todayKey();

  const monthStart = startOfMonth(cursor);
  const gridStart = startOfWeek(monthStart);
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const weekStart = startOfWeek(cursor);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const move = (dir: -1 | 1) => setCursor((c) => (view === 'mes' ? addMonths(c, dir) : addDays(c, dir * 7)));
  const selectedItems = byDate.get(selected) ?? [];

  const title =
    view === 'mes'
      ? formatMonthYear(cursor)
      : `${formatDayMonth(toKey(weekDays[0]))} – ${formatDayMonth(toKey(weekDays[6]))}`;

  return (
    <div>
      <PageHeader
        title="Calendari"
        action={
          <Button className="h-12 px-4" onClick={() => setForm({ open: true, event: null, date: selected })}>
            <Plus size={20} /> <span className="hidden sm:inline">Esdeveniment</span>
            <span className="sr-only sm:hidden">Nou esdeveniment</span>
          </Button>
        }
      />

      {exams.length > 0 && (
        <div className="no-scrollbar -mx-4 mb-5 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {exams.map((e) => {
            const n = daysUntil(e.date);
            const c = colorOf(e.subjectId);
            return (
              <div key={e.id} className="glass-tint w-[46%] min-w-[150px] max-w-[220px] shrink-0 snap-start rounded-[24px] p-4" style={{ background: glassBg(tint(c, 48), tint(c, 22)) }} data-testid="exam-countdown">
                <GraduationCap size={18} style={{ color: deep(c) }} />
                <p className="mt-2 font-display text-[40px] font-extrabold leading-none" style={{ color: deep(c) }}>
                  {n === 0 ? 'Avui' : n}
                </p>
                <p className="text-[13px] font-bold" style={{ color: deep(c) }}>
                  {n === 0 ? 'és el dia!' : n === 1 ? 'dia' : 'dies'}
                </p>
                <p className="mt-2 line-clamp-2 text-[13px] font-semibold leading-snug">{e.subjectId ? subjectById.get(e.subjectId)?.name : e.title}</p>
                <p className="text-xs text-ink-2">{formatDayMonth(e.date)}</p>
              </div>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.25fr_1fr]">
        <Card className="p-3 sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <IconButton label="Anterior" onClick={() => move(-1)}>
              <ChevronLeft size={22} />
            </IconButton>
            <p className="flex-1 text-center font-display text-lg font-bold">{title}</p>
            <IconButton label="Següent" onClick={() => move(1)}>
              <ChevronRight size={22} />
            </IconButton>
          </div>
          <div className="mb-3 flex items-center gap-2">
            <Segmented
              className="flex-1"
              value={view}
              onChange={(v) => {
                setView(v);
                setCursor(fromKey(selected));
              }}
              options={[
                { value: 'mes', label: 'Mes' },
                { value: 'setmana', label: 'Setmana' },
              ]}
            />
            <Button
              variant="soft"
              className="min-h-12 px-4 text-sm"
              onClick={() => {
                setCursor(new Date());
                setSelected(today);
              }}
            >
              Avui
            </Button>
          </div>

          {view === 'mes' ? (
            <>
              <div className="grid grid-cols-7 text-center text-xs font-bold uppercase tracking-wide text-ink-3">
                {WEEKDAY_INITIALS.map((d) => (
                  <div key={d} className="py-1.5">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1" role="grid">
                {days.map((d) => {
                  const key = toKey(d);
                  const inMonth = d.getMonth() === cursor.getMonth();
                  const items = byDate.get(key) ?? [];
                  const isSel = key === selected;
                  const isToday = key === today;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelected(key)}
                      aria-label={`${formatLongDate(d)}${items.length ? `, ${items.length} esdeveniments` : ''}`}
                      aria-pressed={isSel}
                      className={cx(
                        'flex aspect-square min-h-11 flex-col items-center justify-start rounded-2xl pt-1.5 transition sm:aspect-[1/0.9]',
                        isSel ? 'bg-ink text-bg' : 'hover:bg-card-2',
                        !inMonth && !isSel && 'opacity-35',
                      )}
                    >
                      <span
                        className={cx(
                          'flex h-7 w-7 items-center justify-center rounded-full text-[15px] font-semibold tabular-nums',
                          isToday && !isSel && 'bg-[color-mix(in_srgb,var(--lilac)_45%,var(--card))] font-extrabold',
                        )}
                      >
                        {d.getDate()}
                      </span>
                      <span className="mt-0.5 flex h-2 items-center gap-[3px]">
                        {items.slice(0, 3).map((i) => (
                          <span key={i.id} className="h-[6px] w-[6px] rounded-full" style={{ background: isSel ? 'var(--bg)' : deep(colorOf(i.subjectId)) }} />
                        ))}
                        {items.length > 3 && <span className="text-[9px] font-bold leading-none">+</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-2">
              {weekDays.map((d) => {
                const key = toKey(d);
                const items = byDate.get(key) ?? [];
                return (
                  <div key={key} className={cx('rounded-2xl p-2', key === today && 'bg-[color-mix(in_srgb,var(--lilac)_18%,var(--card))]')}>
                    <div className="flex items-center justify-between px-1">
                      <button type="button" className="min-h-9 text-left text-sm font-bold" onClick={() => setSelected(key)}>
                        {formatWeekday(d)} <span className="font-semibold text-ink-3">{formatDayMonth(key)}</span>
                      </button>
                      <IconButton label={`Afegeix esdeveniment el ${formatLongDate(d)}`} className="h-9 w-9" onClick={() => setForm({ open: true, event: null, date: key })}>
                        <Plus size={18} />
                      </IconButton>
                    </div>
                    {items.length === 0 ? (
                      <p className="px-1 pb-1 text-[13px] text-ink-3">—</p>
                    ) : (
                      items.map((i) => (
                        <div key={i.id} className="border-l-4 pl-1" style={{ borderColor: colorOf(i.subjectId) }}>
                          <AgendaRow item={i} subject={i.subjectId ? subjectById.get(i.subjectId) : undefined} onOpenEvent={openEvent} />
                        </div>
                      ))
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {view === 'mes' && (
          <section>
            <div className="mb-2 flex items-center justify-between px-1">
              <h2 className="font-display text-xl font-bold">{formatLongDate(fromKey(selected))}</h2>
              <IconButton label="Afegeix esdeveniment en aquest dia" className="bg-card shadow-soft" onClick={() => setForm({ open: true, event: null, date: selected })}>
                <Plus size={20} />
              </IconButton>
            </div>
            {selectedItems.length === 0 ? (
              <div className="rounded-[24px] border border-dashed border-line px-5 py-8 text-center">
                <p className="font-semibold text-ink-2">Cap esdeveniment aquest dia</p>
                <button type="button" className="mt-2 min-h-10 rounded-xl px-3 text-sm font-bold text-ink underline decoration-lilac decoration-2 underline-offset-4" onClick={() => setForm({ open: true, event: null, date: selected })}>
                  Planifica una sessió d'estudi
                </button>
              </div>
            ) : (
              <Card className="divide-y divide-line px-2">
                {selectedItems.map((i) => (
                  <AgendaRow key={i.id} item={i} subject={i.subjectId ? subjectById.get(i.subjectId) : undefined} onOpenEvent={openEvent} />
                ))}
              </Card>
            )}
            <p className="mt-3 px-1 text-xs text-ink-3">Els exàmens de les assignatures i les dates límit de les tasques hi apareixen automàticament.</p>
          </section>
        )}
      </div>

      <EventForm open={form.open} event={form.event} defaultDate={form.date} onClose={() => setForm({ open: false, event: null })} />
    </div>
  );
};
