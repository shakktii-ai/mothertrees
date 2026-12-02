import mongoose from 'mongoose';

const BoundarySchema = new mongoose.Schema(
  {
    level: {
      type: String,
      enum: ['STATE', 'DISTRICT', 'DIVISION', 'RANGE', 'BEAT'],
      required: true,
    },
    code: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    nameMr: { type: String, trim: true, default: '' },
    parentCode: { type: String, trim: true, default: '' },
    districtName: { type: String, trim: true, default: '' },
    rangeName: { type: String, trim: true, default: '' },
    geometry: {
      type: {
        type: String,
        enum: ['Polygon', 'MultiPolygon'],
        required: true,
      },
      coordinates: { type: Array, required: true },
    },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

BoundarySchema.index({ geometry: '2dsphere' });
BoundarySchema.index({ level: 1, districtName: 1 });

export default mongoose.models.Boundary || mongoose.model('Boundary', BoundarySchema);
