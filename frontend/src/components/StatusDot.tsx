import { Check, Lock } from 'lucide-react';
import type { Topic } from '../types';
import { TOPIC_STATUS } from '../lib/status';

const dotClass =
  'flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 transition disabled:cursor-not-allowed disabled:opacity-50';

/**
 * Round status control. Clicking walks a topic through
 * to do → in progress → done. Blocked topics show a lock instead.
 */
export default function StatusDot({ topic, onAdvance, disabled }: { topic: Topic; onAdvance: () => void; disabled?: boolean }) {
  if (topic.status === 'done') {
    return (
      <button
        type="button"
        title="Done — click to move back to to-do"
        aria-label={`Mark "${topic.title}" as to-do`}
        onClick={onAdvance}
        disabled={disabled}
        className={`${dotClass} border-emerald-400 bg-emerald-400 text-slate-950 hover:bg-emerald-300`}
      >
        <Check className="size-3.5" strokeWidth={3} />
      </button>
    );
  }

  if (topic.blocked) {
    return (
      <span
        title={`Blocked — ${topic.openBlockers} open blocker${topic.openBlockers === 1 ? '' : 's'}`}
        className="flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-rose-400/70 bg-rose-500/10 text-rose-300"
      >
        <Lock className="size-3" />
      </span>
    );
  }

  if (topic.status === 'in-progress') {
    return (
      <button
        type="button"
        title="In progress — click to mark done"
        aria-label={`Mark "${topic.title}" as done`}
        onClick={onAdvance}
        disabled={disabled}
        className={`${dotClass} border-amber-400 hover:bg-amber-400/20`}
      >
        <span className="size-2 rounded-full bg-amber-400" />
      </button>
    );
  }

  return (
    <button
      type="button"
      title="To do — click to start"
      aria-label={`Mark "${topic.title}" as in progress`}
      onClick={onAdvance}
      disabled={disabled}
      className={`${dotClass} border-slate-600 hover:border-cyan-400 hover:bg-cyan-400/10`}
    >
      <span className="sr-only">{TOPIC_STATUS.todo.label}</span>
    </button>
  );
}
