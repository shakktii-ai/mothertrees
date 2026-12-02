import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import User from '@/models/User';

export async function POST(request) {
  try {
    const { user, errorResponse } = await requireAuth({ requireApproved: true });
    if (errorResponse) return errorResponse;

    await connectDB();
    const body = await request.json();
    const requestedDistrict = (body.district || '').trim();
    const requestedRange = (body.range || '').trim();
    const requestedBeat = (body.beat || '').trim();

    if (!requestedDistrict) {
      return NextResponse.json({ error: 'Target district is required.' }, { status: 400 });
    }

    const updated = await User.findByIdAndUpdate(
      user._id,
      {
        $set: {
          transferRequest: {
            requestedDistrict,
            requestedRange,
            requestedBeat,
            status: 'PENDING',
            requestedAt: new Date(),
          },
        },
      },
      { new: true }
    )
      .select('-passwordHash')
      .lean();

    await logAuditEvent({
      entityType: 'USER',
      entityId: user._id,
      entityCode: user.email,
      action: 'TRANSFER_REQUESTED',
      actor: user,
      previousValue: user.jurisdiction,
      newValue: updated.transferRequest,
      note: 'Jurisdiction transfer request submitted for supervisor approval.',
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error('Transfer request error:', err);
    return NextResponse.json({ error: 'Failed to submit transfer request.' }, { status: 500 });
  }
}
