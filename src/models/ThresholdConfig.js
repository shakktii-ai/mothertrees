import mongoose from 'mongoose';
import { DEFAULT_THRESHOLDS } from '../lib/constants.js';

export { DEFAULT_THRESHOLDS };

const ThresholdConfigSchema = new mongoose.Schema(
  {
    scope: { type: String, enum: ['STATE_DEFAULT', 'DISTRICT'], required: true },
    districtName: { type: String, trim: true, default: '' },
    plusTreeMinScore: { type: Number, default: 70, min: 0, max: 100 },
    candidateMinScore: { type: Number, default: 55, min: 0, max: 100 },
    heightSuperiorityPct: { type: Number, default: 20, min: 1, max: 200 },
    gbhSuperiorityPct: { type: Number, default: 30, min: 1, max: 200 },
    minSameSpeciesSpacingM: { type: Number, default: 100, min: 1 },
    comparisonRadiusM: { type: Number, default: 50, min: 5 },
    minComparisonTrees: { type: Number, default: 3, min: 1, max: 10 },
    remindBeforeSeasonDays: { type: Number, default: 30, min: 1 },
    missedSeasonVisibilityDays: { type: Number, default: 60, min: 1 },
    shortViabilityMaxDays: { type: Number, default: 30, min: 1 },
    germinationDueDays: { type: Number, default: 15, min: 1 },
    gpsAccuracyWarningM: { type: Number, default: 20, min: 1 },
    acfFallbackApprover: { type: Boolean, default: false },
    allowSelfRegistration: { type: Boolean, default: false },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

ThresholdConfigSchema.index({ scope: 1, districtName: 1 }, { unique: true });

export default mongoose.models.ThresholdConfig ||
  mongoose.model('ThresholdConfig', ThresholdConfigSchema);
