import type { ReactNode } from 'react';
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

export const Layout = ({ children }: { children: ReactNode }) => {
  const loc = useLocation();
  return (
    <div className="min-h-dvh">
      <div className="paurv-backdrop" />

      {/* Barra lateral (tauleta horitzontal i ordinador) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] flex-col border-r border-line bg-card/70 px-4 py-6 backdrop-blur-xl lg:flex">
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

      <main className="lg:ml-[232px]" style={{ paddingTop: 'max(env(safe-area-inset-top), 16px)' }}>
        <div key={loc.pathname} className="anim-rise mx-auto w-full max-w-[1080px] px-4 pb-32 sm:px-6 lg:px-10 lg:pb-12">
          {children}
        </div>
      </main>

      {/* Barra de navegació inferior (mòbil i tauleta vertical) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/85 backdrop-blur-xl lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        aria-label="Navegació principal"
      >
        <div className="mx-auto grid max-w-xl grid-cols-5 px-1">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cx('flex min-h-[60px] flex-col items-center justify-center gap-1 text-[10.5px] font-semibold transition', isActive ? 'text-ink' : 'text-ink-3')
              }
            >
              {({ isActive }) => (
                <>
                  <span className={cx('flex h-8 w-14 items-center justify-center rounded-full transition', isActive && 'bg-[color-mix(in_srgb,var(--lilac)_35%,var(--card))]')}>
                    <Icon size={21} strokeWidth={isActive ? 2.4 : 2} />
                  </span>
                  <span className="max-w-full truncate px-0.5">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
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
