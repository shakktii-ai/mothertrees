import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth, hashPassword } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import User, { ROLES, USER_STATUSES } from '@/models/User';

export async function GET(request) {
  try {
    const { errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const role = searchParams.get('role') || '';
    const status = searchParams.get('status') || '';
    const q = (searchParams.get('q') || '').trim();

    const filter = {};
    if (role) filter.role = role;
    if (status) filter.status = status;
    if (q) {
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
        { 'jurisdiction.district': { $regex: q, $options: 'i' } },
        { 'jurisdiction.range': { $regex: q, $options: 'i' } },
      ];
    }

    const users = await User.find(filter)
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ users });
  } catch (err) {
    console.error('Admin users GET error:', err);
    return NextResponse.json({ error: 'Failed to load users.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { user: admin, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const body = await request.json();
    const name = (body.name || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    const mobile = (body.mobile || '').trim();
    const role = ROLES.includes(body.role) ? body.role : 'BEAT_GUARD';
    const status = USER_STATUSES.includes(body.status) ? body.status : 'APPROVED';
    const district = (body.district || '').trim();
    const range = (body.range || '').trim();
    const beat = (body.beat || '').trim();

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        { error: 'Name, email, and password (min 6 characters) are required.' },
        { status: 400 }
      );
    }

    if (role !== 'ADMIN' && !district) {
      return NextResponse.json(
        { error: 'District is required for non-admin roles.' },
        { status: 400 }
      );
    }

    const exists = await User.findOne({ email });
    if (exists) {
      return NextResponse.json({ error: 'A user with this email already exists.' }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);
    const created = await User.create({
      name,
      email,
      passwordHash,
      mobile,
      role,
      status,
      jurisdiction: {
        state: 'Maharashtra',
        district: role === 'ADMIN' ? '' : district,
        range: role === 'ADMIN' ? '' : range,
        beat: role === 'ADMIN' ? '' : beat,
      },
      approvedBy: admin._id,
      approvedAt: status === 'APPROVED' ? new Date() : null,
      isSample: false,
    });

    await logAuditEvent({
      entityType: 'USER',
      entityId: created._id,
      entityCode: created.email,
      action: 'ADMIN_USER_CREATED',
      actor: admin,
      newValue: {
        role: created.role,
        status: created.status,
        jurisdiction: created.jurisdiction,
      },
      note: 'User created directly by State Administrator.',
    });

    const safeUser = created.toObject();
    delete safeUser.passwordHash;
    return NextResponse.json({ user: safeUser }, { status: 201 });
  } catch (err) {
    console.error('Admin users POST error:', err);
    return NextResponse.json({ error: 'Failed to create user.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const { user: admin, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const body = await request.json();
    const { id } = body;
    if (!id) {
      return NextResponse.json({ error: 'User id is required.' }, { status: 400 });
    }

    const target = await User.findById(id);
    if (!target) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const prev = {
      role: target.role,
      status: target.status,
      jurisdiction: target.jurisdiction,
    };

    if (body.name !== undefined) target.name = String(body.name).trim();
    if (body.mobile !== undefined) target.mobile = String(body.mobile).trim();
    if (ROLES.includes(body.role)) target.role = body.role;
    if (USER_STATUSES.includes(body.status)) target.status = body.status;
    if (body.district !== undefined || body.range !== undefined || body.beat !== undefined) {
      target.jurisdiction = {
        state: 'Maharashtra',
        district: body.district !== undefined ? String(body.district).trim() : target.jurisdiction?.district || '',
        range: body.range !== undefined ? String(body.range).trim() : target.jurisdiction?.range || '',
        beat: body.beat !== undefined ? String(body.beat).trim() : target.jurisdiction?.beat || '',
      };
    }
    if (body.newPassword && String(body.newPassword).length >= 6) {
      target.passwordHash = await hashPassword(String(body.newPassword));
    }

    await target.save();

    await logAuditEvent({
      entityType: 'USER',
      entityId: target._id,
      entityCode: target.email,
      action: 'ADMIN_USER_UPDATED',
      actor: admin,
      previousValue: prev,
      newValue: {
        role: target.role,
        status: target.status,
        jurisdiction: target.jurisdiction,
      },
    });

    const safeUser = target.toObject();
    delete safeUser.passwordHash;
    return NextResponse.json({ user: safeUser });
  } catch (err) {
    console.error('Admin users PATCH error:', err);
    return NextResponse.json({ error: 'Failed to update user.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { user: admin, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'User id is required.' }, { status: 400 });
    }
    if (String(id) === String(admin._id)) {
      return NextResponse.json({ error: 'You cannot delete your own admin account.' }, { status: 400 });
    }

    const deleted = await User.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    await logAuditEvent({
      entityType: 'USER',
      entityId: deleted._id,
      entityCode: deleted.email,
      action: 'ADMIN_USER_DELETED',
      actor: admin,
      previousValue: { name: deleted.name, role: deleted.role, email: deleted.email },
      note: 'User account removed by Administrator.',
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Admin users DELETE error:', err);
    return NextResponse.json({ error: 'Failed to remove user.' }, { status: 500 });
  }
}
