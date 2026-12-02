import mongoose from 'mongoose';

const SpeciesSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    botanicalName: { type: String, required: true, trim: true },
    englishName: { type: String, required: true, trim: true },
    marathiName: { type: String, required: true, trim: true },
    family: { type: String, required: true, trim: true },
    collectionMonths: {
      type: [Number],
      default: [],
      validate: {
        validator: (arr) => arr.every((m) => m >= 1 && m <= 12),
        message: 'Collection months must be between 1 and 12.',
      },
    },
    isShortViability: { type: Boolean, default: false },
    notes: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

SpeciesSchema.index({ botanicalName: 'text', englishName: 'text', marathiName: 'text', code: 'text' });

export default mongoose.models.Species || mongoose.model('Species', SpeciesSchema);
