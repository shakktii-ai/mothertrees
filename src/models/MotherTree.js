import mongoose from 'mongoose';

export const TREE_STATUSES = [
  'TAGGED',
  'RETURNED',
  'VERIFIED',
  'APPROVED',
  'REJECTED',
  'WITHDRAWN',
];

const ComparisonTreeSchema = new mongoose.Schema(
  {
    heightM: { type: Number, required: true, min: 0.5 },
    gbhCm: { type: Number, required: true, min: 1 },
    distanceM: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const PhotoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    capturedAt: { type: Date, default: Date.now },
    exifMeta: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      make: { type: String, default: '' },
      model: { type: String, default: '' },
      dateTimeOriginal: { type: String, default: '' },
    },
  },
  { _id: false }
);

const MotherTreeSchema = new mongoose.Schema(
  {
    treeCode: { type: String, unique: true, sparse: true, trim: true },
    clientTempId: { type: String, unique: true, sparse: true, trim: true },
    speciesId: { type: mongoose.Schema.Types.ObjectId, ref: 'Species', required: true },
    taggerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: TREE_STATUSES, default: 'TAGGED' },

    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    deviceGps: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
      accuracyM: { type: Number, default: null },
    },
    exifGps: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },

    assignedDistrict: { type: String, required: true, trim: true },
    assignedRange: { type: String, default: '', trim: true },
    assignedBeat: { type: String, default: '', trim: true },
    declaredRange: { type: String, default: '', trim: true },
    declaredBeat: { type: String, default: '', trim: true },
    compartment: { type: String, default: '', trim: true },
    physicalTagNo: { type: String, default: '', trim: true },
    locality: { type: String, default: '', trim: true },

    outsideJurisdictionFlag: { type: Boolean, default: false },
    spacingWarningFlag: { type: Boolean, default: false },
    nearbyTreeCode: { type: String, default: '' },

    measurements: {
      heightM: { type: Number, required: true, min: 0.5 },
      gbhCm: { type: Number, required: true, min: 1 },
      clearBoleM: { type: Number, required: true, min: 0 },
      approxAgeYrs: { type: Number, default: null, min: 0 },
    },
    comparisonTrees: { type: [ComparisonTreeSchema], default: [] },
    ratings: {
      stemStraightness: { type: Number, enum: [0, 1, 2], required: true },
      branchingCrown: { type: Number, enum: [0, 1, 2], required: true },
      health: { type: Number, enum: [0, 1, 2], required: true },
      seedBearing: { type: Number, enum: [0, 1, 2], required: true },
    },

    originalScore: {
      total: { type: Number, required: true },
      breakdown: {
        heightSuperiority: { type: Number, default: 0 },
        gbhSuperiority: { type: Number, default: 0 },
        clearBoleRatio: { type: Number, default: 0 },
        stemStraightness: { type: Number, default: 0 },
        branchingCrown: { type: Number, default: 0 },
        health: { type: Number, default: 0 },
        seedBearing: { type: Number, default: 0 },
      },
      verdict: {
        type: String,
        enum: ['PLUS_RECOMMENDED', 'CANDIDATE', 'NOT_RECOMMENDED'],
        required: true,
      },
      thresholdSnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    },

    photos: { type: [PhotoSchema], default: [] },

    verification: {
      verifierId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      verifiedAt: { type: Date, default: null },
      verifierGps: {
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
        accuracyM: { type: Number, default: null },
      },
      sameUserFlag: { type: Boolean, default: false },
      note: { type: String, default: '' },
      returnReason: { type: String, default: '' },
    },

    approval: {
      approverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      approvedAt: { type: Date, default: null },
      decision: { type: String, enum: ['NONE', 'APPROVED', 'REJECTED', 'WITHDRAWN'], default: 'NONE' },
      reason: { type: String, default: '' },
      belowThresholdJustification: { type: String, default: '' },
      withdrawnAt: { type: Date, default: null },
      withdrawReason: { type: String, default: '' },
    },

    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

MotherTreeSchema.index({ location: '2dsphere' });
MotherTreeSchema.index({ assignedDistrict: 1, assignedRange: 1, status: 1 });
MotherTreeSchema.index({ speciesId: 1, status: 1 });
MotherTreeSchema.index({ taggerId: 1 });

export default mongoose.models.MotherTree || mongoose.model('MotherTree', MotherTreeSchema);
