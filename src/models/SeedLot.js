import mongoose from 'mongoose';

const SeedLotSchema = new mongoose.Schema(
  {
    lotCode: { type: String, required: true, unique: true, trim: true },
    clientTempId: { type: String, unique: true, sparse: true, trim: true },
    treeId: { type: mongoose.Schema.Types.ObjectId, ref: 'MotherTree', required: true },
    speciesId: { type: mongoose.Schema.Types.ObjectId, ref: 'Species', required: true },
    collectorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    collectionDate: { type: Date, required: true },
    outOfSeasonFlag: { type: Boolean, default: false },

    cleanWeightKg: { type: Number, required: true, min: 0.01 },
    sample100gSeedCount: { type: Number, required: true, min: 1 },
    purityPct: { type: Number, required: true, min: 0, max: 100 },
    estimatedSeeds: { type: Number, required: true, min: 0 },

    germinationPct: { type: Number, default: null, min: 0, max: 100 },
    germinationDate: { type: Date, default: null },
    viableSeeds: { type: Number, default: null, min: 0 },

    storeLocation: { type: String, required: true, trim: true },
    districtName: { type: String, required: true, trim: true },
    rangeName: { type: String, default: '', trim: true },

    issuedWeightKg: { type: Number, default: 0, min: 0 },
    remainingWeightKg: { type: Number, required: true, min: 0 },

    notes: { type: String, default: '' },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

SeedLotSchema.index({ treeId: 1, collectionDate: -1 });
SeedLotSchema.index({ districtName: 1, rangeName: 1, speciesId: 1 });

export default mongoose.models.SeedLot || mongoose.model('SeedLot', SeedLotSchema);
