import type { ModuleState, PaceStatus, TopicStatus } from '../types';
import type { Tone } from '../components/ui';

export const TOPIC_STATUS: Record<TopicStatus, { label: string; tone: Tone }> = {
  todo: { label: 'To do', tone: 'slate' },
  'in-progress': { label: 'In progress', tone: 'amber' },
  done: { label: 'Done', tone: 'emerald' },
};

/** Clicking a topic's status dot walks it through this cycle. */
export const NEXT_STATUS: Record<TopicStatus, TopicStatus> = {
  todo: 'in-progress',
  'in-progress': 'done',
  done: 'todo',
};

export const MODULE_STATE: Record<ModuleState, { label: string; tone: Tone }> = {
  upcoming: { label: 'Upcoming', tone: 'slate' },
  current: { label: 'In progress', tone: 'cyan' },
  overdue: { label: 'Overdue', tone: 'rose' },
  done: { label: 'Completed', tone: 'emerald' },
  unplanned: { label: 'Not scheduled', tone: 'violet' },
};

export const PACE: Record<PaceStatus, { label: string; tone: Tone }> = {
  ahead: { label: 'Ahead of schedule', tone: 'emerald' },
  'on-track': { label: 'On track', tone: 'cyan' },
  behind: { label: 'Behind schedule', tone: 'amber' },
  unplanned: { label: 'No schedule yet', tone: 'slate' },
};

/** Each module keeps one accent colour everywhere it appears. */
const MODULE_TONES = [
  { bar: 'bg-cyan-400', text: 'text-cyan-300', border: 'border-cyan-400/70', soft: 'bg-cyan-500/10' },
  { bar: 'bg-sky-400', text: 'text-sky-300', border: 'border-sky-400/70', soft: 'bg-sky-500/10' },
  { bar: 'bg-violet-400', text: 'text-violet-300', border: 'border-violet-400/70', soft: 'bg-violet-500/10' },
  { bar: 'bg-fuchsia-400', text: 'text-fuchsia-300', border: 'border-fuchsia-400/70', soft: 'bg-fuchsia-500/10' },
  { bar: 'bg-rose-400', text: 'text-rose-300', border: 'border-rose-400/70', soft: 'bg-rose-500/10' },
  { bar: 'bg-amber-400', text: 'text-amber-300', border: 'border-amber-400/70', soft: 'bg-amber-500/10' },
  { bar: 'bg-emerald-400', text: 'text-emerald-300', border: 'border-emerald-400/70', soft: 'bg-emerald-500/10' },
  { bar: 'bg-teal-400', text: 'text-teal-300', border: 'border-teal-400/70', soft: 'bg-teal-500/10' },
  { bar: 'bg-indigo-400', text: 'text-indigo-300', border: 'border-indigo-400/70', soft: 'bg-indigo-500/10' },
] as const;

export type ModuleTone = (typeof MODULE_TONES)[number];

export function toneOf(index: number): ModuleTone {
  const count = MODULE_TONES.length;
  return MODULE_TONES[((Math.trunc(index) % count) + count) % count] ?? MODULE_TONES[0]!;
}
