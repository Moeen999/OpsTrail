import { useState, type FormEvent, type ReactNode } from 'react';
import { Check, Clock, Flame, Pencil, Plus, Target, Timer, Trash2, TrendingUp } from 'lucide-react';
import ActivityChart from '../components/ActivityChart';
import TopicSelect from '../components/TopicSelect';
import { useConfirm } from '../components/ConfirmDialog';
import {
  Badge,
  Button,
  Card,
  Field,
  IconButton,
  Input,
  Modal,
  Progress,
  QueryView,
  Skeleton,
  Textarea,
  cx,
} from '../components/ui';
import { useDeleteSession, useLogSession, useUpdateSession } from '../hooks/actions';
import { useModules, useSessions, useStats, useTopics } from '../hooks/queries';
import { dateKeyOf, formatDateKey, formatMinutes, formatTime, plural, todayKey } from '../lib/format';
import type { Session } from '../types';

const RANGES = [14, 30, 90] as const;

function Stat({ icon, label, value, sub }: { icon: ReactNode; label: string; value: string; sub: string }) {
  return (
    <Card padded={false} contentClassName="flex items-center gap-3 p-4">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-300">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</p>
        <p className="truncate text-lg font-semibold leading-tight">{value}</p>
        <p className="truncate text-xs text-slate-500">{sub}</p>
      </div>
    </Card>
  );
}

