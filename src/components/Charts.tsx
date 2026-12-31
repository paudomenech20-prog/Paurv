import { useId } from 'react';

interface Point { label: string; value: number; highlight?: boolean; title?: string }

/** Gràfic de barres simple (SVG responsive) */
export const BarChart = ({ data, color = 'var(--sage)', unit = '%', height = 150 }: { data: Point[]; color?: string; unit?: string; height?: number }) => {
  const W = 320;
  const H = height;
  const pad = { t: 18, b: 22, l: 4, r: 4 };
  const max = Math.max(1, ...data.map((d) => d.value));
  const slot = (W - pad.l - pad.r) / data.length;
  const bw = Math.min(28, slot * 0.62);
  const showEvery = data.length > 14 ? Math.ceil(data.length / 8) : 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Gràfic de progrés per dia">
      <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="var(--line)" strokeWidth="1" />
      {data.map((d, i) => {
        const v = Math.max(0, d.value);
        const h = (v / max) * (H - pad.t - pad.b);
        const x = pad.l + slot * i + (slot - bw) / 2;
        const y = H - pad.b - h;
        return (
          <g key={i}>
            <title>{d.title ?? `${d.label}: ${v.toFixed(1)}${unit}`}</title>
            <rect x={x} y={H - pad.b - (H - pad.t - pad.b)} width={bw} height={H - pad.t - pad.b} rx={Math.min(8, bw / 2)} fill="var(--card-2)" />
            {h > 0 && <rect className="bar-grow" style={{ animationDelay: `${i * 35}ms` }} x={x} y={y} width={bw} height={Math.max(h, 3)} rx={Math.min(8, bw / 2)} fill={color} opacity={d.highlight ? 1 : 0.75} />}
            {d.highlight && v > 0 && (
              <text className="area-fade" x={x + bw / 2} y={y - 5} textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--ink)">
                +{v < 10 ? v.toFixed(1).replace('.', ',') : Math.round(v)}
              </text>
            )}
            {(i % showEvery === 0 || d.highlight) && (
              <text x={x + bw / 2} y={H - 6} textAnchor="middle" fontSize="10" fontWeight={d.highlight ? 800 : 600} fill={d.highlight ? 'var(--ink)' : 'var(--ink-3)'}>
                {d.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

/** Gràfic de línia amb àrea (evolució del progrés global, 0–100%) */
export const LineChart = ({ data, color = '#A78BD8', height = 150 }: { data: Point[]; color?: string; height?: number }) => {
  const id = useId().replace(/:/g, '');
  const W = 320;
  const H = height;
  const pad = { t: 16, b: 22, l: 28, r: 8 };
  const pts = data.map((d, i) => ({ ...d, i })).filter((d) => Number.isFinite(d.value));
  if (pts.length === 0) return null;
  const vals = pts.map((p) => p.value);
  const lo = Math.max(0, Math.floor((Math.min(...vals) - 5) / 10) * 10);
  const hi = Math.min(100, Math.ceil((Math.max(...vals) + 5) / 10) * 10) || 10;
  const range = Math.max(10, hi - lo);
  const x = (i: number) => pad.l + (data.length <= 1 ? 0 : (i / (data.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => H - pad.b - ((v - lo) / range) * (H - pad.t - pad.b);
  const line = pts.map((p, k) => `${k ? 'L' : 'M'}${x(p.i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const area = `${line} L${x(pts[pts.length - 1].i)},${H - pad.b} L${x(pts[0].i)},${H - pad.b} Z`;
  const last = pts[pts.length - 1];
  const showEvery = data.length > 14 ? Math.ceil(data.length / 7) : data.length > 7 ? 2 : 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Evolució del progrés global">
      <defs>
        <linearGradient id={`a${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[lo, lo + range / 2, lo + range].map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeDasharray="3 4" />
          <text x={pad.l - 6} y={y(v) + 3} textAnchor="end" fontSize="9.5" fontWeight="600" fill="var(--ink-3)">
            {Math.round(v)}%
          </text>
        </g>
      ))}
      <path className="area-fade" d={area} fill={`url(#a${id})`} />
      <path className="line-draw" pathLength={1} style={{ ['--len' as string]: 1 }} d={line} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle className="area-fade" cx={x(last.i)} cy={y(last.value)} r="5" fill="var(--card)" stroke={color} strokeWidth="3" />
      {data.map((d, i) =>
        i % showEvery === 0 || i === data.length - 1 ? (
          <text key={i} x={x(i)} y={H - 6} textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--ink-3)">
            {d.label}
          </text>
        ) : null,
      )}
    </svg>
  );
};
