import mongoose from 'mongoose';

const SeedIssueSchema = new mongoose.Schema(
  {
    issueCode: { type: String, required: true, unique: true, trim: true },
    seedLotId: { type: mongoose.Schema.Types.ObjectId, ref: 'SeedLot', required: true },
    nurseryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Nursery', required: true },
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    issueDate: { type: Date, required: true },
    quantityKg: { type: Number, required: true, min: 0.01 },
    indentRefNo: { type: String, required: true, trim: true },
    districtName: { type: String, required: true, trim: true },
    rangeName: { type: String, default: '', trim: true },
    latestSaplingCount: { type: Number, default: 0, min: 0 },
    latestSaplingAsOn: { type: Date, default: null },
    remarks: { type: String, default: '' },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

SeedIssueSchema.index({ seedLotId: 1, issueDate: -1 });
SeedIssueSchema.index({ nurseryId: 1, districtName: 1 });

export default mongoose.models.SeedIssue || mongoose.model('SeedIssue', SeedIssueSchema);
