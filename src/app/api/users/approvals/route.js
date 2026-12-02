import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth, canApproveUser } from '@/lib/auth';
import { getEffectiveThresholds } from '@/lib/thresholds';
import { logAuditEvent } from '@/lib/audit';
import User from '@/models/User';

export async function GET() {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['RFO', 'ACF', 'DCF', 'ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const thresholds = await getEffectiveThresholds(user.jurisdiction?.district || '');

    const query =
      user.role === 'ADMIN'
        ? {}
        : { 'jurisdiction.district': user.jurisdiction?.district || '__NONE__' };

    const candidates = await User.find(query)
      .select('-passwordHash')
      .sort({ status: 1, createdAt: -1 })
      .lean();

    const eligible = candidates.filter((target) =>
      canApproveUser(user, target, Boolean(thresholds.acfFallbackApprover))
    );

    return NextResponse.json({
      users: eligible,
      acfFallbackApprover: Boolean(thresholds.acfFallbackApprover),
    });
  } catch (err) {
    console.error('Approvals GET error:', err);
    return NextResponse.json({ error: 'Failed to load approval queue.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['RFO', 'ACF', 'DCF', 'ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const body = await request.json();
    const { targetUserId, action, reason = '' } = body;

    if (!targetUserId || !['APPROVE', 'REJECT', 'DEACTIVATE', 'REACTIVATE', 'APPROVE_TRANSFER', 'REJECT_TRANSFER'].includes(action)) {
      return NextResponse.json({ error: 'Invalid approval action.' }, { status: 400 });
    }

    const target = await User.findById(targetUserId).select('-passwordHash');
    if (!target) {
      return NextResponse.json({ error: 'Target user not found.' }, { status: 404 });
    }

    const thresholds = await getEffectiveThresholds(target.jurisdiction?.district || '');
    if (!canApproveUser(user, target, Boolean(thresholds.acfFallbackApprover))) {
      return NextResponse.json(
        { error: 'You are not authorized to manage this user.' },
        { status: 403 }
      );
    }

    const prevStatus = target.status;

    if (action === 'REJECT' && !reason.trim()) {
      return NextResponse.json({ error: 'Rejection reason is mandatory.' }, { status: 400 });
    }
    if (action === 'DEACTIVATE' && !reason.trim()) {
      return NextResponse.json({ error: 'Deactivation reason is mandatory.' }, { status: 400 });
    }

    if (action === 'APPROVE' || action === 'REACTIVATE') {
      target.status = 'APPROVED';
      target.approvedBy = user._id;
      target.approvedAt = new Date();
      target.rejectionReason = '';
      target.deactivationReason = '';
    } else if (action === 'REJECT') {
      target.status = 'REJECTED';
      target.rejectionReason = reason.trim();
    } else if (action === 'DEACTIVATE') {
      target.status = 'INACTIVE';
      target.deactivationReason = reason.trim();
    } else if (action === 'APPROVE_TRANSFER') {
      if (target.transferRequest?.status !== 'PENDING') {
        return NextResponse.json({ error: 'No pending transfer request.' }, { status: 400 });
      }
      target.jurisdiction = {
        state: 'Maharashtra',
        district: target.transferRequest.requestedDistrict,
        range: target.transferRequest.requestedRange || '',
        beat: target.transferRequest.requestedBeat || '',
      };
      target.transferRequest.status = 'APPROVED';
    } else if (action === 'REJECT_TRANSFER') {
      target.transferRequest.status = 'REJECTED';
    }

    await target.save();

    await logAuditEvent({
      entityType: 'USER',
      entityId: target._id,
      entityCode: target.email,
      action: `USER_${action}`,
      actor: user,
      previousValue: { status: prevStatus },
      newValue: { status: target.status },
      note: reason.trim(),
    });

    return NextResponse.json({ user: target });
  } catch (err) {
    console.error('Approvals POST error:', err);
    return NextResponse.json({ error: 'Failed to process user approval.' }, { status: 500 });
  }
}
