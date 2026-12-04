import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth, buildTreeScopeFilter } from '@/lib/auth';
import { resolveGpsJurisdiction, checkSameSpeciesSpacing } from '@/lib/geo';
import { getEffectiveThresholds } from '@/lib/thresholds';
import { calculateSelectionScore } from '@/lib/scoring';
import { uploadTreePhotoToCloudinary, isCloudinaryConfigured } from '@/lib/cloudinary';
import { logAuditEvent } from '@/lib/audit';
import MotherTree from '@/models/MotherTree';
import Species from '@/models/Species';

async function generateTreeCode(district) {
  const prefix = (district || 'MH')
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 3)
    .toUpperCase()
    .padEnd(3, 'X');
  const year = new Date().getFullYear();
  const count = await MotherTree.countDocuments({ assignedDistrict: district });
  const seq = String(count + 1).padStart(4, '0');
  const candidate = `MH-${prefix}-${year}-${seq}`;
  const exists = await MotherTree.findOne({ treeCode: candidate }).lean();
  if (!exists) return candidate;
  return `MH-${prefix}-${year}-${String(Date.now()).slice(-5)}`;
}

export async function GET(request) {
  try {
    const { user, errorResponse } = await requireAuth({ requireApproved: false });
    if (errorResponse) return errorResponse;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const speciesId = searchParams.get('speciesId');
    const district = searchParams.get('district');
    const range = searchParams.get('range');
    const q = (searchParams.get('q') || '').trim();

    const scopeFilter = buildTreeScopeFilter(user);
    const andFilters = [scopeFilter];

    if (status) andFilters.push({ status });
    if (speciesId) andFilters.push({ speciesId });
    if (district && user.role === 'ADMIN') andFilters.push({ assignedDistrict: district });
    if (range) {
      andFilters.push({
        $or: [{ assignedRange: range }, { declaredRange: range }],
      });
    }
    if (q) {
      andFilters.push({
        $or: [
          { treeCode: { $regex: q, $options: 'i' } },
          { physicalTagNo: { $regex: q, $options: 'i' } },
          { locality: { $regex: q, $options: 'i' } },
          { compartment: { $regex: q, $options: 'i' } },
        ],
      });
    }

    const query = andFilters.length === 1 ? andFilters[0] : { $and: andFilters };

    const trees = await MotherTree.find(query)
      .select('-comparisonTrees -approval.belowThresholdJustification')
      .populate('speciesId', 'code botanicalName englishName marathiName collectionMonths isShortViability')
      .populate('taggerId', 'name role email')
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();

    return NextResponse.json({ trees });
  } catch (err) {
    console.error('Trees GET error:', err);
    return NextResponse.json({ error: 'Failed to load mother trees.' }, { status: 500 });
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

    // Idempotent offline sync guard
    if (body.clientTempId) {
      const existingByTemp = await MotherTree.findOne({ clientTempId: body.clientTempId }).lean();
      if (existingByTemp) {
        return NextResponse.json({ tree: existingByTemp, deduplicated: true });
      }
    }

    const lat = Number(body.deviceGps?.lat ?? body.lat);
    const lng = Number(body.deviceGps?.lng ?? body.lng);
    const accuracyM =
      body.deviceGps?.accuracyM !== undefined ? Number(body.deviceGps.accuracyM) : null;

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return NextResponse.json({ error: 'Valid GPS latitude and longitude are required.' }, { status: 400 });
    }

    // Hard Rule: Reject points outside Maharashtra
    const geoInfo = await resolveGpsJurisdiction(lat, lng);
    if (!geoInfo.inMaharashtra) {
      return NextResponse.json(
        { error: 'GPS coordinates lie outside Maharashtra state boundary and cannot be saved.' },
        { status: 400 }
      );
    }

    const assignedDistrict = geoInfo.district || user.jurisdiction?.district || '';
    if (!assignedDistrict) {
      return NextResponse.json(
        { error: 'Unable to assign district from GPS coordinates.' },
        { status: 400 }
      );
    }

    const thresholds = await getEffectiveThresholds(assignedDistrict);

    // Validate species
    const species = await Species.findById(body.speciesId).lean();
    if (!species) {
      return NextResponse.json({ error: 'Valid species is required.' }, { status: 400 });
    }

    // Validate photos (at least 1 photo required)
    const rawPhotos = Array.isArray(body.photos) ? body.photos : [];
    if (rawPhotos.length === 0) {
      return NextResponse.json(
        { error: 'At least one field photo is required before submission.' },
        { status: 400 }
      );
    }

    const uploadedPhotos = [];
    for (const p of rawPhotos) {
      if (p.url && p.url.startsWith('http')) {
        uploadedPhotos.push(p);
      } else if (p.dataUrl) {
        if (!isCloudinaryConfigured()) {
          return NextResponse.json(
            {
              error:
                'Cloudinary is not configured on the server. Configure CLOUDINARY_* environment variables to upload photos.',
            },
            { status: 503 }
          );
        }
        const res = await uploadTreePhotoToCloudinary(p.dataUrl, 'mother_tree_seed/trees');
        uploadedPhotos.push({
          url: res.url,
          publicId: res.publicId,
          capturedAt: p.capturedAt || new Date(),
          exifMeta: p.exifMeta || {},
        });
      }
    }

    if (uploadedPhotos.length === 0) {
      return NextResponse.json({ error: 'Photo upload failed or missing.' }, { status: 400 });
    }

    // Validate comparison trees count
    const comparisonTrees = Array.isArray(body.comparisonTrees) ? body.comparisonTrees : [];
    const minComp = Number(thresholds.minComparisonTrees || 3);
    if (comparisonTrees.length < minComp) {
      return NextResponse.json(
        { error: `At least ${minComp} comparison trees are required.` },
        { status: 400 }
      );
    }

    const measurements = {
      heightM: Number(body.measurements?.heightM),
      gbhCm: Number(body.measurements?.gbhCm),
      clearBoleM: Number(body.measurements?.clearBoleM),
      approxAgeYrs: body.measurements?.approxAgeYrs
        ? Number(body.measurements.approxAgeYrs)
        : null,
    };
    if (!measurements.heightM || !measurements.gbhCm || Number.isNaN(measurements.clearBoleM)) {
      return NextResponse.json(
        { error: 'Height, GBH, and clear bole measurements are required.' },
        { status: 400 }
      );
    }

    const ratings = {
      stemStraightness: Number(body.ratings?.stemStraightness ?? 0),
      branchingCrown: Number(body.ratings?.branchingCrown ?? 0),
      health: Number(body.ratings?.health ?? 0),
      seedBearing: Number(body.ratings?.seedBearing ?? 0),
    };

    const originalScore = calculateSelectionScore({
      measurements,
      comparisonTrees,
      ratings,
      thresholds,
    });

    // Check jurisdiction mismatch flag (if user belongs to another district/range)
    const outsideJurisdictionFlag = Boolean(
      (user.jurisdiction?.district && assignedDistrict !== user.jurisdiction.district) ||
        (geoInfo.range && user.jurisdiction?.range && geoInfo.range !== user.jurisdiction.range)
    );

    // Check same-species spacing warning
    const spacingCheck = await checkSameSpeciesSpacing({
      lat,
      lng,
      speciesId: species._id,
      minSpacingM: Number(thresholds.minSameSpeciesSpacingM || 100),
    });

    const treeCode = await generateTreeCode(assignedDistrict);
    const firstExif = uploadedPhotos[0]?.exifMeta || {};

    const tree = await MotherTree.create({
      treeCode,
      clientTempId: body.clientTempId || undefined,
      speciesId: species._id,
      taggerId: user._id,
      status: 'TAGGED',
      location: { type: 'Point', coordinates: [lng, lat] },
      deviceGps: { lat, lng, accuracyM },
      exifGps: {
        lat: firstExif.lat ?? null,
        lng: firstExif.lng ?? null,
      },
      assignedDistrict,
      assignedRange: geoInfo.range || body.declaredRange || user.jurisdiction?.range || '',
      assignedBeat: geoInfo.beat || body.declaredBeat || user.jurisdiction?.beat || '',
      declaredRange: (body.declaredRange || user.jurisdiction?.range || '').trim(),
      declaredBeat: (body.declaredBeat || user.jurisdiction?.beat || '').trim(),
      compartment: (body.compartment || '').trim(),
      physicalTagNo: (body.physicalTagNo || '').trim(),
      locality: (body.locality || '').trim(),
      outsideJurisdictionFlag,
      spacingWarningFlag: spacingCheck.hasSpacingConflict,
      nearbyTreeCode: spacingCheck.nearbyTreeCode,
      measurements,
      comparisonTrees,
      ratings,
      originalScore,
      photos: uploadedPhotos,
    });

    await logAuditEvent({
      entityType: 'TREE',
      entityId: tree._id,
      entityCode: tree.treeCode,
      action: 'TREE_TAGGED',
      actor: user,
      newValue: {
        status: tree.status,
        assignedDistrict: tree.assignedDistrict,
        score: originalScore.total,
        verdict: originalScore.verdict,
      },
      note: outsideJurisdictionFlag
        ? 'Flagged: GPS lies outside tagger jurisdiction.'
        : 'Candidate tree registered.',
    });

    const populated = await MotherTree.findById(tree._id)
      .populate('speciesId', 'code botanicalName englishName marathiName')
      .populate('taggerId', 'name role')
      .lean();

    return NextResponse.json({ tree: populated }, { status: 201 });
  } catch (err) {
    console.error('Trees POST error:', err);
    return NextResponse.json({ error: err.message || 'Failed to register tree.' }, { status: 500 });
  }
}
