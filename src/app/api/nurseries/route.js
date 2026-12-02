import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import Nursery from '@/models/Nursery';

export async function GET(request) {
  try {
    const { user, errorResponse } = await requireAuth({ requireApproved: false });
    if (errorResponse) return errorResponse;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const district = searchParams.get('district');

    const filter = {};
    if (user.role !== 'ADMIN' && user.jurisdiction?.district) {
      filter.district = user.jurisdiction.district;
    } else if (district) {
      filter.district = district;
    }

    const nurseries = await Nursery.find(filter).sort({ district: 1, name: 1 }).lean();
    return NextResponse.json({ nurseries });
  } catch (err) {
    console.error('Nurseries GET error:', err);
    return NextResponse.json({ error: 'Failed to load nurseries.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['ADMIN', 'DCF'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const body = await request.json();
    const name = (body.name || '').trim();
    const code = (body.code || '').trim().toUpperCase();
    const district =
      user.role === 'DCF' ? user.jurisdiction?.district : (body.district || '').trim();
    const range = (body.range || '').trim();
    const lat = Number(body.lat);
    const lng = Number(body.lng);

    if (!name || !code || !district || Number.isNaN(lat) || Number.isNaN(lng)) {
      return NextResponse.json(
        { error: 'Name, code, district, and GPS coordinates are required.' },
        { status: 400 }
      );
    }

    const exists = await Nursery.findOne({ code });
    if (exists) {
      return NextResponse.json({ error: `Nursery code ${code} already exists.` }, { status: 409 });
    }

    const nursery = await Nursery.create({
      name,
      code,
      district,
      range,
      location: { type: 'Point', coordinates: [lng, lat] },
      capacitySaplings: Number(body.capacitySaplings || 50000),
      contactPerson: (body.contactPerson || '').trim(),
      contactMobile: (body.contactMobile || '').trim(),
      isActive: true,
    });

    await logAuditEvent({
      entityType: 'NURSERY',
      entityId: nursery._id,
      entityCode: nursery.code,
      action: 'NURSERY_CREATED',
      actor: user,
      newValue: nursery,
    });

    return NextResponse.json({ nursery }, { status: 201 });
  } catch (err) {
    console.error('Nurseries POST error:', err);
    return NextResponse.json({ error: 'Failed to create nursery.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Nursery id is required.' }, { status: 400 });
    }
    const deleted = await Nursery.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json({ error: 'Nursery not found.' }, { status: 404 });
    }
    await logAuditEvent({
      entityType: 'NURSERY',
      entityId: deleted._id,
      entityCode: deleted.code,
      action: 'NURSERY_DELETED',
      actor: user,
      previousValue: { name: deleted.name },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Nurseries DELETE error:', err);
    return NextResponse.json({ error: 'Failed to delete nursery.' }, { status: 500 });
  }
}
