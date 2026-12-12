import mongoose from 'mongoose';

const { Schema } = mongoose;

// An account. Everything else in the database belongs to one of these.
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    // Never returned by queries unless explicitly selected with "+passwordHash"
    passwordHash: { type: String, required: true, select: false },
    // IANA zone used to decide "today", streak days and reminder times
    timezone: { type: String, default: 'UTC' },
  },
  { timestamps: true },
);

export const User = mongoose.model('User', userSchema);
