import { RoadmapModule } from '../models/Module.js';
import { getSettings } from '../models/Settings.js';
import { HttpError } from '../lib/errors.js';
import { addDays, isValidDateKey, todayKey } from '../lib/dates.js';

/**
 * Lays an account's modules out one after another, starting at the journey
 * start date. Each module gets `plannedWeeks` weeks; the next one starts the
 * day after.
 *
 * @param {object}  options
 * @param {string}  options.ownerId
 * @param {string}  [options.startDate]  New journey start date (YYYY-MM-DD).
 * @param {Record<string, number>} [options.weeks]  moduleId -> new week budget.
 */
export async function applyPlan({ ownerId, startDate, weeks = {} }) {
  const settings = await getSettings(ownerId);

  if (startDate !== undefined) {
    if (!isValidDateKey(startDate)) throw new HttpError(400, 'Invalid start date (expected a real YYYY-MM-DD date)');
    settings.startDate = startDate;
    await settings.save();
  }

  const modules = await RoadmapModule.find({ owner: ownerId }).sort({ order: 1 });
  for (const mod of modules) {
    const budget = weeks[String(mod._id)];
    if (budget !== undefined) mod.plannedWeeks = budget;
  }

  const start = settings.startDate || todayKey('UTC');
  let cursor = start;
  let lastEnd = start;
  for (const mod of modules) {
    mod.plannedStart = cursor;
    mod.plannedEnd = addDays(cursor, mod.plannedWeeks * 7 - 1);
    lastEnd = mod.plannedEnd;
    cursor = addDays(mod.plannedEnd, 1);
    await mod.save();
  }

  return { startDate: start, endDate: lastEnd, modules };
}
