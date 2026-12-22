import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { cx, IconButton } from './ui';

export interface MenuItem {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  danger?: boolean;
}

/** Menú contextual petit (⋯) */
export const Menu = ({ items, label = 'Més opcions', className }: { items: MenuItem[]; label?: string; className?: string }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div ref={ref} className={cx('relative', className)}>
      <IconButton label={label} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)}>
        <MoreHorizontal size={20} />
      </IconButton>
      {open && (
        <div role="menu" className="anim-rise absolute right-0 top-11 z-30 min-w-[190px] overflow-hidden rounded-2xl border border-line bg-card p-1.5 shadow-lift">
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                it.onClick();
              }}
              className={cx(
                'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium transition hover:bg-card-2',
                it.danger ? 'text-[#C9576A] dark:text-[#F0A0AE]' : 'text-ink',
              )}
            >
              <span className="opacity-80">{it.icon}</span>
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
