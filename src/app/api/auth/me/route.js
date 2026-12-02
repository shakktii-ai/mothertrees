import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getEffectiveThresholds } from '@/lib/thresholds';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ user: null }, { status: 200 });
    }
    const thresholds = await getEffectiveThresholds(user.jurisdiction?.district || '');
    return NextResponse.json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        status: user.status,
        jurisdiction: user.jurisdiction,
        rejectionReason: user.rejectionReason,
        transferRequest: user.transferRequest,
      },
      thresholds,
    });
  } catch (err) {
    console.error('Auth me error:', err);
    return NextResponse.json({ user: null }, { status: 500 });
  }
}
