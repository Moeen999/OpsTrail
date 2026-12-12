import { Router } from 'express';
import { z } from 'zod';
import { Topic } from '../models/Topic.js';
import { Blocker } from '../models/Blocker.js';
import { validate, textField, optionalText, patchableText, optionalId, patchableId } from '../lib/validate.js';
import { HttpError, asyncHandler } from '../lib/errors.js';
import { blockerDto } from '../lib/dto.js';
import { notifyChange } from '../lib/events.js';
import { loadSnapshot, resolveRef } from '../services/snapshot.js';

const router = Router();

async function respond(res, status, ownerId, blocker) {
  const snap = await loadSnapshot(ownerId);
  res.status(status).json(blockerDto(blocker, resolveRef(snap, blocker)));
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const status = ['open', 'resolved', 'all'].includes(String(req.query.status)) ? String(req.query.status) : 'open';
    const filter = { owner, ...(status === 'all' ? {} : { status }) };
    // Oldest open blockers first — they have been waiting the longest.
    const sort = status === 'resolved' ? { resolvedAt: -1 } : { createdAt: 1 };
    const [blockers, snap] = await Promise.all([Blocker.find(filter).sort(sort).lean(), loadSnapshot(owner)]);
    res.json(blockers.map((b) => blockerDto(b, resolveRef(snap, b))));
  }),
);

router.post(
  '/',
  validate(
    z.object({
      title: textField(120, 'Title'),
      description: optionalText(2000),
      topicId: optionalId,
      moduleId: optionalId,
    }),
  ),
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const { title, description, topicId, moduleId } = req.body;
    let moduleRef = moduleId || null;
    if (topicId) {
      const topic = await Topic.findOne({ _id: topicId, owner });
      if (!topic) throw new HttpError(404, 'Topic not found');
      moduleRef = topic.module;
    }
    const blocker = await Blocker.create({
      owner,
      title,
      description,
      topic: topicId || null,
      module: moduleRef,
      status: 'open',
    });
    notifyChange('blocker', owner);
    await respond(res, 201, owner, blocker);
  }),
);

router.patch(
  '/:id',
  validate(
    z.object({
      title: textField(120, 'Title').optional(),
      description: patchableText(2000),
      solution: patchableText(2000),
      status: z.enum(['open', 'resolved']).optional(),
      topicId: patchableId,
    }),
  ),
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const blocker = await Blocker.findOne({ _id: req.params.id, owner });
    if (!blocker) throw new HttpError(404, 'Blocker not found');

    const { status, topicId, ...rest } = req.body;
    Object.assign(blocker, rest);

    if (topicId !== undefined) {
      if (topicId) {
        const topic = await Topic.findOne({ _id: topicId, owner });
        if (!topic) throw new HttpError(404, 'Topic not found');
        blocker.topic = topic._id;
        blocker.module = topic.module;
      } else {
        blocker.topic = null;
      }
    }

    if (status && status !== blocker.status) {
      blocker.status = status;
      blocker.resolvedAt = status === 'resolved' ? new Date() : null;
    }
    await blocker.save();

    notifyChange('blocker', owner);
    await respond(res, 200, owner, blocker);
  }),
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const blocker = await Blocker.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!blocker) throw new HttpError(404, 'Blocker not found');
    notifyChange('blocker', req.user._id);
    res.json({ ok: true });
  }),
);

export default router;
