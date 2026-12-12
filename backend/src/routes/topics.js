import { Router } from 'express';
import { z } from 'zod';
import { RoadmapModule } from '../models/Module.js';
import { Topic } from '../models/Topic.js';
import { Blocker } from '../models/Blocker.js';
import { Session } from '../models/Session.js';
import { validate, textField, optionalText, patchableText, idField } from '../lib/validate.js';
import { HttpError, asyncHandler } from '../lib/errors.js';
import { topicDto } from '../lib/dto.js';
import { notifyChange } from '../lib/events.js';
import { loadSnapshot, topicMeta } from '../services/snapshot.js';

const router = Router();

const POINTS = z.array(z.string().trim().max(200)).max(30);

async function respond(res, status, ownerId, topic) {
  const snap = await loadSnapshot(ownerId);
  res.status(status).json(topicDto(topic, topicMeta(snap, topic)));
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const moduleId = typeof req.query.moduleId === 'string' ? req.query.moduleId : undefined;
    const snap = await loadSnapshot(req.user._id);
    const topics = moduleId ? snap.topics.filter((t) => String(t.module) === moduleId) : snap.topics;
    res.json(topics.map((t) => topicDto(t, topicMeta(snap, t))));
  }),
);

router.post(
  '/',
  validate(
    z.object({
      moduleId: idField('module'),
      title: textField(120, 'Title'),
      points: POINTS.default([]),
      resourceUrl: optionalText(500),
    }),
  ),
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const mod = await RoadmapModule.findOne({ _id: req.body.moduleId, owner });
    if (!mod) throw new HttpError(404, 'Module not found');
    const last = await Topic.findOne({ owner, module: mod._id }).sort({ order: -1 });
    const topic = await Topic.create({
      owner,
      module: mod._id,
      order: (last?.order ?? 0) + 1,
      title: req.body.title,
      points: req.body.points,
      resourceUrl: req.body.resourceUrl,
    });
    notifyChange('topic', owner);
    await respond(res, 201, owner, topic);
  }),
);

router.patch(
  '/:id',
  validate(
    z.object({
      title: textField(120, 'Title').optional(),
      points: POINTS.optional(),
      status: z.enum(['todo', 'in-progress', 'done']).optional(),
      notes: patchableText(5000),
      resourceUrl: patchableText(500),
    }),
  ),
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const topic = await Topic.findOne({ _id: req.params.id, owner });
    if (!topic) throw new HttpError(404, 'Topic not found');

    const { status, ...rest } = req.body;
    Object.assign(topic, rest);

    if (status && status !== topic.status) {
      if (status === 'done') topic.completedAt = new Date();
      else topic.completedAt = null;
      if (status !== 'todo' && !topic.startedAt) topic.startedAt = new Date();
      topic.status = status;
    }
    await topic.save();

    notifyChange('topic', owner);
    await respond(res, 200, owner, topic);
  }),
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const topic = await Topic.findOne({ _id: req.params.id, owner });
    if (!topic) throw new HttpError(404, 'Topic not found');
    await Blocker.deleteMany({ owner, topic: topic._id });
    await Session.updateMany({ owner, topic: topic._id }, { $set: { topic: null } });
    await topic.deleteOne();

    notifyChange('topic', owner);
    notifyChange('blocker', owner);
    notifyChange('session', owner);
    res.json({ ok: true });
  }),
);

export default router;
