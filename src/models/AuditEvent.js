import mongoose from 'mongoose';

const AuditEventSchema = new mongoose.Schema(
  {
    entityType: {
      type: String,
      enum: ['USER', 'TREE', 'SPECIES', 'THRESHOLD', 'SEED_LOT', 'SEED_ISSUE', 'SAPLING', 'BOUNDARY', 'NURSERY', 'SYSTEM'],
      required: true,
    },
    entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
    entityCode: { type: String, default: '' },
    action: { type: String, required: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorName: { type: String, default: 'System' },
    actorRole: { type: String, default: 'SYSTEM' },
    previousValue: { type: mongoose.Schema.Types.Mixed, default: null },
    newValue: { type: mongoose.Schema.Types.Mixed, default: null },
    note: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now, immutable: true },
  },
  { timestamps: false }
);

AuditEventSchema.index({ entityType: 1, entityId: 1, timestamp: -1 });
AuditEventSchema.index({ timestamp: -1 });

export default mongoose.models.AuditEvent || mongoose.model('AuditEvent', AuditEventSchema);
