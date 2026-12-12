import mongoose from 'mongoose';

const { Schema } = mongoose;

// One learning session. `endedAt` is null while the timer is running, so an
// in-progress session survives a page refresh or a server restart.
const sessionSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    startedAt: { type: Date, required: true },
    endedAt: { type: Date, default: null },
    minutes: { type: Number, default: 0, min: 0 },
    topic: { type: Schema.Types.ObjectId, ref: 'Topic', default: null },
    note: { type: String, default: '', trim: true },
    source: { type: String, enum: ['timer', 'manual'], default: 'timer' },
    // Calendar day (YYYY-MM-DD) the session counts towards, in the owner's zone
    date: { type: String, required: true },
  },
  { timestamps: true },
);

// One running session per account, and fast "sessions of a day" lookups
sessionSchema.index({ owner: 1, endedAt: 1 });
sessionSchema.index({ owner: 1, date: 1 });

export const Session = mongoose.model('Session', sessionSchema);
