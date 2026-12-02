import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth, buildRangeOrDistrictFilter } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import SeedLot from '@/models/SeedLot';

export async function PATCH(request, context) {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['BEAT_GUARD', 'FORESTER', 'RFO', 'DCF', 'ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const { id } = await context.params;
    const body = await request.json();
    const germ = Number(body.germinationPct);
    const germDate = body.germinationDate ? new Date(body.germinationDate) : new Date();

    if (Number.isNaN(germ) || germ < 0 || germ > 100) {
      return NextResponse.json({ error: 'Germination % must be between 0 and 100.' }, { status: 400 });
    }

    const scopeFilter = buildRangeOrDistrictFilter(user, 'districtName', 'rangeName');
    const lot = await SeedLot.findOne({ _id: id, ...scopeFilter });
    if (!lot) {
      return NextResponse.json(
        { error: 'Seed lot not found or outside your jurisdiction.' },
        { status: 404 }
      );
    }

    const prev = { germinationPct: lot.germinationPct, viableSeeds: lot.viableSeeds };
    lot.germinationPct = germ;
    lot.germinationDate = germDate;
    lot.viableSeeds = Math.round(lot.estimatedSeeds * (germ / 100));
    await lot.save();

    await logAuditEvent({
      entityType: 'SEED_LOT',
      entityId: lot._id,
      entityCode: lot.lotCode,
      action: 'GERMINATION_UPDATED',
      actor: user,
      previousValue: prev,
      newValue: { germinationPct: lot.germinationPct, viableSeeds: lot.viableSeeds },
    });

    return NextResponse.json({ lot });
  } catch (err) {
    console.error('Seed lot PATCH error:', err);
    return NextResponse.json({ error: 'Failed to update germination data.' }, { status: 500 });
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
    const deleted = await SeedLot.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json({ error: 'Seed lot not found.' }, { status: 404 });
    }

    await logAuditEvent({
      entityType: 'SEED_LOT',
      entityId: deleted._id,
      entityCode: deleted.lotCode,
      action: 'ADMIN_SEED_LOT_DELETED',
      actor: user,
      previousValue: { cleanWeightKg: deleted.cleanWeightKg },
      note: 'Seed lot removed by Administrator.',
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Seed lot DELETE error:', err);
    return NextResponse.json({ error: 'Failed to delete seed lot.' }, { status: 500 });
  }
}
