import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth, buildTreeScopeFilter } from '@/lib/auth';
import { getEffectiveThresholds } from '@/lib/thresholds';
import { calculateSelectionScore } from '@/lib/scoring';
import { logAuditEvent } from '@/lib/audit';
import MotherTree from '@/models/MotherTree';
import SeedLot from '@/models/SeedLot';
import AuditEvent from '@/models/AuditEvent';

export async function GET(request, context) {
  try {
    const { user, errorResponse } = await requireAuth({ requireApproved: false });
    if (errorResponse) return errorResponse;

    await connectDB();
    const { id } = await context.params;
    const scopeFilter = buildTreeScopeFilter(user);

    const tree = await MotherTree.findOne({ $and: [{ _id: id }, scopeFilter] })
      .populate('speciesId')
      .populate('taggerId', 'name role email mobile')
      .populate('verification.verifierId', 'name role email')
      .populate('approval.approverId', 'name role email')
      .lean();

    if (!tree) {
      return NextResponse.json(
        { error: 'Mother tree not found or outside your jurisdiction.' },
        { status: 404 }
      );
    }

    const thresholds = await getEffectiveThresholds(tree.assignedDistrict);
    const recalculatedScore = calculateSelectionScore({
      measurements: tree.measurements,
      comparisonTrees: tree.comparisonTrees,
      ratings: tree.ratings,
      thresholds,
    });

    const [auditHistory, seedLots] = await Promise.all([
      AuditEvent.find({ entityType: 'TREE', entityId: tree._id }).sort({ timestamp: -1 }).lean(),
      SeedLot.find({ treeId: tree._id })
        .populate('collectorId', 'name role')
        .sort({ collectionDate: -1 })
        .lean(),
    ]);

    return NextResponse.json({
      tree,
      recalculatedScore,
      currentThresholds: thresholds,
      auditHistory,
      seedLots,
    });
  } catch (err) {
    console.error('Tree detail GET error:', err);
    return NextResponse.json({ error: 'Failed to load tree details.' }, { status: 500 });
  }
}

export async function PATCH(request, context) {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['BEAT_GUARD', 'FORESTER', 'RFO', 'ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const { id } = await context.params;
    const scopeFilter = buildTreeScopeFilter(user);

    const tree = await MotherTree.findOne({ $and: [{ _id: id }, scopeFilter] });
    if (!tree) {
      return NextResponse.json(
        { error: 'Mother tree not found or outside your jurisdiction.' },
        { status: 404 }
      );
    }

    if (user.role !== 'ADMIN' && tree.status !== 'RETURNED') {
      return NextResponse.json(
        { error: 'Only RETURNED trees can be edited and resubmitted.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const thresholds = await getEffectiveThresholds(tree.assignedDistrict);

    if (body.compartment !== undefined) tree.compartment = String(body.compartment).trim();
    if (body.physicalTagNo !== undefined) tree.physicalTagNo = String(body.physicalTagNo).trim();
    if (body.locality !== undefined) tree.locality = String(body.locality).trim();
    if (body.measurements) {
      tree.measurements = {
        heightM: Number(body.measurements.heightM ?? tree.measurements.heightM),
        gbhCm: Number(body.measurements.gbhCm ?? tree.measurements.gbhCm),
        clearBoleM: Number(body.measurements.clearBoleM ?? tree.measurements.clearBoleM),
        approxAgeYrs: body.measurements.approxAgeYrs
          ? Number(body.measurements.approxAgeYrs)
          : tree.measurements.approxAgeYrs,
      };
    }
    if (body.ratings) {
      tree.ratings = {
        stemStraightness: Number(body.ratings.stemStraightness ?? tree.ratings.stemStraightness),
        branchingCrown: Number(body.ratings.branchingCrown ?? tree.ratings.branchingCrown),
        health: Number(body.ratings.health ?? tree.ratings.health),
        seedBearing: Number(body.ratings.seedBearing ?? tree.ratings.seedBearing),
      };
    }
    if (Array.isArray(body.comparisonTrees) && body.comparisonTrees.length >= (thresholds.minComparisonTrees || 3)) {
      tree.comparisonTrees = body.comparisonTrees;
    }

    tree.originalScore = calculateSelectionScore({
      measurements: tree.measurements,
      comparisonTrees: tree.comparisonTrees,
      ratings: tree.ratings,
      thresholds,
    });
    const prevStatus = tree.status;
    if (user.role !== 'ADMIN' || tree.status === 'RETURNED') {
      tree.status = 'TAGGED';
    }
    await tree.save();

    await logAuditEvent({
      entityType: 'TREE',
      entityId: tree._id,
      entityCode: tree.treeCode,
      action: user.role === 'ADMIN' ? 'ADMIN_TREE_UPDATED' : 'TREE_RESUBMITTED',
      actor: user,
      previousValue: { status: prevStatus },
      newValue: { status: tree.status, score: tree.originalScore.total },
      note: body.resubmitNote || 'Tree record updated.',
    });

    return NextResponse.json({ tree });
  } catch (err) {
    console.error('Tree PATCH error:', err);
    return NextResponse.json({ error: 'Failed to update and resubmit tree.' }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const { id } = await context.params;
    const deleted = await MotherTree.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json({ error: 'Mother tree not found.' }, { status: 404 });
    }

    await logAuditEvent({
      entityType: 'TREE',
      entityId: deleted._id,
      entityCode: deleted.treeCode,
      action: 'ADMIN_TREE_DELETED',
      actor: user,
      previousValue: { status: deleted.status, assignedDistrict: deleted.assignedDistrict },
      note: 'Tree record deleted by Administrator.',
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Tree DELETE error:', err);
    return NextResponse.json({ error: 'Failed to delete tree.' }, { status: 500 });
  }
}
