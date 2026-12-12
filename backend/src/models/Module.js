import mongoose from 'mongoose';

const { Schema } = mongoose;

// A top-level stage of the roadmap (e.g. "Containerization (Docker)").
const moduleSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    slug: { type: String, required: true },
    order: { type: Number, required: true },
    title: { type: String, required: true, trim: true },
    summary: { type: String, default: '' },
    why: { type: String, default: '' },
    plannedWeeks: { type: Number, default: 1, min: 1 },
    // Calendar days ('YYYY-MM-DD'), filled in by applyPlan()
    plannedStart: { type: String, default: null },
    plannedEnd: { type: String, default: null },
  },
  { timestamps: true },
);

// Module slugs only need to be unique within one account
moduleSchema.index({ owner: 1, slug: 1 }, { unique: true });

export const RoadmapModule = mongoose.model('Module', moduleSchema);
