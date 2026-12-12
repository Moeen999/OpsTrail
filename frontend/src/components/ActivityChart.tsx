import type { HistoryDay } from '../types';
import { formatDateKey, formatMinutes, todayKey } from '../lib/format';
import { cx } from './ui';

/** Minutes studied per day, with a dashed line for the daily goal. */
export default function ActivityChart({ data, goal }: { data: HistoryDay[]; goal: number }) {
  const today = todayKey();
  const max = Math.max(goal, 1, ...data.map((day) => day.minutes));
  // Show ~7 date labels however many bars there are
  const labelEvery = Math.max(1, Math.ceil(data.length / 7));

  let peak: HistoryDay | undefined;
  for (const day of data) {
    if (!peak || day.minutes > peak.minutes) peak = day;
  }

  return (
    <div>
      <div className="relative flex h-44 items-end gap-1 sm:gap-1.5">
        <div
          className="pointer-events-none absolute inset-x-0 border-t border-dashed border-cyan-400/50"
          style={{ bottom: `${(goal / max) * 100}%` }}
        >
          <span className="absolute -top-2.5 right-0 text-[10px] font-medium text-cyan-300/90">goal {formatMinutes(goal)}</span>
        </div>
        {data.map((day) => (
          <div
            key={day.date}
            className="group relative flex h-full flex-1 items-end"
            title={`${formatDateKey(day.date, { weekday: 'short', month: 'short', day: 'numeric' })}: ${formatMinutes(day.minutes)}`}
          >
            <div
              className={cx(
                'w-full rounded-t-sm transition-all duration-300',
                day.minutes >= goal ? 'bg-emerald-400' : day.minutes > 0 ? 'bg-cyan-500/80' : 'bg-slate-800',
                day.date === today && 'ring-1 ring-cyan-300 ring-inset',
              )}
              style={{ height: day.minutes > 0 ? `${Math.max((day.minutes / max) * 100, 2.5)}%` : '2px' }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1 sm:gap-1.5">
        {data.map((day, index) => (
          <div
            key={day.date}
            className={cx('flex-1 text-center text-[10px]', day.date === today ? 'font-semibold text-cyan-300' : 'text-slate-500')}
          >
            {index % labelEvery === 0 || index === data.length - 1 ? day.date.slice(8) : ''}
          </div>
        ))}
      </div>
      {peak && peak.minutes > 0 && (
        <p className="mt-3 text-xs text-slate-500">
          Busiest day: {formatDateKey(peak.date, { weekday: 'short', month: 'short', day: 'numeric' })} with{' '}
          {formatMinutes(peak.minutes)}.
        </p>
      )}
    </div>
  );
}