export default function Activity() {
  const [days, setDays] = useState<number>(14);
  const statsQuery = useStats(days);
  const sessionsQuery = useSessions();
  const deleteSession = useDeleteSession();
  const confirm = useConfirm();
  const [form, setForm] = useState<{ session: Session | null } | null>(null);

  // Asks first; the API call only happens after "Delete" in the dialog.
  const confirmDelete = async (session: Session) => {
    const name = session.topicTitle ? ` for "${session.topicTitle}"` : '';
    const result = await confirm({
      title: 'Delete session?',
      message: `This ${formatMinutes(session.minutes)} session${name} and its note will be removed from your log.`,
      confirmLabel: 'Delete session',
    });
    if (result.confirmed) deleteSession.mutate(session.id);
  };

  return (
    <>
      <QueryView
        query={statsQuery}
        skeleton={
          <>
            <Skeleton className="h-24" />
            <Skeleton className="h-72" />
          </>
        }
      >
        {(stats) => {
          const activeDays = stats.history.filter((day) => day.minutes > 0).length;
          const rangeMinutes = stats.history.reduce((sum, day) => sum + day.minutes, 0);
          const weekPercent = (stats.week.minutes / stats.week.goal) * 100;
          return (
            <>
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat
                  icon={<Clock className="size-5" />}
                  label="Total time"
                  value={formatMinutes(stats.totals.minutes)}
                  sub={`${plural(stats.totals.sessions, 'session')} logged`}
                />
                <Stat
                  icon={<Target className="size-5" />}
                  label="This week"
                  value={`${formatMinutes(stats.week.minutes)} / ${formatMinutes(stats.week.goal)}`}
                  sub={weekPercent >= 100 ? 'weekly goal reached' : `${Math.round(weekPercent)}% of weekly goal`}
                />
                <Stat
                  icon={<TrendingUp className="size-5" />}
                  label={`Daily average (${days}d)`}
                  value={activeDays ? formatMinutes(rangeMinutes / activeDays) : '0m'}
                  sub={`${plural(activeDays, 'active day')}`}
                />
                <Stat
                  icon={<Flame className="size-5" />}
                  label="Longest streak"
                  value={plural(stats.streak.longest, 'day')}
                  sub={`current: ${plural(stats.streak.current, 'day')}`}
                />
              </section>

              <Card
                title="Study time"
                action={
                  <div className="flex gap-1 rounded-lg border border-slate-800 bg-slate-950/60 p-0.5">
                    {RANGES.map((range) => (
                      <button
                        key={range}
                        type="button"
                        onClick={() => setDays(range)}
                        className={cx(
                          'cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition',
                          days === range ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-100',
                        )}
                      >
                        {range}d
                      </button>
                    ))}
                  </div>
                }
              >
                <ActivityChart data={stats.history} goal={stats.today.goal} />
                <div className="mt-5 space-y-3 border-t border-slate-800 pt-4">
                  <div>
                    <div className="mb-1.5 flex items-baseline justify-between text-xs">
                      <span className="text-slate-400">Weekly goal</span>
                      <span className="text-slate-500">
                        {formatMinutes(stats.week.minutes)} of {formatMinutes(stats.week.goal)}
                      </span>
                    </div>
                    <Progress value={weekPercent} barClass={weekPercent >= 100 ? 'bg-emerald-400' : 'bg-cyan-400'} />
                  </div>
                </div>
              </Card>

              <Card title="Completed this week" padded={false}>
                {stats.completedThisWeek.length === 0 ? (
                  <p className="px-5 py-6 text-sm text-slate-500">
                    No topics completed this week yet — tick one off on the Roadmap page.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-800/80">
                    {stats.completedThisWeek.map((topic) => (
                      <li key={topic.id} className="flex items-center gap-3 px-5 py-3">
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-400 text-slate-950">
                          <Check className="size-3" strokeWidth={3} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{topic.title}</p>
                          <p className="truncate text-xs text-slate-500">{topic.moduleTitle}</p>
                        </div>
                        <span className="shrink-0 text-xs text-slate-500">
                          {formatDateKey(dateKeyOf(topic.completedAt), { weekday: 'short', month: 'short', day: 'numeric' })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </>
          );
        }}
      </QueryView>

      <Card
        title="Sessions"
        padded={false}
        action={
          <Button size="sm" onClick={() => setForm({ session: null })}>
            <Plus className="size-4" />
            Log time
          </Button>
        }
      >
        <QueryView query={sessionsQuery} skeleton={<Skeleton className="rounded-none border-0" />}>
          {({ active, items }) =>
            !active && items.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate-500">
                No study time logged yet. Start a session from the top bar, or log time by hand.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs tracking-wider text-slate-500 uppercase">
                      <th className="px-5 py-2.5 font-medium">Date</th>
                      <th className="px-3 py-2.5 font-medium">Duration</th>
                      <th className="px-3 py-2.5 font-medium">Topic</th>
                      <th className="px-3 py-2.5 font-medium">Note</th>
                      <th className="px-3 py-2.5 font-medium">Source</th>
                      <th className="px-3 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {active && (
                      <tr className="bg-emerald-500/5">
                        <td className="px-5 py-3 whitespace-nowrap">
                          {formatDateKey(active.date, { weekday: 'short', month: 'short', day: 'numeric' })}
                          <span className="ml-2 text-xs text-slate-500">{formatTime(active.startedAt)}</span>
                        </td>
                        <td className="px-3 py-3 font-mono whitespace-nowrap">
                          <span className="mr-1.5 inline-block size-2 animate-pulse rounded-full bg-emerald-400 align-middle" />
                          running
                        </td>
                        <td className="max-w-[240px] px-3 py-3">
                          <span className="block truncate">{active.topicTitle ?? '—'}</span>
                        </td>
                        <td className="max-w-[300px] px-3 py-3 text-slate-500">Stop the session to add a note.</td>
                        <td className="px-3 py-3">
                          <Badge tone="cyan">Timer</Badge>
                        </td>
                        <td className="px-3 py-3" />
                      </tr>
                    )}
                    {items.map((session) => (
                      <tr key={session.id} className="transition hover:bg-slate-800/40">
                        <td className="px-5 py-3 whitespace-nowrap">
                          {formatDateKey(session.date, { weekday: 'short', month: 'short', day: 'numeric' })}
                          {session.source === 'timer' && (
                            <span className="ml-2 text-xs text-slate-500">{formatTime(session.startedAt)}</span>
                          )}
                        </td>
                        <td className="px-3 py-3 font-mono whitespace-nowrap">{formatMinutes(session.minutes)}</td>
                        <td className="max-w-[240px] px-3 py-3">
                          <span className="block truncate" title={session.topicTitle ?? undefined}>
                            {session.topicTitle ?? <span className="text-slate-600">—</span>}
                          </span>
                          <span className="block truncate text-xs text-slate-500">{session.moduleTitle}</span>
                        </td>
                        <td className="max-w-[300px] px-3 py-3">
                          <span className="block truncate text-slate-400" title={session.note || undefined}>
                            {session.note || <span className="text-slate-600">—</span>}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <Badge tone={session.source === 'timer' ? 'cyan' : 'slate'}>
                            {session.source === 'timer' ? 'Timer' : 'Manual'}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <IconButton label="Edit session" onClick={() => setForm({ session })}>
                            <Pencil className="size-4" />
                          </IconButton>
                          <IconButton
                            label="Delete session"
                            onClick={() => confirmDelete(session)}
                            disabled={deleteSession.isPending}
                            className="hover:bg-rose-500/10 hover:text-rose-300"
                          >
                            <Trash2 className="size-4" />
                          </IconButton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          }
        </QueryView>
      </Card>

      <Card>
        <p className="flex items-start gap-2 text-xs leading-5 text-slate-500">
          <Timer className="mt-0.5 size-3.5 shrink-0" />
          A day counts towards your streak when you log time on it or complete a topic. Weeks start on Monday.
        </p>
      </Card>

      {form && <SessionModal session={form.session} onClose={() => setForm(null)} />}
    </>
  );
}

/** Log time by hand, or correct a session that was already logged. */
function SessionModal({ session, onClose }: { session: Session | null; onClose: () => void }) {
  const { data: modules = [] } = useModules();
  const { data: topics = [] } = useTopics();
  const log = useLogSession();
  const update = useUpdateSession();
  const [date, setDate] = useState(session?.date ?? todayKey());
  const [minutes, setMinutes] = useState(String(session?.minutes ?? 30));
  const [topicId, setTopicId] = useState(session?.topicId ?? '');
  const [note, setNote] = useState(session?.note ?? '');
  const pending = log.isPending || update.isPending;
  const todayValue = todayKey();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = Number.parseInt(minutes, 10);
    if (!date || !Number.isFinite(value) || value <= 0) return;
    const payload = { date, minutes: value, topicId, note: note.trim() };
    if (session) update.mutate({ id: session.id, patch: payload }, { onSuccess: onClose });
    else log.mutate(payload, { onSuccess: onClose });
  };

  return (
    <Modal open onClose={onClose} title={session ? 'Edit session' : 'Log time'}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <Input
              type="date"
              value={date}
              max={todayValue}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </Field>
          <Field label="Minutes">
            <Input
              type="number"
              min={1}
              max={1440}
              value={minutes}
              onChange={(event) => setMinutes(event.target.value)}
              required
              autoFocus
            />
          </Field>
        </div>
        <Field label="Topic" hint="Optional — the time is credited to it.">
          <TopicSelect value={topicId} onChange={setTopicId} topics={topics} modules={modules} />
        </Field>
        <Field label="What did you learn?">
          <Textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="e.g. finished the networking lectures, practised CIDR ranges"
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : session ? 'Save changes' : 'Log time'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
