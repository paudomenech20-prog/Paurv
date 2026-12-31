import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, Clock, Leaf, Sparkles } from 'lucide-react';
import { useStore } from '../store/store';
import { dailySeries, fmtGain, summarizeRange } from '../lib/progress';
import {
  addDays, addMonths, formatDayMonth, formatLongDate, formatMonthYear, formatTime, formatWeekdayShort, fromKey,
  startOfMonth, startOfWeek, studyDayOf, toKey, withHour,
} from '../lib/dates';
import { currentStudyDay } from '../lib/study';
import { NEUTRAL_COLOR } from '../lib/catalog';
import { PageHeader } from '../components/Layout';
import { Card, cx, deep, EmptyState, IconButton, Segmented, soft, SubjectIcon, glassBg, tint, CountUp } from '../components/ui';
import { BarChart, LineChart } from '../components/Charts';

type Period = 'dia' | 'setmana' | 'mes';

export const ActivityPage = () => {
  const subjects = useStore((s) => s.subjects);
  const tasks = useStore((s) => s.tasks);
  const logs = useStore((s) => s.logs);
  const h = useStore((s) => s.settings.dayEndsAt);
  const [period, setPeriod] = useState<Period>('dia');
  // anchor: data (a mitjanit) del dia d'estudi consultat; els dies acaben a l'hora «h»
  const [anchor, setAnchor] = useState(() => currentStudyDay(h));

  const data = useMemo(() => ({ subjects, tasks, logs }), [subjects, tasks, logs]);
  const subjectById = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const titleOf = useMemo(() => {
    const m = new Map(tasks.map((t) => [t.id, t.title]));
    return (id: string, fallback: string) => m.get(id) ?? fallback;
  }, [tasks]);

  const [start, end] = useMemo(() => {
    if (period === 'dia') {
      const s = withHour(anchor, h);
      return [s, addDays(s, 1)];
    }
    if (period === 'setmana') {
      const s = withHour(startOfWeek(anchor), h);
      return [s, addDays(s, 7)];
    }
    return [withHour(startOfMonth(anchor), h), withHour(addMonths(anchor, 1), h)];
  }, [period, anchor, h]);

  const now = new Date();
  const isCurrent = now >= start && now < end;
  const sum = useMemo(() => summarizeRange(data, start, end), [data, start, end]);

  const chartStart = period === 'dia' ? addDays(start, -6) : start;
  const chartDays = period === 'dia' ? 7 : Math.round((end.getTime() - start.getTime()) / 86_400_000);
  const series = useMemo(() => dailySeries(data, chartStart, chartDays), [data, chartStart.getTime(), chartDays]); // eslint-disable-line react-hooks/exhaustive-deps
  const evoStart = period === 'mes' ? start : addDays(start, period === 'dia' ? -13 : -7);
  const evoDays = period === 'mes' ? chartDays : period === 'dia' ? 14 : 14;
  const evolution = useMemo(() => dailySeries(data, evoStart, evoDays), [data, evoStart.getTime(), evoDays]); // eslint-disable-line react-hooks/exhaustive-deps

  const rangeLogs = useMemo(
    () =>
      logs
        .filter((l) => {
          const t = new Date(l.at).getTime();
          return t >= start.getTime() && t < end.getTime();
        })
        .sort((a, b) => b.at.localeCompare(a.at)),
    [logs, start, end],
  );
  const logsByDay = useMemo(() => {
    const m = new Map<string, typeof rangeLogs>();
    for (const l of rangeLogs) {
      const k = toKey(studyDayOf(new Date(l.at), h));
      m.set(k, [...(m.get(k) ?? []), l]);
    }
    return [...m.entries()];
  }, [rangeLogs, h]);

  const label =
    period === 'dia'
      ? toKey(anchor) === toKey(currentStudyDay(h))
        ? 'Avui'
        : formatLongDate(anchor)
      : period === 'setmana'
        ? `${formatDayMonth(toKey(start))} – ${formatDayMonth(toKey(addDays(end, -1)))}`
        : formatMonthYear(start);

  const move = (dir: -1 | 1) =>
    setAnchor((a) => (period === 'dia' ? addDays(a, dir) : period === 'setmana' ? addDays(a, dir * 7) : addMonths(a, dir)));

  const colorOf = (sid: string) => subjectById.get(sid)?.color ?? NEUTRAL_COLOR;

  const message =
    sum.points <= 0
      ? isCurrent
        ? period === 'dia'
          ? 'Encara no hi ha avenços avui. Un 5% ja és un bon començament.'
          : 'Qualsevol petit avenç sumarà aquí.'
        : 'Sense avenços registrats en aquest període. També es descansa!'
      : sum.completed.length > 0
        ? `Has completat ${sum.completed.length} ${sum.completed.length === 1 ? 'tasca' : 'tasques'}. Enhorabona!`
        : 'Cada petit progrés compta. Ho estàs fent molt bé.';

  return (
    <div>
      <PageHeader title="Activitat" />

      <Segmented<Period>
        value={period}
        onChange={(p) => {
          setPeriod(p);
          setAnchor(currentStudyDay(h));
        }}
        options={[
          { value: 'dia', label: 'Dia' },
          { value: 'setmana', label: 'Setmana' },
          { value: 'mes', label: 'Mes' },
        ]}
      />
      <div className="mt-3 flex items-center gap-2">
        <IconButton label="Període anterior" onClick={() => move(-1)}>
          <ChevronLeft size={22} />
        </IconButton>
        <p className="flex-1 text-center font-display text-lg font-bold" data-testid="period-label">
          {label}
        </p>
        <IconButton label="Període següent" onClick={() => move(1)} disabled={isCurrent} className="disabled:opacity-25">
          <ChevronRight size={22} />
        </IconButton>
      </div>

      <Card className="mt-4 overflow-hidden p-5" style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--sage) 40%, transparent), color-mix(in srgb, var(--blue) 26%, transparent)), var(--glass)' }}>
        <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-2">Progrés aconseguit</p>
        <p className="mt-1 font-display text-[52px] font-extrabold leading-none tracking-tight" data-testid="period-gain">
          <CountUp value={sum.globalGain} format={(n) => fmtGain(n)} />
        </p>
        <p className="mt-1 text-sm font-medium text-ink-2">al progrés global dels estudis</p>
        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-card/70 px-4 py-3 text-[15px] font-medium">
          <Sparkles size={18} className="mt-0.5 shrink-0 text-[#C99A2E]" /> {message}
        </p>
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { v: sum.points, f: (n: number) => fmtGain(n, ' pp'), l: 'punts percentuals sumats en tasques', c: 'var(--lilac)' },
          { v: sum.worked, f: undefined, l: sum.worked === 1 ? 'tasca treballada' : 'tasques treballades', c: 'var(--blue)' },
          { v: sum.completed.length, f: undefined, l: sum.completed.length === 1 ? 'tasca finalitzada' : 'tasques finalitzades', c: 'var(--sage)' },
          period === 'dia'
            ? { v: sum.bySubject.length, f: undefined, l: sum.bySubject.length === 1 ? 'assignatura' : 'assignatures', c: 'var(--rose)' }
            : { v: sum.activeDays, f: undefined, l: sum.activeDays === 1 ? 'dia amb progrés' : 'dies amb progrés', c: 'var(--rose)' },
        ].map((x) => (
          <Card key={x.l} className="p-4" style={{ background: glassBg(tint(x.c, 30), tint(x.c, 14)) }}>
            <p className="font-display text-[28px] font-extrabold leading-none"><CountUp value={x.v} format={x.f} /></p>
            <p className="mt-1.5 text-[12.5px] font-semibold leading-snug text-ink-2">{x.l}</p>
          </Card>
        ))}
      </div>
      <p className="mt-2 px-1 text-xs text-ink-3">
        Els «punts percentuals» sumen l'avenç de cada tasca; el progrés global és la mitjana de totes les tasques actives.
      </p>

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <p className="font-display text-lg font-bold">{period === 'dia' ? 'Últims 7 dies' : period === 'setmana' ? 'Aquesta setmana' : 'Dia a dia'}</p>
          <p className="mb-3 text-xs text-ink-3">Progrés global guanyat cada dia</p>
          <BarChart
            data={series.map((d) => ({
              label: period === 'mes' ? String(d.date.getDate()) : formatWeekdayShort(d.date),
              value: d.gain,
              highlight: period === 'dia' ? d.key === toKey(anchor) : d.key === toKey(currentStudyDay(h)),
              title: `${formatLongDate(d.date)}: ${fmtGain(d.gain)}`,
            }))}
          />
        </Card>
        <Card className="p-5">
          <p className="font-display text-lg font-bold">Evolució del progrés global</p>
          <p className="mb-3 text-xs text-ink-3">Percentatge completat al final de cada dia</p>
          <LineChart data={evolution.map((d) => ({ label: period === 'mes' ? String(d.date.getDate()) : formatDayMonth(d.key).split(' ')[0], value: d.global }))} />
        </Card>
      </div>

      {sum.worked === 0 ? (
        <div className="mt-6">
          <EmptyState icon={<Leaf />} title="Cap moviment en aquest període" text="Quan actualitzis el progrés d'una tasca, apareixerà aquí amb la data i l'hora." />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-x-6 lg:grid-cols-2">
          <section>
            <h2 className="mb-3 px-1 font-display text-xl font-bold">Assignatures treballades</h2>
            <Card className="divide-y divide-line px-4">
              {sum.bySubject.map((b) => {
                const s = subjectById.get(b.subjectId);
                if (!s) return null;
                return (
                  <div key={b.subjectId} className="flex items-center gap-3 py-3">
                    <SubjectIcon icon={s.icon} color={s.color} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{s.name}</p>
                      <p className="text-[13px] text-ink-2">
                        {b.worked} {b.worked === 1 ? 'tasca' : 'tasques'}
                      </p>
                    </div>
                    <p className="font-display text-lg font-extrabold" style={{ color: deep(s.color) }}>
                      {fmtGain(b.gain)}
                    </p>
                  </div>
                );
              })}
            </Card>

            <h2 className="mb-3 mt-6 px-1 font-display text-xl font-bold">Tasques treballades</h2>
            <Card className="divide-y divide-line px-4">
              {sum.deltas.map((d) => {
                const c = colorOf(d.subjectId);
                return (
                  <div key={d.taskId} className="flex items-center gap-3 py-3" data-testid="worked-task">
                    <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: c }} />
                    <div className="min-w-0 flex-1">
                      <p className={cx('truncate font-semibold', d.to >= 100 && 'line-through decoration-2')} style={d.to >= 100 ? { textDecorationColor: c } : undefined}>
                        {titleOf(d.taskId, d.title)}
                      </p>
                      <p className="flex items-center gap-1 text-[13px] text-ink-2">
                        {d.from}% <ArrowRight size={12} /> {d.to}%
                        {subjectById.get(d.subjectId) && <span className="truncate"> · {subjectById.get(d.subjectId)!.name}</span>}
                      </p>
                    </div>
                    <span
                      className="shrink-0 rounded-full px-2.5 py-1 text-sm font-extrabold"
                      style={d.delta >= 0 ? { background: soft(c, 35), color: deep(c) } : { background: 'var(--card-2)', color: 'var(--ink-2)' }}
                    >
                      {fmtGain(d.delta, ' pp')}
                    </span>
                  </div>
                );
              })}
            </Card>

            {sum.completed.length > 0 && (
              <>
                <h2 className="mb-3 mt-6 px-1 font-display text-xl font-bold">Finalitzades</h2>
                <div className="flex flex-wrap gap-2">
                  {sum.completed.map((d) => (
                    <span key={d.taskId} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold" style={{ background: soft(colorOf(d.subjectId), 35), color: deep(colorOf(d.subjectId)) }}>
                      <CheckCircle2 size={16} /> {titleOf(d.taskId, d.title)}
                    </span>
                  ))}
                </div>
              </>
            )}
          </section>

          <section>
            <h2 className="mb-3 mt-6 px-1 font-display text-xl font-bold lg:mt-0">Historial</h2>
            <div className="space-y-4">
              {logsByDay.map(([day, entries]) => (
                <div key={day}>
                  {period !== 'dia' && <p className="mb-2 px-1 text-sm font-bold text-ink-2">{formatLongDate(fromKey(day))}</p>}
                  <Card className="px-4 py-1">
                    <ol className="relative">
                      {entries.map((l) => {
                        const c = colorOf(l.subjectId);
                        const delta = l.to - l.from;
                        return (
                          <li key={l.id} className="flex items-center gap-3 py-2.5" data-testid="history-entry">
                            <span className="flex w-12 shrink-0 items-center gap-1 text-[12.5px] font-semibold tabular-nums text-ink-3">
                              <Clock size={12} /> {formatTime(l.at)}
                            </span>
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c }} />
                            <span className="min-w-0 flex-1 truncate text-[14.5px] font-medium">{titleOf(l.taskId, l.taskTitle)}</span>
                            <span className="shrink-0 text-[13px] font-semibold tabular-nums text-ink-2">
                              {l.from}→{l.to}%
                            </span>
                            <span className={cx('w-12 shrink-0 text-right text-[13px] font-extrabold tabular-nums', delta < 0 && 'text-ink-3')} style={delta > 0 ? { color: deep(c) } : undefined}>
                              {fmtGain(delta, '')}
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  </Card>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
