import mongoose from 'mongoose';

const NurserySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    district: { type: String, required: true, trim: true },
    range: { type: String, default: '', trim: true },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    capacitySaplings: { type: Number, default: 50000, min: 0 },
    contactPerson: { type: String, default: '', trim: true },
    contactMobile: { type: String, default: '', trim: true },
    isActive: { type: Boolean, default: true },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

NurserySchema.index({ location: '2dsphere' });
NurserySchema.index({ district: 1, range: 1 });

export default mongoose.models.Nursery || mongoose.model('Nursery', NurserySchema);
