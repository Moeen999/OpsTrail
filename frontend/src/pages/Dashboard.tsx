import { useEffect, useState } from 'react';
import { ArrowRight, Check, CircleCheck, Flame, Play, ShieldAlert, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import ActivityChart from '../components/ActivityChart';
import StatusDot from '../components/StatusDot';
import { Badge, Card, Progress, QueryView, Ring, Skeleton, cx } from '../components/ui';
import { useSetTopicStatus } from '../hooks/actions';
import { useBlockers, useSessions, useStats } from '../hooks/queries';
import { serverNow } from '../lib/clock';
import { dateKeyOf, daysBetween, formatDateKey, formatMinutes, plural, rangeLabel, todayKey } from '../lib/format';
import { MODULE_STATE, NEXT_STATUS, PACE, toneOf } from '../lib/status';
import type { Stats } from '../types';

const KPI_LABEL = 'text-xs font-medium uppercase tracking-wider text-slate-500';

function scheduleLine(stats: Stats) {
  const schedule = stats.schedule;
  if (schedule.startsInDays !== null) {
    return `Starts in ${plural(schedule.startsInDays, 'day')} · ${rangeLabel(schedule.startDate, schedule.endDate, true)}`;
  }
  if (schedule.weekNumber === null || schedule.totalWeeks === null || schedule.dayNumber === null || schedule.totalDays === null) {
    return 'No schedule yet — set a start date in Settings';
  }
  return `Week ${schedule.weekNumber} of ${schedule.totalWeeks} · Day ${schedule.dayNumber} of ${schedule.totalDays}`;
}

export default function Dashboard() {
  const statsQuery = useStats();
  const { data: sessions } = useSessions();
  const { data: blockers = [] } = useBlockers('open');
  const setStatus = useSetTopicStatus();
  const [now, setNow] = useState(() => serverNow());

  // While a session runs, "today" ticks up locally every second.
  const activeId = sessions?.active?.id ?? null;
  useEffect(() => {
    if (!activeId) return;
    const timer = window.setInterval(() => setNow(serverNow()), 1000);
    return () => window.clearInterval(timer);
  }, [activeId]);

  return (
    <QueryView
      query={statsQuery}
      skeleton={
        <>
          <Skeleton className="h-36" />
          <Skeleton className="h-40" />
          <Skeleton className="h-80" />
        </>
      }
    >
      {(stats) => {
        const active = sessions?.active ?? null;
        const todayMinutes = active
          ? Math.max(
              stats.today.minutes,
              stats.today.minutes - stats.today.activeMinutes + Math.floor((now - Date.parse(active.startedAt)) / 60_000),
            )
          : stats.today.minutes;
        const { overall, streak, schedule } = stats;
        const openBlockers = stats.blockers;
        const goalMet = todayMinutes >= stats.today.goal;
        const pace = PACE[schedule.status];

        return (
          <>
            {/* Journey summary */}
            <section className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70 p-6">
              <div className="pointer-events-none absolute -top-24 right-0 size-72 rounded-full bg-cyan-500/10 blur-3xl" aria-hidden />
              <div className="relative flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300/90">
                    {formatDateKey(todayKey(), { weekday: 'long', month: 'long', day: 'numeric' })}
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold tracking-tight">{stats.journeyTitle}</h2>
                  <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-400">
                    <span>{scheduleLine(stats)}</span>
                    <Badge tone={pace.tone}>{pace.label}</Badge>
                    {schedule.expectedPercent !== null && (
                      <span className="text-xs text-slate-500">
                        planned {schedule.expectedPercent}% · actual {overall.percent}%
                      </span>
                    )}
                  </p>
                </div>
                <div className="text-right">
                  <p className={KPI_LABEL}>Time logged</p>
                  <p className="mt-0.5 font-mono text-2xl font-semibold">{formatMinutes(stats.totals.minutes)}</p>
                  <p className="text-xs text-slate-500">
                    {plural(stats.totals.sessions, 'session')} · {plural(stats.week.minutes, 'min')} this week
                  </p>
                </div>
              </div>
            </section>

            {/* Key numbers */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Card padded={false} contentClassName="flex items-center gap-4 p-5">
                <Ring value={overall.percent} size={76} stroke={7}>
                  <span className="font-mono text-base font-semibold">{overall.percent}%</span>
                </Ring>
                <div className="min-w-0">
                  <p className={KPI_LABEL}>Overall progress</p>
                  <p className="mt-0.5 text-lg font-semibold leading-tight">
                    {overall.done} of {overall.total} topics
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {overall.inProgress} in progress
                    {overall.blocked > 0 ? ` · ${overall.blocked} blocked` : ''}
                  </p>
                </div>
              </Card>

              <Card padded={false} contentClassName="flex items-center gap-4 p-5">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-300">
                  <Flame className="size-5" />
                </div>
                <div className="min-w-0">
                  <p className={KPI_LABEL}>Streak</p>
                  <p className="mt-0.5 text-lg font-semibold leading-tight">
                    {streak.current > 0 ? plural(streak.current, 'day') : 'No streak yet'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">longest {plural(streak.longest, 'day')}</p>
                </div>
              </Card>

              <Card padded={false} contentClassName="flex items-center gap-4 p-5">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-300">
                  <Target className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className={KPI_LABEL}>Today</p>
                  <p className="mt-0.5 text-lg font-semibold leading-tight">
                    {formatMinutes(todayMinutes)}{' '}
                    <span className="text-sm font-normal text-slate-500">/ {formatMinutes(stats.today.goal)}</span>
                  </p>
                  <Progress
                    value={(todayMinutes / stats.today.goal) * 100}
                    barClass={goalMet ? 'bg-emerald-400' : 'bg-cyan-400'}
                    className="mt-2 h-1.5"
                  />
                  <p className="mt-1.5 text-xs text-slate-500">
                    {goalMet ? 'Daily goal reached' : `${formatMinutes(stats.today.goal - todayMinutes)} to go`}
                    {active ? ' · timer running' : ''}
                  </p>
                </div>
              </Card>

              <Card padded={false} contentClassName="flex items-center gap-4 p-5">
                <div
                  className={cx(
                    'flex size-11 shrink-0 items-center justify-center rounded-xl',
                    openBlockers.open > 0 ? 'bg-rose-500/10 text-rose-300' : 'bg-emerald-500/10 text-emerald-300',
                  )}
                >
                  {openBlockers.open > 0 ? <ShieldAlert className="size-5" /> : <CircleCheck className="size-5" />}
                </div>
                <div className="min-w-0">
                  <p className={KPI_LABEL}>Blockers</p>
                  <p className="mt-0.5 text-lg font-semibold leading-tight">
                    {openBlockers.open > 0 ? `${openBlockers.open} open` : 'All clear'}
                  </p>
                  <Link to="/blockers" className="mt-0.5 block text-xs text-cyan-300/90 transition hover:text-cyan-200">
                    {openBlockers.oldestDays === null
                      ? 'view blockers'
                      : openBlockers.oldestDays === 0
                        ? 'one opened today'
                        : `oldest open ${plural(openBlockers.oldestDays, 'day')}`}
                    <ArrowRight className="ml-1 inline size-3" />
                  </Link>
                </div>
              </Card>
            </section>

            {/* Up next & blockers */}
            <section className="grid gap-6 lg:grid-cols-3">
              <Card
                title="Up next"
                padded={false}
                className="lg:col-span-2"
                action={
                  <Link to="/roadmap" className="flex items-center gap-1 text-xs font-medium text-cyan-300/90 transition hover:text-cyan-200">
                    Full roadmap <ArrowRight className="size-3.5" />
                  </Link>
                }
              >
                {stats.upNext.length === 0 ? (
                  <p className="px-5 py-8 text-center text-sm text-slate-500">Every topic is done — add more from the Roadmap page.</p>
                ) : (
                  <ul className="divide-y divide-slate-800/80">
                    {stats.upNext.map((topic) => (
                      <li key={topic.id} className="flex items-center gap-3 px-5 py-3">
                        <StatusDot
                          topic={topic}
                          disabled={setStatus.isPending}
                          onAdvance={() => setStatus.mutate({ id: topic.id, status: NEXT_STATUS[topic.status] })}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{topic.title}</p>
                          <p className="truncate text-xs text-slate-500">
                            {topic.moduleTitle}
                            {topic.minutes > 0 ? ` · ${formatMinutes(topic.minutes)} logged` : ''}
                          </p>
                        </div>
                        {topic.status !== 'done' && !topic.blocked && (
                          <ButtonDone
                            label={topic.status === 'in-progress' ? 'Done' : 'Start'}
                            icon={topic.status === 'in-progress' ? 'check' : 'play'}
                            disabled={setStatus.isPending}
                            onClick={() =>
                              setStatus.mutate({ id: topic.id, status: topic.status === 'in-progress' ? 'done' : 'in-progress' })
                            }
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card
                title="Open blockers"
                padded={false}
                action={
                  <Link to="/blockers" className="flex items-center gap-1 text-xs font-medium text-cyan-300/90 transition hover:text-cyan-200">
                    Manage <ArrowRight className="size-3.5" />
                  </Link>
                }
              >
                {blockers.length === 0 ? (
                  <p className="flex items-center gap-2 px-5 py-8 text-sm text-slate-400">
                    <CircleCheck className="size-5 text-emerald-400" />
                    Nothing is blocking you.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-800/80">
                    {blockers.slice(0, 4).map((blocker) => {
                      const age = plural(Math.max(0, daysBetween(dateKeyOf(blocker.createdAt), todayKey())), 'day');
                      return (
                        <li key={blocker.id} className="px-5 py-3">
                          <p className="truncate text-sm font-medium">{blocker.title}</p>
                          <p className="mt-0.5 truncate text-xs text-rose-300/80">
                            open for {age}
                            {blocker.topicTitle ? (
                              <span className="text-slate-500"> · {blocker.topicTitle}</span>
                            ) : null}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            </section>

            {/* Time & module progress */}
            <section className="grid gap-6 lg:grid-cols-5">
              <Card title="Study time — last 14 days" className="lg:col-span-3">
                <ActivityChart data={stats.history} goal={stats.today.goal} />
              </Card>

              <Card title="Module progress" className="lg:col-span-2">
                <ul className="space-y-3.5">
                  {stats.modules.map((module, index) => {
                    const tone = toneOf(index);
                    return (
                      <li key={module.id}>
                        <Link to="/roadmap" className="group flex items-baseline justify-between gap-3 text-sm">
                          <span className="truncate transition group-hover:text-white">{module.title}</span>
                          <span className="shrink-0 font-mono text-xs text-slate-500">
                            {module.done}/{module.total}
                          </span>
                        </Link>
                        <Progress value={module.percent} barClass={tone.bar} className="mt-1.5 h-1.5" />
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </section>

            {/* Current module */}
            {schedule.currentModuleId && (
              <p className="text-center text-xs text-slate-500">
                Current module:{' '}
                <Badge tone={MODULE_STATE.current.tone}>
                  {stats.modules.find((module) => module.id === schedule.currentModuleId)?.title ?? 'in progress'}
                </Badge>
              </p>
            )}
          </>
        );
      }}
    </QueryView>
  );
}

function ButtonDone({
  label,
  icon,
  disabled,
  onClick,
}: {
  label: string;
  icon: 'check' | 'play';
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-slate-700 px-2 text-xs font-medium text-slate-300 transition hover:border-cyan-400/60 hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
    >
      {icon === 'check' ? <Check className="size-3" /> : <Play className="size-3" />}
      {label}
    </button>
  );
}
