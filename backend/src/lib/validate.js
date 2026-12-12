import { z } from 'zod';

const OBJECT_ID = /^[0-9a-f]{24}$/i;
export const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;

const idShape = z.string().regex(OBJECT_ID, 'Invalid id');

/** Required, trimmed string with a maximum length. */
export const textField = (max, label = 'This field') =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`);

/** Optional string that defaults to '' (used on create endpoints). */
export const optionalText = (max) => z.string().trim().max(max, `Must be ${max} characters or fewer`).default('');

/** Optional string with no default: missing stays missing (used on update endpoints). */
export const patchableText = (max) => z.string().trim().max(max, `Must be ${max} characters or fewer`).optional();

/** A MongoDB ObjectId string. */
export const idField = (label = 'id') => idShape;

/** Optional reference for create endpoints: missing or '' both arrive as ''. */
export const optionalId = idShape.optional().or(z.literal('')).default('');

/** Optional reference for update endpoints: undefined means "leave unchanged". */
export const patchableId = idShape.optional().or(z.literal(''));

export const dateKeyField = (label = 'date') => z.string().regex(DATE_KEY, `Invalid ${label} (expected YYYY-MM-DD)`);

export const timeField = (label = 'time') => z.string().regex(TIME_OF_DAY, `Invalid ${label} (expected HH:mm)`);

/**
 * Validates one part of the request (body by default) with a zod schema.
 * Unknown keys are stripped, so clients can never write fields they should not.
 */
export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const issue = result.error.issues[0];
      return res.status(400).json({
        message: issue ? `${issue.path.join('.') || 'value'}: ${issue.message}` : 'Invalid request',
        issues: result.error.issues.map(({ path, message }) => ({ path, message })),
      });
    }
    req[source] = result.data;
    next();
  };
}
