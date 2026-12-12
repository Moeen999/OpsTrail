import { Router } from 'express';
import { z } from 'zod';
import { RoadmapModule } from '../models/Module.js';
import { Topic } from '../models/Topic.js';
import { Blocker } from '../models/Blocker.js';
import { Session } from '../models/Session.js';
import { validate, textField, optionalText, patchableText, idField, dateKeyField } from '../lib/validate.js';
import { HttpError, asyncHandler } from '../lib/errors.js';
import { moduleDto } from '../lib/dto.js';
import { notifyChange } from '../lib/events.js';
import { uniqueSlug } from '../lib/slug.js';
import { isValidDateKey } from '../lib/dates.js';
import { loadSnapshot, moduleStats } from '../services/snapshot.js';
import { applyPlan } from '../services/plan.js';

const router = Router();

async function listModules(ownerId) {
  const snap = await loadSnapshot(ownerId);
  const stats = moduleStats(snap);
  return snap.modules.map((m) => moduleDto(m, stats.find((s) => s.id === String(m._id))));
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await listModules(req.user._id));
  }),
);

router.post(
  '/',
  validate(
    z.object({
      title: textField(120, 'Title'),
      summary: optionalText(400),
      plannedWeeks: z.number().int().min(1).max(52).default(1),
    }),
  ),
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const last = await RoadmapModule.findOne({ owner }).sort({ order: -1 });
    const mod = await RoadmapModule.create({
      owner,
      slug: await uniqueSlug(req.body.title, owner),
      order: (last?.order ?? 0) + 1,
      title: req.body.title,
      summary: req.body.summary,
      plannedWeeks: req.body.plannedWeeks,
    });
    await applyPlan({ ownerId: owner });
    notifyChange('module', owner);
    res.status(201).json(moduleDto(mod));
  }),
);

// Replace the schedule: optionally a new start date and new week budgets.
router.put(
  '/plan',
  validate(
    z.object({
      startDate: dateKeyField('start date').optional(),
      weeks: z.record(idField('module id'), z.number().int().min(1).max(52)).optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    if (req.body.startDate && !isValidDateKey(req.body.startDate)) {
      throw new HttpError(400, 'Invalid start date (expected a real YYYY-MM-DD date)');
    }
    const plan = await applyPlan({ ownerId: owner, ...req.body });
    notifyChange('module', owner);
    notifyChange('settings', owner);
    res.json({ startDate: plan.startDate, endDate: plan.endDate, modules: await listModules(owner) });
  }),
);

router.patch(
  '/:id',
  validate(
    z.object({
      title: textField(120, 'Title').optional(),
      summary: patchableText(400),
      why: patchableText(400),
      // Changing a week budget re-flows every later module
      plannedWeeks: z.number().int().min(1).max(52).optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const mod = await RoadmapModule.findOneAndUpdate({ _id: req.params.id, owner }, { $set: req.body }, { new: true });
    if (!mod) throw new HttpError(404, 'Module not found');
    if (req.body.plannedWeeks !== undefined) await applyPlan({ ownerId: owner });
    notifyChange('module', owner);
    res.json(moduleDto(mod));
  }),
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const mod = await RoadmapModule.findOne({ _id: req.params.id, owner });
    if (!mod) throw new HttpError(404, 'Module not found');

    const topicIds = (await Topic.find({ owner, module: mod._id }, { _id: 1 })).map((t) => t._id);
    await Blocker.deleteMany({ owner, topic: { $in: topicIds } });
    await Blocker.updateMany({ owner, module: mod._id }, { $set: { module: null } });
    await Session.updateMany({ owner, topic: { $in: topicIds } }, { $set: { topic: null } });
    await Topic.deleteMany({ owner, module: mod._id });
    await mod.deleteOne();

    notifyChange('module', owner);
    notifyChange('blocker', owner);
    notifyChange('session', owner);
    res.json({ ok: true });
  }),
);

export default router;
