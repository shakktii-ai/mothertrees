import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth, buildRangeOrDistrictFilter } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import SeedLot from '@/models/SeedLot';
import SeedIssue from '@/models/SeedIssue';
import Nursery from '@/models/Nursery';

async function generateIssueCode(districtName) {
  const prefix = (districtName || 'MH')
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 3)
    .toUpperCase()
    .padEnd(3, 'X');
  const year = new Date().getFullYear();
  const count = await SeedIssue.countDocuments({ districtName });
  const seq = String(count + 1).padStart(3, '0');
  const candidate = `ISS-${prefix}-${year}-${seq}`;
  const exists = await SeedIssue.findOne({ issueCode: candidate }).lean();
  if (!exists) return candidate;
  return `ISS-${prefix}-${year}-${String(Date.now()).slice(-5)}`;
}

export async function GET() {
  try {
    const { user, errorResponse } = await requireAuth({ requireApproved: false });
    if (errorResponse) return errorResponse;

    await connectDB();
    const scopeFilter = buildRangeOrDistrictFilter(user, 'districtName', 'rangeName');
    const issues = await SeedIssue.find(scopeFilter)
      .populate({
        path: 'seedLotId',
        select: 'lotCode cleanWeightKg remainingWeightKg speciesId treeId',
        populate: [
          { path: 'speciesId', select: 'code botanicalName englishName marathiName' },
          { path: 'treeId', select: 'treeCode' },
        ],
      })
      .populate('nurseryId', 'name code district range')
      .populate('issuedBy', 'name role')
      .sort({ issueDate: -1 })
      .lean();

    return NextResponse.json({ issues });
  } catch (err) {
    console.error('Seed issues GET error:', err);
    return NextResponse.json({ error: 'Failed to load seed issues.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['RFO', 'DCF', 'ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const body = await request.json();
    const { seedLotId, nurseryId, issueDate, quantityKg, indentRefNo, remarks = '' } = body;
    const qty = Number(quantityKg);

    if (!seedLotId || !nurseryId || !issueDate || !indentRefNo?.trim() || Number.isNaN(qty) || qty <= 0) {
      return NextResponse.json(
        { error: 'Seed lot, nursery, issue date, indent reference number, and positive quantity are required.' },
        { status: 400 }
      );
    }

    const nursery = await Nursery.findById(nurseryId).lean();
    if (!nursery) {
      return NextResponse.json({ error: 'Selected nursery not found.' }, { status: 404 });
    }

    const scopeFilter = buildRangeOrDistrictFilter(user, 'districtName', 'rangeName');

    // Atomic conditional stock decrement to strictly prevent over-issuing under concurrency
    const updatedLot = await SeedLot.findOneAndUpdate(
      {
        _id: seedLotId,
        ...scopeFilter,
        remainingWeightKg: { $gte: qty },
      },
      {
        $inc: {
          issuedWeightKg: qty,
          remainingWeightKg: -qty,
        },
      },
      { new: true }
    );

    if (!updatedLot) {
      const lotExists = await SeedLot.findById(seedLotId).lean();
      if (!lotExists) {
        return NextResponse.json({ error: 'Seed lot not found.' }, { status: 404 });
      }
      return NextResponse.json(
        {
          error: `Insufficient stock in lot ${lotExists.lotCode}. Available: ${lotExists.remainingWeightKg} kg, requested: ${qty} kg.`,
        },
        { status: 400 }
      );
    }

    const issueCode = await generateIssueCode(updatedLot.districtName);

    let issue;
    try {
      issue = await SeedIssue.create({
        issueCode,
        seedLotId: updatedLot._id,
        nurseryId: nursery._id,
        issuedBy: user._id,
        issueDate: new Date(issueDate),
        quantityKg: qty,
        indentRefNo: indentRefNo.trim(),
        districtName: updatedLot.districtName,
        rangeName: updatedLot.rangeName,
        remarks: remarks.trim(),
      });
    } catch (createErr) {
      // Compensating rollback if issue record creation fails
      await SeedLot.updateOne(
        { _id: updatedLot._id },
        { $inc: { issuedWeightKg: -qty, remainingWeightKg: qty } }
      );
      throw createErr;
    }

    await logAuditEvent({
      entityType: 'SEED_ISSUE',
      entityId: issue._id,
      entityCode: issue.issueCode,
      action: 'SEED_ISSUED_TO_NURSERY',
      actor: user,
      previousValue: { remainingWeightKg: updatedLot.remainingWeightKg + qty },
      newValue: {
        remainingWeightKg: updatedLot.remainingWeightKg,
        issuedKg: qty,
        nurseryCode: nursery.code,
        indentRefNo: indentRefNo.trim(),
      },
    });

    return NextResponse.json({ issue, updatedLot }, { status: 201 });
  } catch (err) {
    console.error('Seed issue POST error:', err);
    return NextResponse.json({ error: 'Failed to issue seed to nursery.' }, { status: 500 });
  }
}
