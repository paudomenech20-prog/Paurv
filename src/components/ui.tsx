import {
  createContext, useCallback, useContext, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { iconFor } from '../lib/catalog';

// ───────────── Colors ─────────────
export const soft = (hex: string, pct = 22) => `color-mix(in srgb, ${hex} ${pct}%, var(--card))`;
/** Tint translúcid per a superfícies de cristall */
export const tint = (hex: string, pct = 30) => `color-mix(in srgb, ${hex} ${pct}%, transparent)`;
export const glassBg = (a: string, b: string, angle = 150) => `linear-gradient(${angle}deg, ${a}, ${b}), var(--glass)`;

export const deep = (hex: string) => `color-mix(in srgb, ${hex} 52%, var(--ink))`;

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ───────────── Botons ─────────────
type BtnVariant = 'primary' | 'soft' | 'ghost' | 'danger';
export const Button = ({
  variant = 'primary',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant }) => (
  <button
    type="button"
    {...rest}
    className={cx(
      'inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 font-semibold transition active:scale-[0.97] disabled:opacity-40 disabled:active:scale-100',
      variant === 'primary' && 'bg-ink text-bg shadow-soft',
      variant === 'soft' && 'bg-card-2 text-ink',
      variant === 'ghost' && 'text-ink-2 hover:bg-card-2',
      variant === 'danger' && 'bg-[#E58C9A] text-white',
      className,
    )}
  >
    {children}
  </button>
);

export const IconButton = ({
  label,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    {...rest}
    className={cx(
      'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-2 transition hover:bg-card-2 active:scale-90',
      className,
    )}
  >
    {children}
  </button>
);

// ───────────── Números que compten ─────────────
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Anima un número des del valor anterior (o 0 la primera vegada) fins al nou */
export const useCountUp = (target: number, duration = 850) => {
  const [v, setV] = useState(() => (reducedMotion() ? target : 0));
  const cur = useRef(v);
  useEffect(() => {
    if (reducedMotion() || !Number.isFinite(target)) {
      cur.current = target;
      setV(target);
      return;
    }
    const from = cur.current;
    if (from === target) return;
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      const val = from + (target - from) * e;
      cur.current = val;
      setV(val);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return v;
};

export const CountUp = ({ value, format = (n) => String(Math.round(n)) }: { value: number; format?: (n: number) => string }) => {
  const v = useCountUp(value);
  return <>{format(Math.abs(v - value) < 1e-6 ? value : v)}</>;
};

/** Cert després del primer fotograma: permet animar barres i anells des de 0 */
export const useMounted = () => {
  const [m, setM] = useState(false);
  useEffect(() => {
    const r = requestAnimationFrame(() => setM(true));
    return () => cancelAnimationFrame(r);
  }, []);
  return m;
};

// ───────────── Progrés ─────────────
export const ProgressRing = ({
  value,
  size = 64,
  stroke = 8,
  color = 'var(--sage)',
  track = 'var(--line)',
  children,
  gradient,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: ReactNode;
  gradient?: [string, string, string?];
}) => {
  const id = useId().replace(/:/g, '');
  const mounted = useMounted();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = mounted ? Math.max(0, Math.min(100, value)) : 0;
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="ring-anim -rotate-90" aria-hidden>
        {gradient && (
          <defs>
            <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={gradient[0]} />
              <stop offset="0.55" stopColor={gradient[1]} />
              <stop offset="1" stopColor={gradient[2] ?? gradient[1]} />
            </linearGradient>
          </defs>
        )}
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={gradient ? `url(#g${id})` : color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={v <= 0 ? c : c * (1 - v / 100)}
          opacity={v <= 0 ? 0 : 1}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
};

export const ProgressBar = ({ value, color = 'var(--sage)', height = 8, className }: {
  value: number; color?: string; height?: number; className?: string;
}) => {
  const mounted = useMounted();
  return (
    <div className={cx('w-full overflow-hidden rounded-full bg-line', className)} style={{ height }}>
      <div className="bar-anim h-full rounded-full" style={{ width: `${mounted ? Math.max(0, Math.min(100, value)) : 0}%`, background: color }} />
    </div>
  );
};

// ───────────── Icona d'assignatura ─────────────
export const SubjectIcon = ({ icon, color, size = 44, className }: { icon: string; color: string; size?: number; className?: string }) => {
  const Icon = iconFor(icon);
  return (
    <span
      className={cx('inline-flex shrink-0 items-center justify-center rounded-2xl', className)}
      style={{ width: size, height: size, background: soft(color, 38), color: deep(color) }}
    >
      <Icon size={size * 0.48} strokeWidth={2} />
    </span>
  );
};

// ───────────── Full inferior / diàleg ─────────────
let openSheets = 0;
export const Sheet = ({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) => {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    openSheets++;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    return () => {
      openSheets--;
      if (openSheets <= 0) document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div className="anim-fade absolute inset-0 bg-[#2b2530]/35 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={cx(
          'anim-sheet glass-strong relative flex max-h-[92dvh] w-full flex-col rounded-t-[28px] md:rounded-[28px]',
          wide ? 'md:max-w-2xl' : 'md:max-w-lg',
        )}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line md:hidden" />
        <div className="flex shrink-0 items-center justify-between gap-3 px-5 pb-2 pt-3 md:px-6 md:pt-5">
          <h2 className="font-display text-[22px] font-bold leading-tight tracking-tight">{title}</h2>
          <IconButton label="Tanca" onClick={onClose} className="-mr-2 bg-card-2">
            <X size={20} />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 md:px-6">{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-line px-5 pt-3 md:px-6" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
            {footer}
          </div>
        )}
        {!footer && <div className="shrink-0" style={{ height: 'env(safe-area-inset-bottom)' }} />}
      </div>
    </div>,
    document.body,
  );
};

// ───────────── Camps de formulari ─────────────
export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="block">
    <span className="mb-1.5 block text-[13px] font-semibold text-ink-2">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-ink-3">{hint}</span>}
  </label>
);

export const inputBase =
  'min-h-12 rounded-2xl border border-line bg-bg px-4 py-3 outline-none transition placeholder:text-ink-3 focus:border-[color-mix(in_srgb,var(--lilac)_70%,var(--line))] focus:bg-card';
export const inputCls = `w-full ${inputBase}`;

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  className?: string;
}) {
  return (
    <div className={cx('flex rounded-2xl bg-card-2 p-1', className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'min-h-10 flex-1 rounded-xl px-3 text-sm font-semibold transition',
            value === o.value ? 'bg-card text-ink shadow-soft' : 'text-ink-2',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const Card = ({ className, children, style, onClick }: {
  className?: string; children: ReactNode; style?: React.CSSProperties; onClick?: () => void;
}) => (
  <div className={cx('rounded-[26px] bg-card shadow-soft', className)} style={style} onClick={onClick}>
    {children}
  </div>
);

export const SectionTitle = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="mb-3 mt-11 flex items-end justify-between gap-3 px-1">
    <h2 className="font-display text-[20px] font-bold tracking-tight">{children}</h2>
    {action}
  </div>
);

// ───────────── Confirmació ─────────────
interface ConfirmOpts {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  /** Només informa: sense botó de cancel·lar */
  alert?: boolean;
}
const ConfirmCtx = createContext<(o: ConfirmOpts) => Promise<boolean>>(async () => false);
export const useConfirm = () => useContext(ConfirmCtx);

export const ConfirmProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const confirm = useCallback(
    (o: ConfirmOpts) => new Promise<boolean>((resolve) => setState({ ...o, resolve })),
    [],
  );
  const close = (v: boolean) => {
    state?.resolve(v);
    setState(null);
  };
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      {state &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-6" role="alertdialog" aria-modal="true">
            <div className="anim-fade absolute inset-0 bg-[#2b2530]/40" onClick={() => close(false)} />
            <div className="anim-sheet glass-strong relative w-full max-w-sm rounded-[28px] p-6" style={{ animationName: 'dialog-in' }}>
              <h2 className="font-display text-xl font-bold tracking-tight">{state.title}</h2>
              {state.message && <div className="mt-2 text-[15px] leading-relaxed text-ink-2">{state.message}</div>}
              <div className="mt-6 flex gap-3">
                {!state.alert && (
                  <Button variant="soft" className="flex-1" onClick={() => close(false)}>
                    Cancel·la
                  </Button>
                )}
                <Button variant={state.danger ? 'danger' : 'primary'} className="flex-1" onClick={() => close(true)} autoFocus>
                  {state.confirmLabel ?? 'D\u2019acord'}
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </ConfirmCtx.Provider>
  );
};

// ───────────── Avisos breus ─────────────
interface ToastMsg { id: number; text: string; action?: { label: string; run: () => void } }
const ToastCtx = createContext<(text: string, action?: ToastMsg['action']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef<number>(0);
  const show = useCallback((text: string, action?: ToastMsg['action']) => {
    window.clearTimeout(timer.current);
    setMsg({ id: Date.now(), text, action });
    timer.current = window.setTimeout(() => setMsg(null), action ? 5000 : 2600);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg &&
        createPortal(
          <div
            key={msg.id}
            role="status"
            className="anim-toast pointer-events-none fixed left-1/2 z-[70] flex w-[min(92vw,420px)] items-center gap-3 rounded-2xl bg-ink py-2 pl-4 pr-2 text-[15px] font-medium text-bg shadow-lift bottom-[calc(env(safe-area-inset-bottom)+148px)] lg:bottom-6"
          >
            <span className="min-w-0 flex-1 truncate py-1.5">{msg.text}</span>
            {msg.action && (
              <button
                type="button"
                className="pointer-events-auto min-h-10 shrink-0 rounded-xl px-3 font-bold text-butter active:scale-95"
                onClick={() => {
                  msg.action!.run();
                  setMsg(null);
                }}
              >
                {msg.action.label}
              </button>
            )}
          </div>,
          document.body,
        )}
    </ToastCtx.Provider>
  );
};

// ───────────── Confeti (en completar una tasca) ─────────────
export const Confetti = ({ colors }: { colors: string[] }) => {
  const pieces = Array.from({ length: 16 }, (_, i) => {
    const angle = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
    const dist = 34 + Math.random() * 30;
    return {
      dx: `${Math.cos(angle) * dist}px`,
      dy: `${Math.sin(angle) * dist - 10}px`,
      rot: `${Math.random() * 360}deg`,
      color: colors[i % colors.length],
      delay: Math.random() * 60,
    };
  });
  return (
    <span className="pointer-events-none absolute left-1/2 top-1/2 z-10" aria-hidden>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{
            background: p.color,
            ['--dx' as string]: p.dx,
            ['--dy' as string]: p.dy,
            ['--rot' as string]: p.rot,
            animationDelay: `${p.delay}ms`,
            marginLeft: -3,
            marginTop: -5,
          }}
        />
      ))}
    </span>
  );
};

export const EmptyState = ({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) => (
  <div className="flex flex-col items-center rounded-[26px] border border-dashed border-line px-6 py-10 text-center">
    <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-card-2 text-ink-2">{icon}</div>
    <p className="font-display text-lg font-bold">{title}</p>
    {text && <p className="mt-1 max-w-xs text-sm text-ink-2">{text}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

// ───────────── Interruptor ─────────────
export const Toggle = ({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="flex min-h-12 w-full items-center gap-3 rounded-2xl py-2 text-left"
  >
    <span className="min-w-0 flex-1">
      <span className="block text-[15px] font-semibold">{label}</span>
      {hint && <span className="block text-[13px] text-ink-2">{hint}</span>}
    </span>
    <span className={cx('relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors duration-300', checked ? 'bg-[#7FAE78]' : 'bg-line')}>
      <span className={cx('absolute top-[3px] h-6 w-6 rounded-full bg-white shadow transition-all duration-300 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] active:w-7', checked ? 'left-[23px]' : 'left-[3px]')} />
    </span>
  </button>
);
