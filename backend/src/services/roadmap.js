import { RoadmapModule } from '../models/Module.js';
import { Topic } from '../models/Topic.js';
import { Settings, DEFAULT_REMINDER } from '../models/Settings.js';
import { config } from '../config/env.js';
import { todayKey } from '../lib/dates.js';
import { applyPlan } from '../services/plan.js';
import { ROADMAP } from '../seed/roadmap.js';

/**
 * Creates the workspace of a new account: its settings and its own copy of the
 * default roadmap. Day 1 of the plan is the day the account is created.
 */
export async function createWorkspace(user) {
  await Settings.create({
    owner: user._id,
    startDate: todayKey(user.timezone),
    reminder: { ...DEFAULT_REMINDER, email: user.email },
  });
  if (config.seedRoadmap) await seedRoadmap(String(user._id));
}

/** Writes the default roadmap for one account. */
export async function seedRoadmap(ownerId) {
  for (const [index, entry] of ROADMAP.entries()) {
    const mod = await RoadmapModule.create({
      owner: ownerId,
      slug: entry.slug,
      order: index + 1,
      title: entry.title,
      summary: entry.summary,
      why: entry.why,
      plannedWeeks: entry.weeks,
    });
    await Topic.create(
      entry.topics.map((topic, i) => ({
        owner: ownerId,
        module: mod._id,
        order: i + 1,
        title: topic.title,
        points: topic.points,
      })),
    );
  }
  await applyPlan({ ownerId });
}
