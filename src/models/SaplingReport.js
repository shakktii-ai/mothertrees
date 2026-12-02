import mongoose from 'mongoose';

const SaplingReportSchema = new mongoose.Schema(
  {
    seedIssueId: { type: mongoose.Schema.Types.ObjectId, ref: 'SeedIssue', required: true },
    clientTempId: { type: String, unique: true, sparse: true, trim: true },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    asOnDate: { type: Date, required: true },
    saplingsRaised: { type: Number, required: true, min: 0 },
    notes: { type: String, default: '' },
    revisionNumber: { type: Number, default: 1, min: 1 },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

SaplingReportSchema.index({ seedIssueId: 1, revisionNumber: -1 });

export default mongoose.models.SaplingReport ||
  mongoose.model('SaplingReport', SaplingReportSchema);
