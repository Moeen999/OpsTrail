import { Router } from 'express';
import { z } from 'zod';
import { validate, textField, dateKeyField, timeField } from '../lib/validate.js';
import { HttpError, asyncHandler } from '../lib/errors.js';
import { settingsDto } from '../lib/dto.js';
import { notifyChange } from '../lib/events.js';
import { getSettings } from '../models/Settings.js';
import { emailConfigured } from '../config/env.js';
import { applyPlan } from '../services/plan.js';
import { isValidDateKey } from '../lib/dates.js';

const router = Router();

// Empty string is allowed: it just means "no reminder address yet".
const EMAIL_OR_EMPTY = /^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const settingsSchema = z.object({
  journeyTitle: textField(80, 'Journey title'),
  startDate: dateKeyField('start date').nullable(),
  dailyGoalMinutes: z.number().int().min(10).max(1440),
  reminder: z.object({
    email: z.string().trim().max(120).regex(EMAIL_OR_EMPTY, 'Enter a valid email address'),
    dailyEnabled: z.boolean(),
    dailyTime: timeField('daily reminder time'),
    weeklyEnabled: z.boolean(),
    weeklyDay: z.number().int().min(0).max(6),
    weeklyTime: timeField('weekly summary time'),
  }),
});

const present = (settings) => settingsDto(settings, { emailConfigured: emailConfigured() });

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(present(await getSettings(req.user._id)));
  }),
);

router.put(
  '/',
  validate(settingsSchema),
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const settings = await getSettings(owner);
    const { startDate, journeyTitle, dailyGoalMinutes, reminder } = req.body;

    if (startDate !== null && !isValidDateKey(startDate)) {
      throw new HttpError(400, 'Invalid start date (expected a real YYYY-MM-DD date)');
    }
    const startChanged = startDate !== (settings.startDate || null);

    settings.journeyTitle = journeyTitle;
    settings.dailyGoalMinutes = dailyGoalMinutes;
    for (const [key, value] of Object.entries(reminder)) settings.reminder[key] = value;
    if (startChanged) settings.startDate = startDate;
    await settings.save();

    // A new day 1 re-lays the whole schedule.
    if (startChanged) await applyPlan({ ownerId: owner });

    notifyChange(startChanged ? 'module' : 'settings', owner);
    res.json(present(settings));
  }),
);

export default router;
