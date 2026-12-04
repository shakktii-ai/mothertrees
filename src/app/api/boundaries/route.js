import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import { ensureMasterData } from '@/lib/seedEngine';
import Boundary from '@/models/Boundary';
import { MAHARASHTRA_DISTRICTS_36 } from '@/data/maharashtraBoundaries';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const level = searchParams.get('level');
    const districtName = searchParams.get('district');
    const includeGeometry = searchParams.get('geometry') !== 'false';

    if (!process.env.MONGODB_URI && level === 'DISTRICT') {
      return NextResponse.json({
        boundaries: MAHARASHTRA_DISTRICTS_36.map((d) =>
          includeGeometry ? d : { code: d.code, name: d.name, nameMr: d.nameMr, level: d.level }
        ),
      });
    }

    await connectDB();
    await ensureMasterData();

    const filter = {};
    if (level) filter.level = level;
    if (districtName) filter.districtName = districtName;

    const projection = includeGeometry ? {} : { geometry: 0 };
    const boundaries = await Boundary.find(filter, projection).sort({ level: 1, name: 1 }).lean();

    return NextResponse.json(
      { boundaries },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
      }
    );
  } catch (err) {
    console.error('Boundaries GET error:', err);
    return NextResponse.json({ error: 'Failed to load boundaries.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const body = await request.json();

    // Supports single boundary or GeoJSON FeatureCollection import
    const features =
      body.type === 'FeatureCollection' && Array.isArray(body.features)
        ? body.features
        : [body];

    let imported = 0;
    for (const item of features) {
      const props = item.properties || item;
      const geometry = item.geometry;
      const level = (props.level || body.defaultLevel || 'RANGE').toUpperCase();
      const name = (props.name || props.NAME || '').trim();
      const code = (
        props.code ||
        `${level.slice(0, 3)}-${name.replace(/\s+/g, '-').toUpperCase()}`
      ).trim();

      if (!name || !geometry?.type || !geometry?.coordinates) continue;

      await Boundary.updateOne(
        { code },
        {
          $set: {
            level,
            code,
            name,
            nameMr: props.nameMr || '',
            parentCode: props.parentCode || '',
            districtName: props.districtName || (level === 'DISTRICT' ? name : body.districtName || ''),
            rangeName: props.rangeName || (level === 'RANGE' ? name : ''),
            geometry,
            isSample: false,
          },
        },
        { upsert: true }
      );
      imported++;
    }

    await logAuditEvent({
      entityType: 'BOUNDARY',
      action: 'BOUNDARIES_IMPORTED',
      actor: user,
      newValue: { imported },
      note: `Imported/updated ${imported} boundary polygons.`,
    });

    return NextResponse.json({ imported });
  } catch (err) {
    console.error('Boundaries POST error:', err);
    return NextResponse.json({ error: 'Failed to import boundaries.' }, { status: 500 });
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
      return NextResponse.json({ error: 'Boundary id is required.' }, { status: 400 });
    }
    const deleted = await Boundary.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json({ error: 'Boundary not found.' }, { status: 404 });
    }
    await logAuditEvent({
      entityType: 'BOUNDARY',
      entityId: deleted._id,
      entityCode: deleted.code,
      action: 'BOUNDARY_DELETED',
      actor: user,
      previousValue: { name: deleted.name, level: deleted.level },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Boundaries DELETE error:', err);
    return NextResponse.json({ error: 'Failed to remove boundary.' }, { status: 500 });
  }
}
