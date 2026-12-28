import {
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import type { UseQueryResult } from '@tanstack/react-query';
import { Eye, EyeOff, ServerCrash, X } from 'lucide-react';

export const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

export type Tone = 'slate' | 'cyan' | 'rose' | 'emerald' | 'violet' | 'amber';

// ── Badge ───────────────────────────────────────────────────────────────────

const BADGE_TONES: Record<Tone, string> = {
  slate: 'border-slate-700 bg-slate-800 text-slate-300',
  cyan: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  rose: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  emerald: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  violet: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
  amber: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
};

export function Badge({ children, tone = 'slate', className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        BADGE_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

// ── Button ──────────────────────────────────────────────────────────────────

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
type ButtonSize = 'sm' | 'md';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-cyan-400 text-slate-950 hover:bg-cyan-300 active:bg-cyan-500',
  secondary: 'border border-slate-700 bg-slate-800/80 text-slate-100 hover:bg-slate-700 active:bg-slate-800',
  ghost: 'text-slate-300 hover:bg-slate-800 hover:text-white active:bg-slate-700',
  danger: 'border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20',
  success: 'bg-emerald-400 text-slate-950 hover:bg-emerald-300 active:bg-emerald-500',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-3 text-xs',
  md: 'h-10 gap-2 px-4 text-sm',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex cursor-pointer items-center justify-center rounded-lg font-semibold whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 disabled:cursor-not-allowed disabled:opacity-50',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...props}
    />
  );
}

export function IconButton({
  label,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'flex size-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

// ── Card ────────────────────────────────────────────────────────────────────

export function Card({
  title,
  action,
  children,
  className,
  contentClassName,
  padded = true,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  /** Classes for the card itself (size, emphasis). */
  className?: string;
  /** Classes for the body that wraps the children (e.g. a flex row). */
  contentClassName?: string;
  padded?: boolean;
}) {
  return (
    // min-w-0 lets a card shrink inside a grid/flex parent even when it holds
    // single-line (truncated) text — without it, narrow screens scroll sideways.
    <section className={cx('min-w-0 rounded-xl border border-slate-800 bg-slate-900/70 shadow-xl shadow-black/20', className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-200">{title}</h2>
          {action}
        </header>
      )}
      <div className={cx(padded && 'p-5', contentClassName)}>{children}</div>
    </section>
  );
}

// ── Progress ────────────────────────────────────────────────────────────────

export function Progress({
  value,
  barClass = 'bg-cyan-400',
  className,
}: {
  value: number;
  barClass?: string;
  className?: string;
}) {
  const percent = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cx('h-2 w-full overflow-hidden rounded-full bg-slate-800', className)}
    >
      <div className={cx('h-full rounded-full transition-[width] duration-500 ease-out', barClass)} style={{ width: `${percent}%` }} />
    </div>
  );
}

export function Ring({
  value,
  size = 88,
  stroke = 8,
  barClass = 'stroke-cyan-400',
  trackClass = 'stroke-slate-800',
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  barClass?: string;
  trackClass?: string;
  children?: ReactNode;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const percent = Math.max(0, Math.min(100, value));
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className={trackClass} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - percent / 100)}
          className={cx(barClass, 'transition-[stroke-dashoffset] duration-700 ease-out')}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

// ── Form controls ───────────────────────────────────────────────────────────

export const fieldClass =
  'w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/25 disabled:opacity-50';

const optionClass = 'bg-slate-900 text-slate-100';

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(fieldClass, className)} />;
}

/** A password field with an eye button, for when someone wants to see what they typed. */
export function PasswordInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="relative block">
      <Input {...props} type={visible ? 'text' : 'password'} className={cx('pr-11', className)} />
      <IconButton
        label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        onClick={() => setVisible((value) => !value)}
        className="absolute top-1/2 right-1.5 -translate-y-1/2"
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </IconButton>
    </span>
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cx(fieldClass, 'min-h-20 resize-y', className)} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={cx(fieldClass, 'cursor-pointer', className)}>
      {children}
    </select>
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-xs font-medium text-slate-400">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative h-6 w-11 shrink-0 cursor-pointer rounded-full border transition',
        checked ? 'border-cyan-300 bg-cyan-400' : 'border-slate-600 bg-slate-700',
      )}
    >
      <span
        className={cx(
          'absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform',
          checked && 'translate-x-5',
        )}
      />
    </button>
  );
}

// ── Modal ───────────────────────────────────────────────────────────────────

export function Modal({
  open,
  onClose,
  title,
  children,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: 'md' | 'lg';
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  // Rendered into <body> so ancestors with a blur/transform (e.g. the sticky
  // header) cannot trap the fixed overlay and shrink it to their own box.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={onClose} />
      <div
        className={cx(
          'relative max-h-[90vh] w-full overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 shadow-2xl shadow-black/60',
          size === 'lg' ? 'max-w-2xl' : 'max-w-lg',
        )}
      >
        <header className="flex items-center justify-between gap-4 border-b border-slate-800 px-5 py-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <IconButton label="Close" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </header>
        <div className="p-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

// ── Loading & error states ──────────────────────────────────────────────────

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-xl border border-slate-800 bg-slate-900/60', className ?? 'h-40')} />;
}

export function ErrorPanel({ message, title = 'Could not load data' }: { message?: string; title?: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-rose-100">
      <ServerCrash className="mt-0.5 size-5 shrink-0" />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-1 text-sm text-rose-100/80">{message ?? 'Something went wrong.'}</p>
        <p className="mt-2 text-xs text-rose-100/60">
          Check that the backend is running and MongoDB is up, then reload the page.
        </p>
      </div>
    </div>
  );
}

/** Renders a query's data, or a skeleton / error panel while it is not ready. */
export function QueryView<T>({
  query,
  children,
  skeleton,
}: {
  query: UseQueryResult<T, Error>;
  children: (data: T) => ReactNode;
  skeleton?: ReactNode;
}) {
  const data = query.data;
  if (query.isPending) return <>{skeleton ?? <Skeleton />}</>;
  if (query.error || data === undefined) return <ErrorPanel message={query.error?.message} />;
  return <>{children(data)}</>;
}

export { optionClass };
