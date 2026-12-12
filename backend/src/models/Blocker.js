import mongoose from 'mongoose';

const { Schema } = mongoose;

// Something stopping progress on a topic or module, plus how it was solved.
const blockerSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    topic: { type: Schema.Types.ObjectId, ref: 'Topic', default: null },
    module: { type: Schema.Types.ObjectId, ref: 'Module', default: null },
    status: { type: String, enum: ['open', 'resolved'], default: 'open' },
    solution: { type: String, default: '' },
    resolvedAt: Date,
  },
  { timestamps: true },
);

export const Blocker = mongoose.model('Blocker', blockerSchema);
