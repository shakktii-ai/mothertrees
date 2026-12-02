import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { getEffectiveThresholds } from '@/lib/thresholds';
import { logAuditEvent } from '@/lib/audit';
import ThresholdConfig from '@/models/ThresholdConfig';
import AuditEvent from '@/models/AuditEvent';

export async function GET(request) {
  try {
    const { user, errorResponse } = await requireAuth({ requireApproved: false });
    if (errorResponse) return errorResponse;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const district =
      user.role === 'ADMIN'
        ? searchParams.get('district') || ''
        : user.jurisdiction?.district || '';

    const effective = await getEffectiveThresholds(district);
    const stateDefault = await ThresholdConfig.findOne({ scope: 'STATE_DEFAULT' }).lean();
    const districtOverrides = await ThresholdConfig.find({ scope: 'DISTRICT' }).lean();
    const auditLogs = await AuditEvent.find({ entityType: 'THRESHOLD' })
      .sort({ timestamp: -1 })
      .limit(30)
      .lean();

    return NextResponse.json({
      effective,
      stateDefault,
      districtOverrides,
      auditLogs,
    });
  } catch (err) {
    console.error('Thresholds GET error:', err);
    return NextResponse.json({ error: 'Failed to load thresholds.' }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['DCF', 'ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const body = await request.json();

    let scope = body.scope === 'STATE_DEFAULT' ? 'STATE_DEFAULT' : 'DISTRICT';
    let districtName = (body.districtName || '').trim();

    if (user.role === 'DCF') {
      scope = 'DISTRICT';
      districtName = user.jurisdiction?.district || '';
      if (!districtName) {
        return NextResponse.json({ error: 'DCF district is not assigned.' }, { status: 400 });
      }
    }

    if (scope === 'STATE_DEFAULT') districtName = '';

    const prev = await ThresholdConfig.findOne({ scope, districtName }).lean();
    const numericKeys = [
      'plusTreeMinScore',
      'candidateMinScore',
      'heightSuperiorityPct',
      'gbhSuperiorityPct',
      'minSameSpeciesSpacingM',
      'comparisonRadiusM',
      'minComparisonTrees',
      'remindBeforeSeasonDays',
      'missedSeasonVisibilityDays',
      'shortViabilityMaxDays',
      'germinationDueDays',
      'gpsAccuracyWarningM',
    ];

    const patch = { scope, districtName, updatedBy: user._id };
    for (const k of numericKeys) {
      if (body[k] !== undefined && body[k] !== '') {
        patch[k] = Number(body[k]);
      }
    }
    if (body.acfFallbackApprover !== undefined && (user.role === 'ADMIN' || user.role === 'DCF')) {
      patch.acfFallbackApprover = Boolean(body.acfFallbackApprover);
    }
    if (body.allowSelfRegistration !== undefined && user.role === 'ADMIN') {
      patch.allowSelfRegistration = Boolean(body.allowSelfRegistration);
    }

    const updated = await ThresholdConfig.findOneAndUpdate(
      { scope, districtName },
      { $set: patch },
      { upsert: true, new: true }
    ).lean();

    await logAuditEvent({
      entityType: 'THRESHOLD',
      entityId: updated._id,
      entityCode: districtName || 'STATE_DEFAULT',
      action: 'THRESHOLD_UPDATED',
      actor: user,
      previousValue: prev,
      newValue: updated,
      note: body.note || `Updated ${scope} thresholds`,
    });

    return NextResponse.json({ threshold: updated });
  } catch (err) {
    console.error('Thresholds PUT error:', err);
    return NextResponse.json({ error: 'Failed to update thresholds.' }, { status: 500 });
  }
}
