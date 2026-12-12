import { RoadmapModule } from '../models/Module.js';
import { Topic } from '../models/Topic.js';
import { Blocker } from '../models/Blocker.js';
import { Session } from '../models/Session.js';
import { getSettings } from '../models/Settings.js';
import { todayKey } from '../lib/dates.js';

const id = (value) => String(value);

/**
 * Loads everything one account needs in a single go and builds lookup indexes.
 * Each person's data is tiny, so one snapshot serves every endpoint and keeps
 * derived values consistent.
 *
 * @param {string} ownerId
 * @param {{ timezone?: string }} [options]  Owner's zone, used to decide "today".
 */
export async function loadSnapshot(ownerId, { timezone = 'UTC' } = {}) {
  const [settings, modules, topics, blockers, sessions] = await Promise.all([
    getSettings(ownerId),
    RoadmapModule.find({ owner: ownerId }).sort({ order: 1 }).lean(),
    Topic.find({ owner: ownerId }).lean(),
    Blocker.find({ owner: ownerId, status: 'open' }).lean(),
    Session.find({ owner: ownerId }).sort({ startedAt: -1 }).lean(),
  ]);

  const moduleById = new Map(modules.map((m) => [id(m._id), m]));
  const topicById = new Map(topics.map((t) => [id(t._id), t]));

  const moduleOrder = (t) => moduleById.get(id(t.module))?.order ?? Number.MAX_SAFE_INTEGER;
  topics.sort((a, b) => moduleOrder(a) - moduleOrder(b) || a.order - b.order);

  const openByTopic = new Map();
  for (const b of blockers) {
    if (b.topic) openByTopic.set(id(b.topic), (openByTopic.get(id(b.topic)) ?? 0) + 1);
  }

  const minutesByTopic = new Map();
  const minutesByModule = new Map();
  for (const s of sessions) {
    if (!s.topic || !s.endedAt) continue;
    const minutes = s.minutes || 0;
    minutesByTopic.set(id(s.topic), (minutesByTopic.get(id(s.topic)) ?? 0) + minutes);
    const moduleId = topicById.get(id(s.topic))?.module;
    if (moduleId) minutesByModule.set(id(moduleId), (minutesByModule.get(id(moduleId)) ?? 0) + minutes);
  }

  return {
    settings,
    modules,
    topics,
    blockers,
    sessions,
    moduleById,
    topicById,
    openByTopic,
    minutesByTopic,
    minutesByModule,
    todayKey: todayKey(timezone),
    timezone,
  };
}

/** A topic is blocked when it is not done and has at least one open blocker. */
export function isBlocked(snap, topic) {
  return topic.status !== 'done' && (snap.openByTopic.get(id(topic._id)) ?? 0) > 0;
}

/** Extra fields attached to every topic in API responses. */
export function topicMeta(snap, topic) {
  const openBlockers = snap.openByTopic.get(id(topic._id)) ?? 0;
  return {
    moduleTitle: snap.moduleById.get(id(topic.module))?.title ?? 'Unknown module',
    openBlockers,
    blocked: topic.status !== 'done' && openBlockers > 0,
    minutes: snap.minutesByTopic.get(id(topic._id)) ?? 0,
  };
}

/** Names for the topic / module a blocker or session points at (either may be null). */
export function resolveRef(snap, doc) {
  const topic = doc.topic ? snap.topicById.get(id(doc.topic)) : undefined;
  const module = topic
    ? snap.moduleById.get(id(topic.module))
    : doc.module
      ? snap.moduleById.get(id(doc.module))
      : undefined;
  return {
    topicTitle: topic?.title ?? null,
    moduleId: module ? id(module._id) : null,
    moduleTitle: module?.title ?? null,
  };
}

/** Where a module stands relative to a calendar day: upcoming, current, overdue, done… */
export function moduleState(mod, { done = 0, total = 0, today = todayKey('UTC') } = {}) {
  if (total > 0 && done === total) return 'done';
  if (!mod.plannedStart || !mod.plannedEnd) return 'unplanned';
  if (today < mod.plannedStart) return 'upcoming';
  if (today > mod.plannedEnd) return 'overdue';
  return 'current';
}

/** Per-module counts, in module order. `inProgress`/`todo` exclude blocked topics. */
export function moduleStats(snap, { today = snap.todayKey, minutesByModule = snap.minutesByModule } = {}) {
  return snap.modules.map((m) => {
    const topics = snap.topics.filter((t) => id(t.module) === id(m._id));
    const done = topics.filter((t) => t.status === 'done').length;
    const blocked = topics.filter((t) => isBlocked(snap, t)).length;
    const inProgress = topics.filter((t) => t.status === 'in-progress' && !isBlocked(snap, t)).length;
    return {
      id: id(m._id),
      order: m.order,
      total: topics.length,
      done,
      inProgress,
      todo: topics.length - done - blocked - inProgress,
      blocked,
      percent: topics.length ? Math.round((done / topics.length) * 100) : 0,
      state: moduleState(m, { done, total: topics.length, today }),
      minutes: minutesByModule.get(id(m._id)) ?? 0,
    };
  });
}
