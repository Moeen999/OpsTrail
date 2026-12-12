import mongoose from 'mongoose';

const { Schema } = mongoose;

// Something to learn inside a module. "Blocked" is not stored: a topic is
// blocked whenever it has an open blocker pointing at it.
const topicSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    module: { type: Schema.Types.ObjectId, ref: 'Module', required: true, index: true },
    order: { type: Number, required: true },
    title: { type: String, required: true, trim: true },
    // Sub-points that make up the topic
    points: { type: [String], default: [] },
    status: { type: String, enum: ['todo', 'in-progress', 'done'], default: 'todo' },
    notes: { type: String, default: '' },
    // Link or folder path of the lecture material
    resourceUrl: { type: String, default: '' },
    startedAt: Date,
    completedAt: Date,
  },
  { timestamps: true },
);

export const Topic = mongoose.model('Topic', topicSchema);
