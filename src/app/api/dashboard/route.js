import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth, buildDistrictScopeFilter } from '@/lib/auth';
import { getEffectiveThresholds } from '@/lib/thresholds';
import { buildNeedsAttentionFlags } from '@/lib/flags';
import { computeReminderState } from '@/lib/reminders';
import MotherTree from '@/models/MotherTree';
import SeedLot from '@/models/SeedLot';
import SeedIssue from '@/models/SeedIssue';
import Nursery from '@/models/Nursery';
import User from '@/models/User';

export async function GET(request) {
  try {
    const { user, errorResponse } = await requireAuth({ requireApproved: false });
    if (errorResponse) return errorResponse;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const filterDistrict =
      user.role === 'ADMIN'
        ? searchParams.get('district') || ''
        : user.jurisdiction?.district || '';
    const filterRange = searchParams.get('range') || '';
    const filterSpeciesId = searchParams.get('speciesId') || '';
    const startDateStr = searchParams.get('startDate') || '';
    const endDateStr = searchParams.get('endDate') || '';

    const treeScope = buildDistrictScopeFilter(user, 'assignedDistrict');
    const lotScope = buildDistrictScopeFilter(user, 'districtName');
    const issueScope = buildDistrictScopeFilter(user, 'districtName');

    if (filterDistrict && user.role === 'ADMIN') {
      treeScope.assignedDistrict = filterDistrict;
      lotScope.districtName = filterDistrict;
      issueScope.districtName = filterDistrict;
    }
    if (filterRange) {
      treeScope.$or = [{ assignedRange: filterRange }, { declaredRange: filterRange }];
      lotScope.rangeName = filterRange;
      issueScope.rangeName = filterRange;
    }
    if (filterSpeciesId) {
      treeScope.speciesId = filterSpeciesId;
      lotScope.speciesId = filterSpeciesId;
    }
    if (startDateStr || endDateStr) {
      const dateCond = {};
      if (startDateStr) dateCond.$gte = new Date(startDateStr);
      if (endDateStr) {
        const end = new Date(endDateStr);
        end.setHours(23, 59, 59, 999);
        dateCond.$lte = end;
      }
      treeScope.createdAt = dateCond;
      lotScope.collectionDate = dateCond;
      issueScope.issueDate = dateCond;
    }

    const [trees, lots, issues, nurseries, pendingUsersCount, thresholds] = await Promise.all([
      MotherTree.find(treeScope)
        .select(
          'treeCode clientTempId status assignedDistrict assignedRange assignedBeat declaredRange declaredBeat speciesId taggerId deviceGps location outsideJurisdictionFlag spacingWarningFlag originalScore.total verification createdAt updatedAt'
        )
        .populate('speciesId', 'code botanicalName englishName marathiName collectionMonths isShortViability')
        .lean(),
      SeedLot.find(lotScope)
        .select(
          'lotCode treeId speciesId collectionDate outOfSeasonFlag cleanWeightKg issuedWeightKg remainingWeightKg germinationPct districtName rangeName'
        )
        .populate('speciesId', 'code botanicalName englishName marathiName isShortViability')
        .populate('treeId', 'treeCode')
        .lean(),
      SeedIssue.find(issueScope)
        .select('seedLotId nurseryId districtName rangeName latestSaplingCount')
        .lean(),
      Nursery.find(filterDistrict ? { district: filterDistrict } : {})
        .select('name code district range location capacitySaplings')
        .lean(),
      ['RFO', 'ACF', 'DCF', 'ADMIN'].includes(user.role)
        ? User.countDocuments(
            user.role === 'ADMIN'
              ? { status: 'PENDING' }
              : { status: 'PENDING', 'jurisdiction.district': user.jurisdiction?.district }
          )
        : Promise.resolve(0),
      getEffectiveThresholds(filterDistrict),
    ]);

    const approvedTrees = trees.filter((t) => t.status === 'APPROVED');
    const verifiedPendingDcf = trees.filter((t) => t.status === 'VERIFIED').length;
    const taggedPendingRfo = trees.filter((t) => t.status === 'TAGGED').length;

    const now = new Date();
    const cutoff12m = new Date();
    cutoff12m.setMonth(cutoff12m.getMonth() - 12);

    const lotsByTree = new Map();
    const collectedTrees12m = new Set();
    for (const lot of lots) {
      const tid = String(lot.treeId?._id || lot.treeId);
      if (!lotsByTree.has(tid)) lotsByTree.set(tid, []);
      lotsByTree.get(tid).push(lot);
      if (new Date(lot.collectionDate) >= cutoff12m) {
        collectedTrees12m.add(tid);
      }
    }

    let collectionDueCount = 0;
    for (const t of approvedTrees) {
      const rem = computeReminderState({
        tree: t,
        species: t.speciesId,
        lotsForTree: lotsByTree.get(String(t._id)) || [],
        thresholds,
        now,
      });
      if (rem.state === 'DUE_NOW' || rem.state === 'STARTING_SOON') {
        collectionDueCount++;
      }
    }

    const totalCollectedKg = lots.reduce((s, l) => s + Number(l.cleanWeightKg || 0), 0);
    const totalIssuedKg = lots.reduce((s, l) => s + Number(l.issuedWeightKg || 0), 0);
    const totalAvailableKg = lots.reduce((s, l) => s + Number(l.remainingWeightKg || 0), 0);
    const totalSaplings = issues.reduce((s, i) => s + Number(i.latestSaplingCount || 0), 0);

    const coveredSpeciesSet = new Set(
      approvedTrees.map((t) => String(t.speciesId?._id || t.speciesId))
    );

    const pctCollected12m =
      approvedTrees.length > 0
        ? Math.round((collectedTrees12m.size / approvedTrees.length) * 100)
        : 0;

    // 12-month seed collected chart
    const monthlySeries = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      const label = d.toLocaleString('en-IN', { month: 'short', year: '2-digit' });
      const kg = lots
        .filter((l) => {
          const ld = new Date(l.collectionDate);
          return ld.getFullYear() === y && ld.getMonth() === m;
        })
        .reduce((s, l) => s + Number(l.cleanWeightKg || 0), 0);
      monthlySeries.push({ label, kg: Math.round(kg * 100) / 100 });
    }

    // Pipeline funnel
    const collectedTreesTotal = new Set(lots.map((l) => String(l.treeId?._id || l.treeId))).size;
    const issuedLotsCount = new Set(issues.map((i) => String(i.seedLotId))).size;
    const funnel = [
      { stage: 'Tagged', stageMr: 'नोंदवलेले', count: trees.length },
      {
        stage: 'Verified',
        stageMr: 'पडताळणी पूर्ण',
        count: trees.filter((t) => ['VERIFIED', 'APPROVED', 'REJECTED', 'WITHDRAWN'].includes(t.status))
          .length,
      },
      { stage: 'Approved Plus', stageMr: 'मंजूर प्लस ट्री', count: approvedTrees.length },
      { stage: 'Seed Collected', stageMr: 'बियाणे संकलन', count: collectedTreesTotal },
      { stage: 'Issued to Nursery', stageMr: 'रोपवाटिका वाटप', count: issuedLotsCount },
    ];

    // Seed availability by species
    const bySpeciesMap = new Map();
    for (const lot of lots) {
      const sp = lot.speciesId;
      if (!sp) continue;
      const key = String(sp._id);
      if (!bySpeciesMap.has(key)) {
        bySpeciesMap.set(key, {
          speciesId: key,
          code: sp.code,
          botanicalName: sp.botanicalName,
          englishName: sp.englishName,
          marathiName: sp.marathiName,
          collectedKg: 0,
          issuedKg: 0,
          availableKg: 0,
          lotsCount: 0,
        });
      }
      const row = bySpeciesMap.get(key);
      row.collectedKg += Number(lot.cleanWeightKg || 0);
      row.issuedKg += Number(lot.issuedWeightKg || 0);
      row.availableKg += Number(lot.remainingWeightKg || 0);
      row.lotsCount += 1;
    }

    // District / Range summary
    const byLocationMap = new Map();
    for (const t of trees) {
      const key = `${t.assignedDistrict}::${t.assignedRange || 'Unassigned'}`;
      if (!byLocationMap.has(key)) {
        byLocationMap.set(key, {
          district: t.assignedDistrict,
          range: t.assignedRange || 'Unassigned',
          totalTrees: 0,
          approvedTrees: 0,
          collectedKg: 0,
          availableKg: 0,
          saplings: 0,
        });
      }
      const row = byLocationMap.get(key);
      row.totalTrees += 1;
      if (t.status === 'APPROVED') row.approvedTrees += 1;
    }
    for (const l of lots) {
      const key = `${l.districtName}::${l.rangeName || 'Unassigned'}`;
      if (!byLocationMap.has(key)) {
        byLocationMap.set(key, {
          district: l.districtName,
          range: l.rangeName || 'Unassigned',
          totalTrees: 0,
          approvedTrees: 0,
          collectedKg: 0,
          availableKg: 0,
          saplings: 0,
        });
      }
      const row = byLocationMap.get(key);
      row.collectedKg += Number(l.cleanWeightKg || 0);
      row.availableKg += Number(l.remainingWeightKg || 0);
    }
    for (const iss of issues) {
      const key = `${iss.districtName}::${iss.rangeName || 'Unassigned'}`;
      if (byLocationMap.has(key)) {
        byLocationMap.get(key).saplings += Number(iss.latestSaplingCount || 0);
      }
    }

    const flags = buildNeedsAttentionFlags({ trees, lots, thresholds, now });

    // Scope mapTrees cleanly in memory matching buildTreeScopeFilter
    const uJur = user.jurisdiction || {};
    const mapTrees = trees
      .filter((t) => {
        if (user.role === 'ADMIN' || user.role === 'DCF' || user.role === 'ACF') return true;
        if (user.role === 'RFO' || user.role === 'FORESTER') {
          return !uJur.range || t.assignedRange === uJur.range || t.declaredRange === uJur.range;
        }
        if (user.role === 'BEAT_GUARD') {
          if (uJur.beat) return t.assignedBeat === uJur.beat || t.declaredBeat === uJur.beat;
          if (uJur.range) return t.assignedRange === uJur.range || t.declaredRange === uJur.range;
          return String(t.taggerId) === String(user._id);
        }
        return false;
      })
      .slice(0, 300)
      .map((t) => ({
        _id: t._id,
        treeCode: t.treeCode,
        status: t.status,
        assignedDistrict: t.assignedDistrict,
        assignedRange: t.assignedRange,
        deviceGps: t.deviceGps,
        location: t.location,
        originalScore: { total: t.originalScore?.total },
        speciesId: t.speciesId
          ? {
              englishName: t.speciesId.englishName,
              marathiName: t.speciesId.marathiName,
            }
          : null,
      }));

    return NextResponse.json({
      kpis: {
        totalTrees: trees.length,
        approvedTrees: approvedTrees.length,
        taggedPendingRfo,
        verifiedPendingDcf,
        collectionDueCount,
        pctCollected12m,
        totalCollectedKg: Math.round(totalCollectedKg * 100) / 100,
        totalIssuedKg: Math.round(totalIssuedKg * 100) / 100,
        totalAvailableKg: Math.round(totalAvailableKg * 100) / 100,
        totalSaplings,
        nurseriesCount: nurseries.length,
        nativeSpeciesCovered: coveredSpeciesSet.size,
        pendingUsersCount,
      },
      monthlySeries,
      funnel,
      speciesSummary: Array.from(bySpeciesMap.values()),
      locationSummary: Array.from(byLocationMap.values()),
      flags,
      mapTrees,
      nurseries,
    });
  } catch (err) {
    console.error('Dashboard GET error:', err);
    return NextResponse.json({ error: 'Failed to load dashboard data.' }, { status: 500 });
  }
}
