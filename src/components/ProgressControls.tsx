import { useEffect, useRef, useState } from 'react';
import { cx } from './ui';

/**
 * Barra de progrés interactiva.
 * - Al mòbil només canvia si s'arrossega el cercle: un toc a la barra (per exemple,
 *   mentre es fa scroll) no modifica res.
 * - Amb el ratolí es pot clicar a qualsevol punt.
 * Només desa (onCommit) en deixar anar, de manera que l'historial no s'omple de soroll.
 * touch-action: pan-y → a l'iPhone es pot continuar fent desplaçament vertical per sobre.
 */
export const ProgressSlider = ({
  value,
  color,
  onCommit,
  label,
}: {
  value: number;
  color: string;
  onCommit: (v: number) => void;
  label: string;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const g = useRef<{ x: number; y: number; id: number; active: boolean; type: string } | null>(null);

  const valueAt = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    return Math.round(Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * 100);
  };

  const shown = drag ?? value;
  // el cercle «brilla» cada vegada que el valor canvia
  const [glow, setGlow] = useState(0);
  const prevVal = useRef(value);
  useEffect(() => {
    if (prevVal.current !== value) setGlow((g) => g + 1);
    prevVal.current = value;
  }, [value]);

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={shown}
      aria-valuetext={`${shown}%`}
      className="group relative flex h-9 cursor-pointer select-none items-center outline-none"
      style={{ touchAction: 'pan-y' }}
      onPointerDown={(e) => {
        if (e.pointerType !== 'mouse') {
          // Només si el dit comença sobre el cercle (amb marge generós)
          const r = ref.current!.getBoundingClientRect();
          const thumbX = r.left + Math.min(r.width - 10, Math.max(10, (value / 100) * r.width));
          if (Math.abs(e.clientX - thumbX) > 28) {
            g.current = null;
            return;
          }
        }
        g.current = { x: e.clientX, y: e.clientY, id: e.pointerId, active: e.pointerType === 'mouse', type: e.pointerType };
        if (e.pointerType === 'mouse') {
          ref.current?.setPointerCapture(e.pointerId);
          setDrag(valueAt(e.clientX));
        }
      }}
      onPointerMove={(e) => {
        const s = g.current;
        if (!s || s.id !== e.pointerId) return;
        if (!s.active) {
          const dx = Math.abs(e.clientX - s.x);
          const dy = Math.abs(e.clientY - s.y);
          if (dx > 3 && dx >= dy) {
            s.active = true;
            ref.current?.setPointerCapture(e.pointerId);
          } else if (dy > 8) {
            g.current = null;
            return;
          } else return;
        }
        setDrag(valueAt(e.clientX));
      }}
      onPointerUp={(e) => {
        const s = g.current;
        g.current = null;
        if (!s || !s.active) return; // un toc sense arrossegar no canvia res
        const v = valueAt(e.clientX);
        setDrag(null);
        if (v !== value) onCommit(v);
      }}
      onPointerCancel={() => {
        g.current = null;
        setDrag(null);
      }}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 10 : 1;
        let v: number | null = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') v = value + step;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') v = value - step;
        if (e.key === 'Home') v = 0;
        if (e.key === 'End') v = 100;
        if (v !== null) {
          e.preventDefault();
          onCommit(Math.min(100, Math.max(0, v)));
        }
      }}
    >
      <div className="relative h-3 w-full overflow-hidden rounded-full bg-line">
        <div
          className={cx('h-full rounded-full', drag === null && 'bar-anim')}
          style={{ width: `${shown}%`, background: `linear-gradient(90deg, color-mix(in srgb, ${color} 70%, white), ${color})` }}
        />
      </div>
      <div
        className={cx(
          'pointer-events-none absolute top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] bg-card shadow-soft transition-transform',
          drag !== null ? 'scale-125' : 'group-focus-visible:scale-110',
          drag === null && 'bar-anim',
          glow > 0 && drag === null && (glow % 2 ? 'thumb-glow' : 'thumb-glow-b'),
        )}
        style={{ ['--tc' as string]: color, left: `clamp(12px, ${shown}%, calc(100% - 12px))`, borderColor: color, transitionProperty: drag === null ? 'left, transform' : 'transform' }}
      />
      {drag !== null && (
        <div
          className="pointer-events-none absolute -top-8 -translate-x-1/2 rounded-lg bg-ink px-2 py-0.5 text-xs font-bold text-bg"
          style={{ left: `clamp(16px, ${shown}%, calc(100% - 16px))` }}
        >
          {shown}%
        </div>
      )}
    </div>
  );
};

