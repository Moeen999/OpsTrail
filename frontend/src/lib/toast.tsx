import { useEffect, useState } from 'react';
import { CircleCheck, Info, TriangleAlert, X } from 'lucide-react';

export type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

type Listener = (toast: ToastItem) => void;

let listener: Listener | null = null;
let counter = 0;

/** Show a temporary notification from anywhere — components, mutations, queries. */
export function toast(message: string, kind: ToastKind = 'success') {
  listener?.({ id: ++counter, kind, message });
}

const STYLES: Record<ToastKind, string> = {
  success: 'border-emerald-500/40 bg-emerald-950/95 text-emerald-100',
  error: 'border-rose-500/40 bg-rose-950/95 text-rose-100',
  info: 'border-cyan-500/40 bg-cyan-950/95 text-cyan-100',
};

const ICONS = {
  success: (props: { className?: string }) => <CircleCheck {...props} />,
  error: (props: { className?: string }) => <TriangleAlert {...props} />,
  info: (props: { className?: string }) => <Info {...props} />,
} as const;

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    listener = (item) => {
      setItems((current) => [...current.slice(-3), item]);
      window.setTimeout(
        () => setItems((current) => current.filter((entry) => entry.id !== item.id)),
        5000,
      );
    };
    return () => {
      listener = null;
    };
  }, []);

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-[70] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-4 sm:w-96">
      {items.map((item) => {
        const Icon = ICONS[item.kind];
        return (
          <div
            key={item.id}
            role="status"
            className={`pointer-events-auto flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-xl shadow-black/40 ${STYLES[item.kind]}`}
          >
            <Icon className="mt-0.5 size-4 shrink-0" />
            <p className="flex-1 break-words">{item.message}</p>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
              className="cursor-pointer opacity-60 transition hover:opacity-100"
            >
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
