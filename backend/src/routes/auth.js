import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { RoadmapModule } from '../models/Module.js';
import { Topic } from '../models/Topic.js';
import { Blocker } from '../models/Blocker.js';
import { Session } from '../models/Session.js';
import { Settings } from '../models/Settings.js';
import { config } from '../config/env.js';
import { validate, textField } from '../lib/validate.js';
import { HttpError, asyncHandler } from '../lib/errors.js';
import { hashPassword, verifyPassword, DUMMY_HASH } from '../lib/password.js';
import { signToken } from '../lib/tokens.js';
import { resolveTimeZone } from '../lib/dates.js';
import { publicUser } from '../lib/dto.js';
import { requireAuth, authLimiter } from '../lib/auth.js';
import { createWorkspace } from '../services/roadmap.js';

const router = Router();

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const emailField = z.string().trim().toLowerCase().max(120).regex(EMAIL, 'Enter a valid email address');
const passwordField = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be 128 characters or fewer');

const registerSchema = z.object({
  name: textField(60, 'Name'),
  email: emailField,
  password: passwordField,
  // Sent by the browser so "today" and reminders follow the person's own clock
  timezone: z.string().trim().max(64, 'Unknown time zone').optional(),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(120),
  password: z.string().max(128),
});

const profileSchema = z
  .object({
    name: textField(60, 'Name').optional(),
    email: emailField.optional(),
    timezone: z.string().trim().max(64, 'Unknown time zone').optional(),
    currentPassword: z.string().max(128).optional(),
    newPassword: passwordField.optional(),
  })
  .refine((body) => !body.newPassword || body.currentPassword, {
    message: 'Enter your current password to set a new one',
    path: ['currentPassword'],
  });

async function signInResponse(res, status, user) {
  const token = signToken(String(user._id), { secret: config.jwtSecret, ttlSeconds: config.tokenTtlSeconds });
  res.status(status).json({ token, user: publicUser(user) });
}

// ── Public ──────────────────────────────────────────────────────────────────

router.post(
  '/register',
  authLimiter(),
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password, timezone } = req.body;
    if (await User.exists({ email })) {
      throw new HttpError(409, 'An account with this email already exists. Try signing in.');
    }
    const user = await User.create({
      name,
      email,
      passwordHash: await hashPassword(password),
      timezone: (timezone && resolveTimeZone(timezone)) || 'UTC',
    });
    await createWorkspace(user);
    await signInResponse(res, 201, user);
  }),
);

router.post(
  '/login',
  authLimiter(),
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email }).select('+passwordHash');
    // Always run the hash, even for unknown emails, so timing reveals nothing.
    const correct = await verifyPassword(req.body.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !correct) throw new HttpError(401, 'Incorrect email or password.');
    await signInResponse(res, 200, user);
  }),
);

// ── Signed-in account ───────────────────────────────────────────────────────

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(publicUser(req.user));
  }),
);

router.patch(
  '/profile',
  requireAuth,
  validate(profileSchema),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id).select('+passwordHash');
    const { name, email, timezone, currentPassword, newPassword } = req.body;

    // Email and password are the keys to the account: changing them needs the current password.
    const emailChanged = email !== undefined && email !== user.email;
    if (emailChanged || newPassword) {
      if (!currentPassword) {
        throw new HttpError(400, 'Enter your current password to change your email or password.');
      }
      if (!(await verifyPassword(currentPassword, user.passwordHash))) {
        throw new HttpError(400, 'Your current password is incorrect.');
      }
    }
    if (emailChanged && (await User.exists({ email }))) {
      throw new HttpError(409, 'That email is already used by another account.');
    }
    if (timezone !== undefined && !resolveTimeZone(timezone)) {
      throw new HttpError(400, 'Unknown time zone');
    }

    if (name !== undefined) user.name = name;
    if (emailChanged) user.email = email;
    if (timezone !== undefined) user.timezone = timezone.trim();
    if (newPassword) user.passwordHash = await hashPassword(newPassword);
    await user.save();

    res.json(publicUser(user));
  }),
);

// Permanently removes the account and everything that belongs to it.
router.delete(
  '/account',
  requireAuth,
  validate(z.object({ password: z.string().min(1, 'Password is required').max(128) })),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!(await verifyPassword(req.body.password, user.passwordHash))) {
      throw new HttpError(400, 'Incorrect password. Your account was not deleted.');
    }
    const owner = user._id;
    await Promise.all([
      Topic.deleteMany({ owner }),
      Blocker.deleteMany({ owner }),
      Session.deleteMany({ owner }),
      Settings.deleteMany({ owner }),
      RoadmapModule.deleteMany({ owner }),
    ]);
    await user.deleteOne();
    res.json({ ok: true });
  }),
);

export default router;
