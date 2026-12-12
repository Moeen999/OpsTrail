import mongoose from 'mongoose';

const { Schema } = mongoose;

// One settings document per account.
const settingsSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    journeyTitle: { type: String, default: 'DevOps Engineering Trail', trim: true },
    // Day 1 of the plan as a calendar day ('YYYY-MM-DD')
    startDate: { type: String, default: null },
    dailyGoalMinutes: { type: Number, default: 120, min: 10, max: 1440 },
    reminder: {
      email: { type: String, default: '' },
      dailyEnabled: { type: Boolean, default: true },
      dailyTime: { type: String, default: '20:00' },
      weeklyEnabled: { type: Boolean, default: true },
      // 0 = Sunday ... 6 = Saturday
      weeklyDay: { type: Number, default: 0, min: 0, max: 6 },
      weeklyTime: { type: String, default: '18:00' },
    },
    // Bookkeeping so a reminder is never sent twice
    lastDailyReminder: { type: String, default: '' },
    lastWeeklySummary: { type: String, default: '' },
  },
  { timestamps: true, minimize: false },
);

export const Settings = mongoose.model('Settings', settingsSchema);

export const DEFAULT_REMINDER = {
  email: '',
  dailyEnabled: true,
  dailyTime: '20:00',
  weeklyEnabled: true,
  weeklyDay: 0,
  weeklyTime: '18:00',
};

/** Returns an account's settings, creating them if they are missing. */
export async function getSettings(ownerId) {
  let doc = await Settings.findOne({ owner: ownerId });
  if (!doc) doc = await Settings.create({ owner: ownerId, reminder: { ...DEFAULT_REMINDER } });
  return doc;
}
