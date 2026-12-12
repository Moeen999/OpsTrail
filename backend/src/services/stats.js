import { loadSnapshot, moduleStats, topicMeta, isBlocked } from './snapshot.js';
import { addDays, diffDays, weekday, zonedParts } from '../lib/dates.js';
import { topicDto, moduleDto } from '../lib/dto.js';

const id = (value) => String(value);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

/**
 * Everything the dashboard shows for one account, computed from a single
 * snapshot: progress, schedule pace, streaks, daily/weekly time, history and
 * what is next. All day boundaries follow the owner's time zone.
 *
 * @param {{ historyDays?: number, ownerId: string, timezone?: string }} options
 */
export async function computeStats({ historyDays = 14, ownerId, timezone = 'UTC' }) {
  const snap = await loadSnapshot(ownerId, { timezone });
  const { settings, topics, blockers } = snap;
  const now = new Date();
  const today = snap.todayKey;
  const goal = settings.dailyGoalMinutes;

  const addTo = (map, key, value) => map.set(key, (map.get(key) ?? 0) + value);
  const dayOf = (date) => zonedParts(new Date(date), timezone).dateKey;

  // ── Time accounting ──────────────────────────────────────────────────────
  const minutesByDate = new Map();
  const minutesByModule = new Map(snap.minutesByModule);
  let totalMinutes = 0;
  let sessionCount = 0;
  let activeSession = null;
  let activeMinutes = 0;
  let activeTodayMinutes = 0;

  const creditModule = (session, minutes) => {
    const moduleId = snap.topicById.get(id(session.topic))?.module;
    if (moduleId) addTo(minutesByModule, id(moduleId), minutes);
  };

  for (const s of snap.sessions) {
    if (s.endedAt) {
      const minutes = s.minutes || 0;
      sessionCount += 1;
      totalMinutes += minutes;
      addTo(minutesByDate, s.date, minutes);
      creditModule(s, minutes);
    } else if (!activeSession) {
      activeSession = s;
    }
  }

  if (activeSession) {
    const startedAt = new Date(activeSession.startedAt);
    activeMinutes = Math.floor(Math.max(0, now - startedAt) / 60000);
    // A session that crossed local midnight is split across the two days.
    const local = zonedParts(now, timezone);
    activeTodayMinutes = activeSession.date === today ? activeMinutes : Math.min(activeMinutes, local.hour * 60 + local.minute);
    addTo(minutesByDate, activeSession.date, activeMinutes - activeTodayMinutes);
    addTo(minutesByDate, today, activeTodayMinutes);
    totalMinutes += activeMinutes;
    creditModule(activeSession, activeMinutes);
  }

  const todayMinutes = minutesByDate.get(today) ?? 0;

  // ── Streak: consecutive days with logged time or a completed topic ───────
  const activeDays = new Set();
  for (const [date, minutes] of minutesByDate) if (minutes > 0) activeDays.add(date);
  for (const t of topics) if (t.completedAt) activeDays.add(dayOf(t.completedAt));

  let cursor = activeDays.has(today) ? today : addDays(today, -1);
  let currentStreak = 0;
  while (activeDays.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  let longestStreak = 0;
  let run = 0;
  let previous = null;
  for (const key of [...activeDays].sort()) {
    run = previous && diffDays(key, previous) === 1 ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    previous = key;
  }

  // ── This week (Monday onwards) ───────────────────────────────────────────
  const weekStart = addDays(today, -((weekday(today) + 6) % 7));
  let weekMinutes = 0;
  for (let d = weekStart; d <= today; d = addDays(d, 1)) {
    weekMinutes += minutesByDate.get(d) ?? 0;
  }

  // ── Daily history for the chart ──────────────────────────────────────────
  const history = [];
  for (let i = historyDays - 1; i >= 0; i -= 1) {
    const d = addDays(today, -i);
    history.push({ date: d, weekday: weekday(d), minutes: minutesByDate.get(d) ?? 0 });
  }

  // ── Topics & modules ─────────────────────────────────────────────────────
  const perModule = moduleStats(snap, { today, minutesByModule });
  const overall = { total: 0, done: 0, inProgress: 0, todo: 0, blocked: 0, percent: 0 };
  for (const m of perModule) {
    overall.total += m.total;
    overall.done += m.done;
    overall.inProgress += m.inProgress;
    overall.todo += m.todo;
    overall.blocked += m.blocked;
  }
  overall.percent = overall.total ? Math.round((overall.done / overall.total) * 100) : 0;

  // "Up next": unfinished topics, overdue module first, then the current one.
  const moduleRank = (m) => (m.state === 'overdue' ? 0 : m.state === 'current' ? 1 : 2);
  const upNextTopics = [];
  const blockedTopics = [];
  for (const m of [...perModule].sort((a, b) => moduleRank(a) - moduleRank(b) || a.order - b.order)) {
    for (const t of snap.topics) {
      if (id(t.module) !== m.id || t.status === 'done') continue;
      (isBlocked(snap, t) ? blockedTopics : upNextTopics).push(t);
    }
  }
  const upNext = [...upNextTopics, ...blockedTopics]
    .slice(0, 5)
    .map((t) => topicDto(t, topicMeta(snap, t)));

  const completedThisWeek = topics
    .filter((t) => t.completedAt && dayOf(t.completedAt) >= weekStart)
    .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
    .map((t) => ({
      id: id(t._id),
      title: t.title,
      moduleTitle: snap.moduleById.get(id(t.module))?.title ?? '',
      completedAt: new Date(t.completedAt).toISOString(),
    }));

  // ── Schedule pace: actual progress vs. a linear expectation ──────────────
  let oldestOpen = null;
  for (const b of blockers) if (!oldestOpen || b.createdAt < oldestOpen) oldestOpen = b.createdAt;

  const planned = snap.modules.filter((m) => m.plannedStart && m.plannedEnd);
  const startDate = settings.startDate || planned[0]?.plannedStart || null;
  const endDate = planned.reduce((latest, m) => (m.plannedEnd > latest ? m.plannedEnd : latest), '');
  const hasSchedule = Boolean(startDate && endDate);

  let schedule = {
    status: 'unplanned',
    startDate: null,
    endDate: null,
    expectedPercent: null,
    weekNumber: null,
    totalWeeks: null,
    dayNumber: null,
    totalDays: null,
    startsInDays: null,
    currentModuleId: null,
  };
  if (hasSchedule) {
    const elapsed = diffDays(today, startDate);
    const totalDays = diffDays(endDate, startDate) + 1;
    const expectedPercent = totalDays > 1 ? clamp(Math.round((elapsed / (totalDays - 1)) * 100), 0, 100) : 100;
    const delta = overall.percent - expectedPercent;
    schedule = {
      status: delta >= 5 ? 'ahead' : delta <= -5 ? 'behind' : 'on-track',
      startDate,
      endDate,
      expectedPercent,
      weekNumber: elapsed >= 0 ? Math.floor(elapsed / 7) + 1 : null,
      totalWeeks: Math.ceil(totalDays / 7),
      dayNumber: elapsed >= 0 ? elapsed + 1 : null,
      totalDays,
      startsInDays: elapsed < 0 ? -elapsed : null,
      currentModuleId: perModule.find((m) => m.state === 'current')?.id ?? null,
    };
  }

  return {
    serverTime: now.toISOString(),
    journeyTitle: settings.journeyTitle,
    overall,
    schedule,
    modules: snap.modules.map((m) => moduleDto(m, perModule.find((s) => s.id === id(m._id)))),
    streak: { current: currentStreak, longest: longestStreak },
    today: { date: today, minutes: todayMinutes, goal, activeMinutes: activeTodayMinutes },
    week: { start: weekStart, end: addDays(weekStart, 6), minutes: weekMinutes, goal: goal * 7 },
    totals: { minutes: totalMinutes, sessions: sessionCount },
    history,
    upNext,
    completedThisWeek,
    activeSession: activeSession
      ? {
          id: id(activeSession._id),
          startedAt: new Date(activeSession.startedAt).toISOString(),
          elapsedMinutes: activeMinutes,
          topicTitle: snap.topicById.get(id(activeSession.topic))?.title ?? null,
        }
      : null,
    blockers: {
      open: blockers.length,
      topicsBlocked: snap.openByTopic.size,
      oldestDays: oldestOpen ? diffDays(today, dayOf(oldestOpen)) : null,
      recent: [...blockers]
        .sort((a, b) => a.createdAt - b.createdAt)
        .slice(0, 5)
        .map((b) => ({
          id: id(b._id),
          title: b.title,
          topicTitle: b.topic ? snap.topicById.get(id(b.topic))?.title ?? null : null,
          daysOpen: diffDays(today, dayOf(b.createdAt)),
        })),
    },
  };
}