/** Botons ràpids −5 / +5 / +10 / +25 amb un petit indicador flotant */
export const QuickButtons = ({
  value,
  color,
  onChange,
  compact,
}: {
  value: number;
  color: string;
  onChange: (v: number) => void;
  compact?: boolean;
}) => {
  const [floaters, setFloaters] = useState<{ id: number; text: string; i: number }[]>([]);
  const [ripples, setRipples] = useState<{ id: number; i: number }[]>([]);
  const steps = [-5, 5, 10, 25];
  const press = (step: number, i: number) => {
    const next = Math.min(100, Math.max(0, value + step));
    if (next === value) return;
    onChange(next);
    const id = Date.now() + Math.random();
    setFloaters((f) => [...f, { id, text: `${step > 0 ? '+' : '−'}${Math.abs(next - value)}%`, i }]);
    window.setTimeout(() => setFloaters((f) => f.filter((x) => x.id !== id)), 900);
    setRipples((r) => [...r, { id, i }]);
    window.setTimeout(() => setRipples((r) => r.filter((x) => x.id !== id)), 600);
  };
  return (
    <div className="flex gap-1.5">
      {steps.map((s, i) => {
        const disabled = s < 0 ? value <= 0 : value >= 100;
        return (
          <button
            key={s}
            type="button"
            disabled={disabled}
            onClick={() => press(s, i)}
            aria-label={s < 0 ? `Redueix un ${-s}%` : `Augmenta un ${s}%`}
            className={cx(
              'relative rounded-xl font-bold tabular-nums transition active:scale-90 disabled:opacity-30',
              compact ? 'h-9 min-w-[44px] px-2 text-[13px]' : 'h-10 min-w-[50px] px-2.5 text-sm',
            )}
            style={
              s < 0
                ? { background: 'var(--card-2)', color: 'var(--ink-2)' }
                : { background: `color-mix(in srgb, ${color} 26%, var(--card))`, color: `color-mix(in srgb, ${color} 45%, var(--ink))` }
            }
          >
            <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl">
              {ripples
                .filter((r) => r.i === i)
                .map((r) => (
                  <span key={r.id} className="ripple left-1/2 top-1/2" style={{ opacity: 0.35 }} />
                ))}
            </span>
            <span className="relative">{s < 0 ? `−${-s}` : `+${s}`}</span>
            {floaters
              .filter((f) => f.i === i)
              .map((f) => (
                <span key={f.id} className="anim-float pointer-events-none absolute left-1/2 top-0 text-xs font-extrabold" style={{ color: `color-mix(in srgb, ${color} 55%, var(--ink))` }}>
                  {f.text}
                </span>
              ))}
          </button>
        );
      })}
    </div>
  );
};

/** Percentatge gran; en tocar-lo es pot escriure el valor exacte */
export const PercentInput = ({
  value,
  onChange,
  className,
  color,
}: {
  value: number;
  onChange: (v: number) => void;
  className?: string;
  color?: string;
}) => {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(String(value));
  const [bump, setBump] = useState(0);
  const prev = useRef(value);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (prev.current !== value) setBump((b) => b + 1);
    prev.current = value;
  }, [value]);

  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  const commit = () => {
    setEditing(false);
    const n = Number(text.replace(',', '.'));
    if (text.trim() !== '' && Number.isFinite(n)) {
      const v = Math.min(100, Math.max(0, Math.round(n)));
      if (v !== value) onChange(v);
    }
  };

  if (editing)
    return (
      <span className={cx('inline-flex items-center', className)}>
        <input
          ref={input}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          aria-label="Percentatge de progrés"
          value={text}
          maxLength={3}
          onChange={(e) => setText(e.target.value.replace(/[^0-9]/g, ''))}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') setEditing(false);
          }}
          className="w-[3.2ch] rounded-lg bg-card-2 px-1 text-right font-display font-extrabold tabular-nums outline-none ring-2 ring-lilac"
          style={{ fontSize: 'max(16px, 1em)' }}
        />
        <span className="font-display font-extrabold">%</span>
      </span>
    );
  return (
    <button
      type="button"
      onClick={() => {
        setText(String(value));
        setEditing(true);
      }}
      aria-label={`Progrés ${value}%. Toca per escriure el percentatge`}
      className={cx('rounded-lg font-display font-extrabold tabular-nums tracking-tight transition hover:bg-card-2', className)}
      style={color ? { color } : undefined}
    >
      <span key={bump} className={cx('inline-block', bump > 0 && 'anim-pop')}>
        {value}%
      </span>
    </button>
  );
};
