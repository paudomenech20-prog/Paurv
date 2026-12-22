import { useNavigate } from 'react-router-dom';
import { BookMarked, CalendarClock, Clock, GraduationCap, Package } from 'lucide-react';
import type { Subject } from '../types';
import type { AgendaItem } from '../lib/agenda';
import { EVENT_LABEL, NEUTRAL_COLOR } from '../lib/catalog';
import { daysUntil, formatDayMonth, fromKey, formatWeekdayShort } from '../lib/dates';
import { cx, deep, soft } from './ui';

const ICON = { examen: GraduationCap, entrega: Package, limit: CalendarClock, estudi: BookMarked };

export const AgendaRow = ({
  item,
  subject,
  countdown,
  onOpenEvent,
}: {
  item: AgendaItem;
  subject?: Subject;
  countdown?: boolean;
  onOpenEvent?: (id: string) => void;
}) => {
  const nav = useNavigate();
  const color = subject?.color ?? NEUTRAL_COLOR;
  const Icon = ICON[item.type];
  const n = daysUntil(item.date);
  const open = () => {
    if (item.source === 'event') onOpenEvent ? onOpenEvent(item.refId) : nav(`/calendari?dia=${item.date}`);
    else if (item.source === 'exam') nav(`/assignatures/${item.refId}`);
    else nav(`/assignatures/${item.subjectId}?tasca=${item.refId}`);
  };
  return (
    <button type="button" onClick={open} className="flex w-full items-center gap-3 rounded-2xl px-2 py-3 text-left transition hover:bg-card-2" data-testid="agenda-row">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: soft(color, 40), color: deep(color) }}>
        <Icon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cx('block truncate font-semibold', item.done && 'text-ink-3 line-through')}>{item.title}</span>
        <span className="flex items-center gap-1.5 truncate text-[13px] text-ink-2">
          {EVENT_LABEL[item.type]}
          {subject && item.source !== 'exam' && <> · {subject.name}</>}
          {item.taskIds && item.taskIds.length > 0 && (
            <> · {item.taskIds.length} {item.taskIds.length === 1 ? 'tema' : 'temes'}</>
          )}
          {item.grade != null && <b className="font-bold text-ink"> · Nota {String(item.grade).replace('.', ',')}</b>}
          {item.time && (
            <>
              {' '}
              · <Clock size={12} className="inline" /> {item.time}
            </>
          )}
        </span>
      </span>
      {countdown ? (
        <span className="shrink-0 text-right">
          <span className="block font-display text-xl font-extrabold leading-none" style={{ color: n <= 3 ? deep('#E7A9B4') : undefined }}>
            {n === 0 ? 'Avui' : n === 1 ? 'Demà' : n}
          </span>
          <span className="text-[11.5px] font-semibold text-ink-3">{n > 1 ? 'dies' : `${formatWeekdayShort(fromKey(item.date))} ${formatDayMonth(item.date)}`}</span>
        </span>
      ) : null}
    </button>
  );
};
