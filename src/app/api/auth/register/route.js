import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { hashPassword, signSessionToken, setSessionCookie } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import { ensureMasterData } from '@/lib/seedEngine';
import { getEffectiveThresholds } from '@/lib/thresholds';
import User, { ROLES } from '@/models/User';

export async function POST(request) {
  try {
    await connectDB();
    await ensureMasterData();

    const thresholds = await getEffectiveThresholds('');
    if (!thresholds.allowSelfRegistration) {
      return NextResponse.json(
        {
          error:
            'Public self-registration is disabled. Please ask the State Administrator to create your account.',
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const name = (body.name || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    const mobile = (body.mobile || '').trim();
    const role = ROLES.includes(body.role) ? body.role : 'BEAT_GUARD';
    const district = (body.district || '').trim();
    const range = (body.range || '').trim();
    const beat = (body.beat || '').trim();

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        { error: 'Name, valid email, and password (min 6 characters) are required.' },
        { status: 400 }
      );
    }

    if (role !== 'ADMIN' && !district) {
      return NextResponse.json(
        { error: 'District is required for field and division roles.' },
        { status: 400 }
      );
    }

    const exists = await User.findOne({ email });
    if (exists) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);
    const user = await User.create({
      name,
      email,
      passwordHash,
      mobile,
      role,
      status: 'PENDING',
      jurisdiction: {
        state: 'Maharashtra',
        district,
        range,
        beat,
      },
    });

    await logAuditEvent({
      entityType: 'USER',
      entityId: user._id,
      entityCode: user.email,
      action: 'USER_REGISTERED',
      actor: user,
      newValue: { role: user.role, status: user.status, jurisdiction: user.jurisdiction },
      note: 'New account submitted for hierarchical approval.',
    });

    const token = await signSessionToken(user);
    const res = NextResponse.json(
      {
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          mobile: user.mobile,
          role: user.role,
          status: user.status,
          jurisdiction: user.jurisdiction,
        },
      },
      { status: 201 }
    );
    setSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error('Register error:', err);
    return NextResponse.json({ error: 'Registration failed.' }, { status: 500 });
  }
}
