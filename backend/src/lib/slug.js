import { RoadmapModule } from '../models/Module.js';

/** URL-friendly, unique-within-the-account version of a module title. */
export async function uniqueSlug(title, ownerId) {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'module';
  let slug = base;
  let n = 2;
  while (await RoadmapModule.exists({ owner: ownerId, slug })) slug = `${base}-${n++}`;
  return slug;
}
