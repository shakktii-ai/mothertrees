import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth, buildRangeOrDistrictFilter } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import SaplingReport from '@/models/SaplingReport';
import SeedIssue from '@/models/SeedIssue';

export async function GET(request) {
  try {
    const { user, errorResponse } = await requireAuth({ requireApproved: false });
    if (errorResponse) return errorResponse;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const seedIssueId = searchParams.get('seedIssueId');

    const issueFilter = buildRangeOrDistrictFilter(user, 'districtName', 'rangeName');
    const scopedIssues = await SeedIssue.find(issueFilter)
      .populate('nurseryId', 'name code district')
      .populate({
        path: 'seedLotId',
        select: 'lotCode speciesId treeId',
        populate: [
          { path: 'speciesId', select: 'code botanicalName englishName marathiName' },
          { path: 'treeId', select: 'treeCode' },
        ],
      })
      .sort({ issueDate: -1 })
      .lean();

    const scopedIssueIds = scopedIssues.map((i) => i._id);
    const reportQuery = seedIssueId
      ? { seedIssueId, seedIssueId: { $in: scopedIssueIds } }
      : { seedIssueId: { $in: scopedIssueIds } };

    if (seedIssueId) {
      const allowed = scopedIssueIds.some((id) => String(id) === seedIssueId);
      if (!allowed) {
        return NextResponse.json({ error: 'Seed issue outside your jurisdiction.' }, { status: 403 });
      }
      reportQuery.seedIssueId = seedIssueId;
    }

    const reports = await SaplingReport.find(reportQuery)
      .populate('reportedBy', 'name role')
      .populate({
        path: 'seedIssueId',
        select: 'issueCode indentRefNo quantityKg nurseryId seedLotId',
        populate: { path: 'nurseryId', select: 'name code' },
      })
      .sort({ asOnDate: -1, revisionNumber: -1 })
      .lean();

    return NextResponse.json({ issues: scopedIssues, reports });
  } catch (err) {
    console.error('Saplings GET error:', err);
    return NextResponse.json({ error: 'Failed to load sapling reports.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['BEAT_GUARD', 'FORESTER', 'RFO', 'DCF', 'ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const body = await request.json();

    if (body.clientTempId) {
      const existing = await SaplingReport.findOne({ clientTempId: body.clientTempId }).lean();
      if (existing) return NextResponse.json({ report: existing, deduplicated: true });
    }

    const { seedIssueId, asOnDate, saplingsRaised, notes = '' } = body;
    const count = Number(saplingsRaised);

    if (!seedIssueId || !asOnDate || Number.isNaN(count) || count < 0) {
      return NextResponse.json(
        { error: 'Seed issue, as-on date, and non-negative sapling count are required.' },
        { status: 400 }
      );
    }

    const issueScopeFilter = buildRangeOrDistrictFilter(user, 'districtName', 'rangeName');
    const issue = await SeedIssue.findOne({ _id: seedIssueId, ...issueScopeFilter });
    if (!issue) {
      return NextResponse.json(
        { error: 'Seed issue not found or outside your jurisdiction.' },
        { status: 404 }
      );
    }

    const lastRevision = await SaplingReport.findOne({ seedIssueId })
      .sort({ revisionNumber: -1 })
      .lean();
    const nextRevision = (lastRevision?.revisionNumber || 0) + 1;

    const report = await SaplingReport.create({
      seedIssueId: issue._id,
      clientTempId: body.clientTempId || undefined,
      reportedBy: user._id,
      asOnDate: new Date(asOnDate),
      saplingsRaised: count,
      notes: notes.trim(),
      revisionNumber: nextRevision,
    });

    const prevLatest = issue.latestSaplingCount || 0;
    issue.latestSaplingCount = count;
    issue.latestSaplingAsOn = new Date(asOnDate);
    await issue.save();

    await logAuditEvent({
      entityType: 'SAPLING',
      entityId: report._id,
      entityCode: issue.issueCode,
      action: 'SAPLING_REPORT_RECORDED',
      actor: user,
      previousValue: { latestSaplingCount: prevLatest },
      newValue: { saplingsRaised: count, revisionNumber: nextRevision },
      note: notes.trim(),
    });

    return NextResponse.json({ report, issue }, { status: 201 });
  } catch (err) {
    console.error('Saplings POST error:', err);
    return NextResponse.json({ error: 'Failed to save sapling report.' }, { status: 500 });
  }
}
