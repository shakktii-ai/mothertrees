import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth, buildRangeOrDistrictFilter } from '@/lib/auth';
import { getEffectiveThresholds } from '@/lib/thresholds';
import { computeReminderState } from '@/lib/reminders';
import MotherTree from '@/models/MotherTree';
import SeedLot from '@/models/SeedLot';
import Species from '@/models/Species';

export async function GET() {
  try {
    const { user, errorResponse } = await requireAuth({ requireApproved: false });
    if (errorResponse) return errorResponse;

    await connectDB();
    const scopeFilter = buildRangeOrDistrictFilter(user, 'assignedDistrict', 'assignedRange');

    const [approvedTrees, allLots, allSpecies, thresholds] = await Promise.all([
      MotherTree.find({ ...scopeFilter, status: 'APPROVED' })
        .populate('speciesId')
        .sort({ treeCode: 1 })
        .lean(),
      SeedLot.find(buildRangeOrDistrictFilter(user, 'districtName', 'rangeName'))
        .sort({ collectionDate: -1 })
        .lean(),
      Species.find({ isActive: true }).sort({ code: 1 }).lean(),
      getEffectiveThresholds(user.jurisdiction?.district || ''),
    ]);

    const lotsByTree = new Map();
    const collectedSpeciesLast12m = new Set();
    const cutoff12m = new Date();
    cutoff12m.setMonth(cutoff12m.getMonth() - 12);

    for (const lot of allLots) {
      const tid = String(lot.treeId);
      if (!lotsByTree.has(tid)) lotsByTree.set(tid, []);
      lotsByTree.get(tid).push(lot);
      if (new Date(lot.collectionDate) >= cutoff12m) {
        collectedSpeciesLast12m.add(String(lot.speciesId));
      }
    }

    const now = new Date();
    const reminders = approvedTrees.map((tree) => {
      const sp = tree.speciesId;
      const treeLots = lotsByTree.get(String(tree._id)) || [];
      const reminder = computeReminderState({
        tree,
        species: sp,
        lotsForTree: treeLots,
        thresholds,
        now,
      });
      return {
        treeId: tree._id,
        treeCode: tree.treeCode,
        physicalTagNo: tree.physicalTagNo,
        district: tree.assignedDistrict,
        range: tree.assignedRange || tree.declaredRange,
        beat: tree.assignedBeat || tree.declaredBeat,
        lat: tree.deviceGps?.lat,
        lng: tree.deviceGps?.lng,
        species: sp,
        ...reminder,
      };
    });

    const calendar = allSpecies.map((sp) => ({
      _id: sp._id,
      code: sp.code,
      botanicalName: sp.botanicalName,
      englishName: sp.englishName,
      marathiName: sp.marathiName,
      collectionMonths: sp.collectionMonths || [],
      isShortViability: sp.isShortViability,
      collectedLast12m: collectedSpeciesLast12m.has(String(sp._id)),
    }));

    return NextResponse.json({
      reminders,
      calendar,
      currentMonth: now.getMonth() + 1,
    });
  } catch (err) {
    console.error('Reminders GET error:', err);
    return NextResponse.json({ error: 'Failed to load collection reminders.' }, { status: 500 });
  }
}
