import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Eye, EyeOff, TriangleAlert } from 'lucide-react';
import { Button, Modal } from './ui';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** The user must type exactly this before the confirm button unlocks. */
  requireText?: string;
  /** Asks for the account password; it is handed back in the result. */
  password?: boolean;
}

export type ConfirmResult = { confirmed: true; password: string } | { confirmed: false };

type Confirm = (options: ConfirmOptions) => Promise<ConfirmResult>;

interface Pending {
  options: ConfirmOptions;
  resolve: (result: ConfirmResult) => void;
}

const ConfirmContext = createContext<Confirm>(async () => ({ confirmed: false }));

/**
 * One shared confirmation dialog for every destructive action:
 *
 *   const confirm = useConfirm();
 *   const result = await confirm({ title: 'Delete topic?', message: '…' });
 *   if (result.confirmed) await deleteIt();
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const current = useRef<Pending | null>(null);

  const confirm = useCallback<Confirm>(
    (options) =>
      new Promise((resolve) => {
        current.current = { options, resolve };
        setPending(current.current);
      }),
    [],
  );

  const settle = useCallback((result: ConfirmResult) => {
    current.current?.resolve(result);
    current.current = null;
    setPending(null);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && <ConfirmDialog key={pending.options.title} pending={pending} onCancel={() => settle({ confirmed: false })} onConfirm={(password) => settle({ confirmed: true, password })} />}
    </ConfirmContext.Provider>
  );
}

function ConfirmDialog({
  pending,
  onCancel,
  onConfirm,
}: {
  pending: Pending;
  onCancel: () => void;
  onConfirm: (password: string) => void;
}) {
  const { options } = pending;
  const [typed, setTyped] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);

  const typedOk = !options.requireText || typed.trim() === options.requireText;
  const passwordOk = !options.password || password.length > 0;

  return (
    <Modal open onClose={onCancel} title={options.title}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (typedOk && passwordOk) onConfirm(password);
        }}
        className="space-y-4"
      >
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-rose-500/10 text-rose-300">
            <TriangleAlert className="size-4" />
          </span>
          <p className="pt-1.5 text-sm leading-6 text-slate-300">{options.message}</p>
        </div>

        {options.requireText && (
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-400">
              Type <span className="font-mono font-semibold text-slate-200">{options.requireText}</span> to confirm
            </span>
            <input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              placeholder={options.requireText}
              autoComplete="off"
              autoFocus
              className="w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-400/25"
            />
          </label>
        )}

        {options.password && (
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-400">Your password</span>
            <span className="relative block">
              <input
                type={passwordVisible ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                autoFocus={!options.requireText}
                className="w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 pr-11 text-sm text-slate-100 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-400/25"
              />
              <button
                type="button"
                aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                title={passwordVisible ? 'Hide password' : 'Show password'}
                onClick={() => setPasswordVisible((value) => !value)}
                className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
              >
                {passwordVisible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </span>
          </label>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onCancel}>
            {options.cancelLabel ?? 'Cancel'}
          </Button>
          <Button type="submit" variant="danger" disabled={!typedOk || !passwordOk}>
            {options.confirmLabel ?? 'Delete'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export const useConfirm = () => useContext(ConfirmContext);
