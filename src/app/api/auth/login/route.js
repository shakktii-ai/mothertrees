import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifyPassword, signSessionToken, setSessionCookie } from '@/lib/auth';
import { ensureMasterData } from '@/lib/seedEngine';
import User from '@/models/User';

export async function POST(request) {
  try {
    await connectDB();
    await ensureMasterData();

    const body = await request.json();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    if (user.status === 'REJECTED' || user.status === 'INACTIVE') {
      return NextResponse.json(
        { error: `Your account is ${user.status.toLowerCase()}. ${user.rejectionReason || user.deactivationReason || ''}`.trim() },
        { status: 403 }
      );
    }

    const token = await signSessionToken(user);
    const safeUser = {
      _id: user._id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      role: user.role,
      status: user.status,
      jurisdiction: user.jurisdiction,
    };

    const res = NextResponse.json({ user: safeUser });
    setSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Failed to sign in.' }, { status: 500 });
  }
}
