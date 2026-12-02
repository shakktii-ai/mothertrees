import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth, buildRangeOrDistrictFilter } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import MotherTree from '@/models/MotherTree';
import SeedLot from '@/models/SeedLot';
import Species from '@/models/Species';

async function generateLotCode(districtName) {
  const prefix = (districtName || 'MH')
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 3)
    .toUpperCase()
    .padEnd(3, 'X');
  const year = new Date().getFullYear();
  const count = await SeedLot.countDocuments({ districtName });
  const seq = String(count + 1).padStart(3, '0');
  const candidate = `LOT-${prefix}-${year}-${seq}`;
  const exists = await SeedLot.findOne({ lotCode: candidate }).lean();
  if (!exists) return candidate;
  return `LOT-${prefix}-${year}-${String(Date.now()).slice(-5)}`;
}

export async function GET() {
  try {
    const { user, errorResponse } = await requireAuth({ requireApproved: false });
    if (errorResponse) return errorResponse;

    await connectDB();
    const scopeFilter = buildRangeOrDistrictFilter(user, 'districtName', 'rangeName');
    const lots = await SeedLot.find(scopeFilter)
      .populate('treeId', 'treeCode physicalTagNo assignedDistrict assignedRange assignedBeat status')
      .populate('speciesId', 'code botanicalName englishName marathiName collectionMonths isShortViability')
      .populate('collectorId', 'name role')
      .sort({ collectionDate: -1 })
      .lean();

    return NextResponse.json({ lots });
  } catch (err) {
    console.error('Seed lots GET error:', err);
    return NextResponse.json({ error: 'Failed to load seed lots.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['BEAT_GUARD', 'FORESTER', 'RFO', 'ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const body = await request.json();

    if (body.clientTempId) {
      const existingByTemp = await SeedLot.findOne({ clientTempId: body.clientTempId }).lean();
      if (existingByTemp) {
        return NextResponse.json({ lot: existingByTemp, deduplicated: true });
      }
    }

    const {
      treeId,
      collectionDate,
      cleanWeightKg,
      sample100gSeedCount,
      purityPct,
      germinationPct,
      germinationDate,
      storeLocation,
      notes = '',
    } = body;

    if (!treeId || !collectionDate || !cleanWeightKg || !sample100gSeedCount || !storeLocation) {
      return NextResponse.json(
        { error: 'Mother tree, collection date, clean weight, 100g seed count, and store are required.' },
        { status: 400 }
      );
    }

    // Hard Rule: Seed lot can ONLY be created against a DCF-approved Mother Tree
    const tree = await MotherTree.findById(treeId).lean();
    if (!tree) {
      return NextResponse.json({ error: 'Mother tree not found.' }, { status: 404 });
    }
    if (tree.status !== 'APPROVED') {
      return NextResponse.json(
        { error: `Cannot record seed lot: Mother Tree status is ${tree.status} (must be APPROVED).` },
        { status: 400 }
      );
    }

    const species = await Species.findById(tree.speciesId).lean();
    const cDate = new Date(collectionDate);
    const month = cDate.getMonth() + 1;
    const months = species?.collectionMonths || [];
    const outOfSeasonFlag = months.length > 0 && !months.includes(month);

    const weight = Number(cleanWeightKg);
    const sampleCount = Number(sample100gSeedCount);
    const purity = Number(purityPct ?? 90);
    if (weight <= 0 || sampleCount <= 0) {
      return NextResponse.json({ error: 'Weight and sample seed count must be positive.' }, { status: 400 });
    }

    // SRS 5.8 exact math
    const estimatedSeeds = Math.round(weight * sampleCount * 10);
    const hasGerm = germinationPct !== undefined && germinationPct !== null && germinationPct !== '';
    const germ = hasGerm ? Number(germinationPct) : null;
    const viableSeeds = germ !== null ? Math.round(estimatedSeeds * (germ / 100)) : null;

    const lotCode = await generateLotCode(tree.assignedDistrict);

    const lot = await SeedLot.create({
      lotCode,
      clientTempId: body.clientTempId || undefined,
      treeId: tree._id,
      speciesId: tree.speciesId,
      collectorId: user._id,
      collectionDate: cDate,
      outOfSeasonFlag,
      cleanWeightKg: weight,
      sample100gSeedCount: sampleCount,
      purityPct: purity,
      estimatedSeeds,
      germinationPct: germ,
      germinationDate: hasGerm && germinationDate ? new Date(germinationDate) : null,
      viableSeeds,
      storeLocation: storeLocation.trim(),
      districtName: tree.assignedDistrict,
      rangeName: tree.assignedRange || tree.declaredRange || '',
      issuedWeightKg: 0,
      remainingWeightKg: weight,
      notes: notes.trim(),
    });

    await logAuditEvent({
      entityType: 'SEED_LOT',
      entityId: lot._id,
      entityCode: lot.lotCode,
      action: 'SEED_LOT_CREATED',
      actor: user,
      newValue: {
        treeCode: tree.treeCode,
        cleanWeightKg: weight,
        estimatedSeeds,
        outOfSeasonFlag,
      },
      note: outOfSeasonFlag ? 'Collected outside species season.' : 'Seasonal seed lot recorded.',
    });

    const populated = await SeedLot.findById(lot._id)
      .populate('treeId', 'treeCode physicalTagNo')
      .populate('speciesId', 'code botanicalName englishName marathiName isShortViability')
      .lean();

    return NextResponse.json({ lot: populated }, { status: 201 });
  } catch (err) {
    console.error('Seed lots POST error:', err);
    return NextResponse.json({ error: 'Failed to create seed lot.' }, { status: 500 });
  }
}
