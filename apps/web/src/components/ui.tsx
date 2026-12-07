import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/cn';

export function Card({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('rounded-2xl border border-line bg-card shadow-card', className)} {...rest}>
      {children}
    </div>
  );
}

export function SectionHeader({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {hint && <p className="mt-0.5 truncate text-xs text-subtle">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

type Variant = 'primary' | 'ghost' | 'outline' | 'danger';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-white hover:brightness-110 shadow-[0_1px_0_rgba(255,255,255,.15)_inset]',
  ghost: 'text-muted hover:bg-hover hover:text-fg',
  outline: 'border border-line-strong text-fg hover:bg-hover',
  danger: 'text-red-500 hover:bg-red-500/10',
};

export function Button({ variant = 'primary', size = 'md', className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' }) {
  return (
    <button
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:pointer-events-none disabled:opacity-50',
        size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3.5 text-sm',
        VARIANTS[variant],
        className,
      )}
      {...rest}
    />
  );
}

export function Badge({ color, children }: { color?: string; children: ReactNode }) {
  return (
    <span
      className={`inline-flex max-w-full items-center truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium ${color ? "" : "bg-hover text-muted"}`}
      style={color ? { color, background: `${color}1f` } : undefined}
    >
      {children}
    </span>
  );
}

export function LinkButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-muted transition-colors hover:bg-hover hover:text-fg">
      {children}
    </button>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-hover', className)} />;
}

export function EmptyState({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <div className="grid size-10 place-items-center rounded-xl bg-hover text-muted">{icon}</div>
      <p className="text-sm font-medium">{title}</p>
      {children && <div className="max-w-xs text-xs text-muted">{children}</div>}
    </div>
  );
}
