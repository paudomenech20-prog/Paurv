import { useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Activity, CalendarDays, House, LayoutGrid, Settings } from 'lucide-react';
import { cx } from './ui';

const NAV = [
  { to: '/', label: 'Inici', icon: House, end: true },
  { to: '/assignatures', label: 'Assignatures', icon: LayoutGrid, end: false },
  { to: '/calendari', label: 'Calendari', icon: CalendarDays, end: false },
  { to: '/activitat', label: 'Activitat', icon: Activity, end: false },
  { to: '/configuracio', label: 'Configuració', icon: Settings, end: false },
];

export const Logo = ({ size = 34 }: { size?: number }) => (
  <img src="./favicon.svg" alt="" width={size} height={size} className="rounded-[10px] shadow-soft" />
);

/** Fons amb taques de color que es mouen lentament (base del Liquid Glass) */
export const Backdrop = () => (
  <div className="paurv-backdrop" aria-hidden>
    <span className="blob b1" />
    <span className="blob b2" />
    <span className="blob b3" />
    <span className="blob b4" />
  </div>
);

const activeIndex = (path: string) => {
  const i = NAV.findIndex((n) => (n.end ? path === n.to : path.startsWith(n.to)));
  return i < 0 ? 0 : i;
};

/** Menú càpsula flotant de cristall: la llum segueix el dit o el cursor */
const CapsuleNav = () => {
  const loc = useLocation();
  const idx = activeIndex(loc.pathname);
  const ref = useRef<HTMLDivElement>(null);
  const [glow, setGlow] = useState(false);
  const [pressed, setPressed] = useState<number | null>(null);
  const move = (x: number) => ref.current?.style.setProperty('--gx', `${x - ref.current.getBoundingClientRect().left}px`);
  return (
    <nav
      className="fixed inset-x-0 z-40 flex justify-center px-3 lg:hidden"
      style={{ bottom: 'calc(env(safe-area-inset-bottom) + 10px)' }}
      aria-label="Navegació principal"
    >
      <div
        ref={ref}
        className="capsule relative grid w-full max-w-[440px] grid-cols-5 overflow-hidden rounded-full p-1.5"
        onPointerEnter={(e) => {
          setGlow(true);
          move(e.clientX);
        }}
        onPointerMove={(e) => move(e.clientX)}
        onPointerDown={(e) => {
          setGlow(true);
          move(e.clientX);
        }}
        onPointerLeave={() => setGlow(false)}
        onPointerUp={(e) => e.pointerType !== 'mouse' && setTimeout(() => setGlow(false), 250)}
      >
        <span className={cx('capsule-glow pointer-events-none absolute inset-0', glow ? 'opacity-100' : 'opacity-0')} />
        <span
          className="capsule-pill pointer-events-none absolute bottom-1.5 left-1.5 top-1.5 rounded-full"
          style={{ width: 'calc((100% - 12px) / 5)', transform: `translateX(${idx * 100}%)` }}
        />
        {NAV.map(({ to, label, icon: Icon, end }, i) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onPointerDown={() => setPressed(i)}
            onPointerUp={() => setPressed(null)}
            onPointerLeave={() => setPressed(null)}
            className={({ isActive }) =>
              cx(
                'relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-semibold transition-[color,transform] duration-200',
                isActive ? 'text-ink' : 'text-ink-2',
                pressed === i && 'scale-90',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon key={isActive ? 'on' : 'off'} size={21} strokeWidth={isActive ? 2.4 : 2} className={isActive ? 'icon-bounce' : undefined} />
                <span className="max-w-full truncate px-0.5">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
};

export const Layout = ({ children }: { children: ReactNode }) => {
  const loc = useLocation();
  return (
    <div className="min-h-dvh">
      <Backdrop />

      {/* Barra lateral (tauleta horitzontal i ordinador) */}
      <aside className="glass-strong fixed bottom-4 left-4 top-4 z-30 hidden w-[216px] flex-col rounded-[30px] px-3 py-6 lg:flex">
        <div className="mb-8 flex items-center gap-3 px-2">
          <Logo />
          <div>
            <p className="font-display text-xl font-extrabold tracking-tight">PAURV</p>
            <p className="text-xs text-ink-3">Cada petit progrés compta</p>
          </div>
        </div>
        <nav className="space-y-1">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cx(
                  'flex min-h-12 items-center gap-3 rounded-2xl px-3 font-semibold transition',
                  isActive ? 'bg-ink text-bg shadow-soft' : 'text-ink-2 hover:bg-card-2',
                )
              }
            >
              <Icon size={20} />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className="lg:ml-[248px]" style={{ paddingTop: 'max(env(safe-area-inset-top), 16px)' }}>
        <div key={loc.pathname} className="anim-rise mx-auto w-full max-w-[1080px] px-4 pb-32 sm:px-6 lg:px-10 lg:pb-12">
          {children}
        </div>
      </main>

      {/* Menú càpsula (mòbil i tauleta vertical) */}
      <CapsuleNav />
    </div>
  );
};

export const PageHeader = ({ eyebrow, title, action, children }: { eyebrow?: ReactNode; title: ReactNode; action?: ReactNode; children?: ReactNode }) => (
  <header className="mb-5 pt-3 lg:pt-6">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-sm font-semibold text-ink-2">{eyebrow}</p>}
        <h1 className="font-display text-[34px] font-extrabold leading-[1.05] tracking-[-0.02em] sm:text-[40px]">{title}</h1>
      </div>
      {action}
    </div>
    {children}
  </header>
);
