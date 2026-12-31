import { Link } from 'react-router-dom';
import type { Subject, Task } from '../types';
import { daysUntil } from '../lib/dates';
import { countByStatus, fmtPct, progressOf } from '../lib/progress';
import { deep, ProgressRing, soft, SubjectIcon, glassBg, tint, CountUp } from './ui';

export const SubjectCard = ({ subject, tasks }: { subject: Subject; tasks: Task[] }) => {
  const own = tasks.filter((t) => t.subjectId === subject.id);
  const p = progressOf(own);
  const c = countByStatus(own);
  const exam = subject.examDate ? daysUntil(subject.examDate) : null;
  return (
    <Link
      to={`/assignatures/${subject.id}`}
      className="glass-tint tilt group relative flex min-h-[172px] flex-col overflow-hidden rounded-[26px] p-4 hover:shadow-lift"
      style={{ background: glassBg(tint(subject.color, 46), tint(subject.color, 14), 160) }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 8}deg`);
        e.currentTarget.style.setProperty('--rx', `${-((e.clientY - r.top) / r.height - 0.5) * 8}deg`);
      }}
      onPointerDown={(e) => e.currentTarget.style.setProperty('--ts', '0.97')}
      onPointerUp={(e) => e.currentTarget.style.setProperty('--ts', '1')}
      onPointerLeave={(e) => {
        e.currentTarget.style.setProperty('--rx', '0deg');
        e.currentTarget.style.setProperty('--ry', '0deg');
        e.currentTarget.style.setProperty('--ts', '1');
      }}
      data-testid="subject-card"
    >
      <div className="relative flex items-start justify-between">
        <SubjectIcon icon={subject.icon} color={subject.color} size={42} className="bg-card/80!" />
        <ProgressRing value={p} size={48} stroke={6} color={deep(subject.color)} track={soft(subject.color, 55)}>
          <span className="text-[11px] font-extrabold" style={{ color: deep(subject.color) }}>
            <CountUp value={p} format={(n) => `${Math.round(n)}%`} />
          </span>
        </ProgressRing>
      </div>
      <p className="relative mt-auto line-clamp-2 pt-4 font-display text-[19px] font-bold leading-tight tracking-tight" style={{ color: deep(subject.color) }}>
        {subject.name}
      </p>
      <p className="relative mt-1 text-[12.5px] font-semibold text-ink-2">
        {own.length === 0 ? 'Sense tasques' : `${c.completada}/${own.length} completades · ${fmtPct(100 - p)} pendent`}
      </p>
      {subject.grade != null && (
        <span className="relative mt-2 self-start rounded-full bg-card/80 px-2 py-0.5 text-[11.5px] font-bold" style={{ color: deep(subject.color) }}>
          Nota {String(subject.grade).replace('.', ',')}
        </span>
      )}
      {subject.grade == null && exam !== null && exam >= 0 && (
        <span className="relative mt-2 self-start rounded-full bg-card/80 px-2 py-0.5 text-[11.5px] font-bold" style={{ color: deep(subject.color) }}>
          {exam === 0 ? 'Examen avui' : exam === 1 ? 'Examen demà' : `Examen en ${exam} dies`}
        </span>
      )}
    </Link>
  );
};
