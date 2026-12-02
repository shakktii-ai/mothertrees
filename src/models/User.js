import mongoose from 'mongoose';

export const ROLES = ['BEAT_GUARD', 'FORESTER', 'RFO', 'ACF', 'DCF', 'ADMIN'];
export const USER_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'INACTIVE'];

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    mobile: { type: String, trim: true, default: '' },
    role: { type: String, enum: ROLES, required: true, default: 'BEAT_GUARD' },
    status: { type: String, enum: USER_STATUSES, required: true, default: 'PENDING' },
    jurisdiction: {
      state: { type: String, default: 'Maharashtra' },
      district: { type: String, trim: true, default: '' },
      range: { type: String, trim: true, default: '' },
      beat: { type: String, trim: true, default: '' },
    },
    rejectionReason: { type: String, default: '' },
    deactivationReason: { type: String, default: '' },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    transferRequest: {
      requestedDistrict: { type: String, default: '' },
      requestedRange: { type: String, default: '' },
      requestedBeat: { type: String, default: '' },
      status: { type: String, enum: ['NONE', 'PENDING', 'APPROVED', 'REJECTED'], default: 'NONE' },
      requestedAt: { type: Date, default: null },
    },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

UserSchema.index({ role: 1, status: 1, 'jurisdiction.district': 1, 'jurisdiction.range': 1 });

export default mongoose.models.User || mongoose.model('User', UserSchema);
