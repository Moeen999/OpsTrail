import { Router } from 'express';
import { z } from 'zod';
import { Topic } from '../models/Topic.js';
import { Session } from '../models/Session.js';
import { validate, optionalText, patchableText, optionalId, patchableId, dateKeyField } from '../lib/validate.js';
import { HttpError, asyncHandler } from '../lib/errors.js';
import { sessionDto } from '../lib/dto.js';
import { notifyChange } from '../lib/events.js';
import { loadSnapshot, resolveRef } from '../services/snapshot.js';
import { isValidDateKey, keyToDate, todayKey } from '../lib/dates.js';

const router = Router();

async function respond(res, status, ownerId, session) {
  const snap = await loadSnapshot(ownerId);
  res.status(status).json(sessionDto(session, resolveRef(snap, session)));
}

// The day a manually logged entry falls on may be anything up to today.
const assertNotFuture = (dateKey, today) => {
  if (!isValidDateKey(dateKey)) throw new HttpError(400, 'Invalid date (expected a real YYYY-MM-DD date)');
  if (dateKey > today) throw new HttpError(400, 'The date cannot be in the future');
};

/** Start instant for a manually logged entry: "minutes ago" today, else an unused placeholder. */
function startFor(dateKey, minutes, today) {
  const now = new Date();
  return dateKey === today ? new Date(now.getTime() - minutes * 60000) : keyToDate(dateKey);
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 100, 1), 500);
    const snap = await loadSnapshot(req.user._id);
    const active = snap.sessions.find((s) => !s.endedAt) ?? null;
    const items = snap.sessions.filter((s) => s.endedAt).slice(0, limit);
    res.json({
      active: active ? sessionDto(active, resolveRef(snap, active)) : null,
      items: items.map((s) => sessionDto(s, resolveRef(snap, s))),
    });
  }),
);

// Start the live timer. Only one session can run per account.
router.post(
  '/start',
  validate(z.object({ topicId: optionalId, note: optionalText(1000) })),
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const today = todayKey(req.user.timezone);
    const existing = await Session.findOne({ owner, endedAt: null });
    if (existing) throw new HttpError(409, 'A session is already running');

    let topic = null;
    if (req.body.topicId) {
      topic = await Topic.findOne({ _id: req.body.topicId, owner });
      if (!topic) throw new HttpError(404, 'Topic not found');
    }

    const startedAt = new Date();
    const session = await Session.create({
      owner,
      startedAt,
      date: today,
      topic: topic?._id ?? null,
      note: req.body.note,
      source: 'timer',
    });
    // Studying a topic for the first time moves it out of "to do".
    if (topic?.status === 'todo') {
      topic.status = 'in-progress';
      topic.startedAt = startedAt;
      await topic.save();
    }

    notifyChange('session', owner);
    notifyChange('topic', owner);
    await respond(res, 201, owner, session);
  }),
);

// Stop the live timer and record the elapsed time.
router.post(
  '/:id/stop',
  validate(z.object({ minutes: z.number().int().min(1).max(1440).optional(), note: patchableText(1000) })),
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const session = await Session.findOne({ _id: req.params.id, owner });
    if (!session) throw new HttpError(404, 'Session not found');
    if (session.endedAt) throw new HttpError(409, 'This session has already finished');

    const endedAt = new Date();
    const elapsedMinutes = Math.round((endedAt - session.startedAt) / 60000);
    session.endedAt = endedAt;
    session.minutes = req.body.minutes ?? Math.max(1, elapsedMinutes);
    if (req.body.note !== undefined) session.note = req.body.note;
    await session.save();

    notifyChange('session', owner);
    await respond(res, 200, owner, session);
  }),
);

// Log time by hand (for study done away from the app).
router.post(
  '/',
  validate(
    z.object({
      date: dateKeyField(),
      minutes: z.number().int().min(1).max(1440),
      topicId: optionalId,
      note: optionalText(1000),
    }),
  ),
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const today = todayKey(req.user.timezone);
    const { date, minutes, topicId, note } = req.body;
    assertNotFuture(date, today);

    let topic = null;
    if (topicId) {
      topic = await Topic.findOne({ _id: topicId, owner });
      if (!topic) throw new HttpError(404, 'Topic not found');
    }

    const startedAt = startFor(date, minutes, today);
    const session = await Session.create({
      owner,
      startedAt,
      endedAt: new Date(startedAt.getTime() + minutes * 60000),
      minutes,
      date,
      topic: topic?._id ?? null,
      note,
      source: 'manual',
    });

    notifyChange('session', owner);
    await respond(res, 201, owner, session);
  }),
);

router.patch(
  '/:id',
  validate(
    z.object({
      minutes: z.number().int().min(0).max(1440).optional(),
      date: dateKeyField().optional(),
      topicId: patchableId,
      note: patchableText(1000),
    }),
  ),
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const today = todayKey(req.user.timezone);
    const session = await Session.findOne({ _id: req.params.id, owner });
    if (!session) throw new HttpError(404, 'Session not found');
    if (!session.endedAt) throw new HttpError(409, 'Stop the session before editing it');

    const { minutes, date, topicId, note } = req.body;
    const nextDate = date ?? session.date;
    assertNotFuture(nextDate, today);

    const nextMinutes = minutes ?? session.minutes;
    const sameDay = nextDate === session.date;
    // Keep a timed session's real start when only the duration is corrected.
    session.startedAt = sameDay && session.source === 'timer' ? session.startedAt : startFor(nextDate, nextMinutes, today);
    session.endedAt = new Date(session.startedAt.getTime() + nextMinutes * 60000);
    session.date = nextDate;
    session.minutes = nextMinutes;
    if (topicId !== undefined) session.topic = topicId || null;
    if (note !== undefined) session.note = note;
    await session.save();

    notifyChange('session', owner);
    await respond(res, 200, owner, session);
  }),
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const session = await Session.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!session) throw new HttpError(404, 'Session not found');
    notifyChange('session', req.user._id);
    res.json({ ok: true });
  }),
);

export default router;
