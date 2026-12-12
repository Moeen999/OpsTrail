const iso = (value) => (value instanceof Date && !Number.isNaN(value.getTime()) ? value.toISOString() : null);

/**
 * Serialisers turn database documents into the plain JSON the frontend consumes.
 * They only ever include fields that are safe to send to the account owner.
 */

export const publicUser = (user) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  timezone: user.timezone || 'UTC',
  createdAt: iso(user.createdAt),
});

export const moduleDto = (m, extra = {}) => ({
  id: String(m._id),
  order: m.order,
  slug: m.slug,
  title: m.title,
  summary: m.summary ?? '',
  why: m.why ?? '',
  plannedWeeks: m.plannedWeeks,
  plannedStart: m.plannedStart || null,
  plannedEnd: m.plannedEnd || null,
  ...extra,
});

export const topicDto = (t, extra = {}) => ({
  id: String(t._id),
  moduleId: String(t.module),
  order: t.order,
  title: t.title,
  points: t.points ?? [],
  status: t.status,
  notes: t.notes ?? '',
  resourceUrl: t.resourceUrl ?? '',
  startedAt: iso(t.startedAt),
  completedAt: iso(t.completedAt),
  ...extra,
});

export const blockerDto = (b, extra = {}) => ({
  id: String(b._id),
  title: b.title,
  description: b.description ?? '',
  status: b.status,
  solution: b.solution ?? '',
  topicId: b.topic ? String(b.topic) : null,
  moduleId: b.module ? String(b.module) : null,
  createdAt: iso(b.createdAt),
  resolvedAt: iso(b.resolvedAt),
  ...extra,
});

export const sessionDto = (s, extra = {}) => ({
  id: String(s._id),
  startedAt: iso(s.startedAt),
  endedAt: iso(s.endedAt),
  minutes: s.minutes ?? 0,
  topicId: s.topic ? String(s.topic) : null,
  note: s.note ?? '',
  source: s.source,
  date: s.date,
  active: !s.endedAt,
  ...extra,
});

export const settingsDto = (s, { emailConfigured = false } = {}) => {
  const r = s.reminder ?? {};
  return {
    journeyTitle: s.journeyTitle,
    startDate: s.startDate || null,
    dailyGoalMinutes: s.dailyGoalMinutes,
    reminder: {
      email: r.email ?? '',
      dailyEnabled: !!r.dailyEnabled,
      dailyTime: r.dailyTime ?? '20:00',
      weeklyEnabled: !!r.weeklyEnabled,
      weeklyDay: r.weeklyDay ?? 0,
      weeklyTime: r.weeklyTime ?? '18:00',
    },
    emailConfigured,
  };
};
