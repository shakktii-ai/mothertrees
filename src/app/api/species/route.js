import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import { ensureMasterData } from '@/lib/seedEngine';
import Species from '@/models/Species';

function levenshtein(a, b) {
  const s1 = a.toLowerCase();
  const s2 = b.toLowerCase();
  const m = s1.length;
  const n = s2.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        s1[i - 1] === s2[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

function fuzzyMatchScore(species, q) {
  const query = q.toLowerCase().trim();
  const fields = [
    species.code,
    species.botanicalName,
    species.englishName,
    species.marathiName,
    species.family,
  ].filter(Boolean);

  for (const f of fields) {
    const fl = f.toLowerCase();
    if (fl.includes(query)) return 0; // exact substring match
  }

  let best = 99;
  for (const f of fields) {
    const words = f.toLowerCase().split(/[\s/]+/);
    for (const w of words) {
      const dist = levenshtein(query, w.slice(0, Math.max(query.length, 3)));
      if (dist < best) best = dist;
    }
  }
  return best;
}

export async function GET(request) {
  try {
    await connectDB();
    await ensureMasterData();

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim();
    const includeInactive = searchParams.get('includeInactive') === 'true';

    const filter = includeInactive ? {} : { isActive: true };
    const all = await Species.find(filter).sort({ code: 1 }).lean();

    if (!q) {
      return NextResponse.json(
        { species: all },
        {
          headers: includeInactive
            ? undefined
            : { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600' },
        }
      );
    }

    const maxAllowedDist = q.length <= 4 ? 1 : 2;
    const matched = all
      .map((sp) => ({ sp, score: fuzzyMatchScore(sp, q) }))
      .filter((x) => x.score <= maxAllowedDist)
      .sort((a, b) => a.score - b.score)
      .map((x) => x.sp);

    return NextResponse.json({ species: matched });
  } catch (err) {
    console.error('Species GET error:', err);
    return NextResponse.json({ error: 'Failed to load species.' }, { status: 500 });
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
    const code = (body.code || '').trim().toUpperCase();
    const botanicalName = (body.botanicalName || '').trim();
    const englishName = (body.englishName || '').trim();
    const marathiName = (body.marathiName || '').trim();
    const family = (body.family || '').trim();
    const collectionMonths = Array.isArray(body.collectionMonths)
      ? body.collectionMonths.map(Number).filter((m) => m >= 1 && m <= 12)
      : [];
    const isShortViability = Boolean(body.isShortViability);

    if (!code || !botanicalName || !englishName || !marathiName || !family) {
      return NextResponse.json(
        { error: 'Code, botanical, English, Marathi names, and family are required.' },
        { status: 400 }
      );
    }

    const exists = await Species.findOne({ code });
    if (exists) {
      return NextResponse.json({ error: `Species code ${code} already exists.` }, { status: 409 });
    }

    const created = await Species.create({
      code,
      botanicalName,
      englishName,
      marathiName,
      family,
      collectionMonths,
      isShortViability,
      isActive: true,
    });

    await logAuditEvent({
      entityType: 'SPECIES',
      entityId: created._id,
      entityCode: created.code,
      action: 'SPECIES_CREATED',
      actor: user,
      newValue: created,
    });

    return NextResponse.json({ species: created }, { status: 201 });
  } catch (err) {
    console.error('Species POST error:', err);
    return NextResponse.json({ error: 'Failed to create species.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const body = await request.json();
    const { id, ...updates } = body;
    if (!id) {
      return NextResponse.json({ error: 'Species id is required.' }, { status: 400 });
    }

    const existing = await Species.findById(id).lean();
    if (!existing) {
      return NextResponse.json({ error: 'Species not found.' }, { status: 404 });
    }

    const allowedFields = {};
    if (updates.botanicalName !== undefined) allowedFields.botanicalName = String(updates.botanicalName).trim();
    if (updates.englishName !== undefined) allowedFields.englishName = String(updates.englishName).trim();
    if (updates.marathiName !== undefined) allowedFields.marathiName = String(updates.marathiName).trim();
    if (updates.family !== undefined) allowedFields.family = String(updates.family).trim();
    if (updates.isShortViability !== undefined) allowedFields.isShortViability = Boolean(updates.isShortViability);
    if (updates.isActive !== undefined) allowedFields.isActive = Boolean(updates.isActive);
    if (Array.isArray(updates.collectionMonths)) {
      allowedFields.collectionMonths = updates.collectionMonths
        .map(Number)
        .filter((m) => m >= 1 && m <= 12);
    }

    const updated = await Species.findByIdAndUpdate(id, allowedFields, { new: true }).lean();

    await logAuditEvent({
      entityType: 'SPECIES',
      entityId: updated._id,
      entityCode: updated.code,
      action: 'SPECIES_UPDATED',
      actor: user,
      previousValue: existing,
      newValue: updated,
    });

    return NextResponse.json({ species: updated });
  } catch (err) {
    console.error('Species PATCH error:', err);
    return NextResponse.json({ error: 'Failed to update species.' }, { status: 500 });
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
      return NextResponse.json({ error: 'Species id is required.' }, { status: 400 });
    }
    const deleted = await Species.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json({ error: 'Species not found.' }, { status: 404 });
    }
    await logAuditEvent({
      entityType: 'SPECIES',
      entityId: deleted._id,
      entityCode: deleted.code,
      action: 'SPECIES_DELETED',
      actor: user,
      previousValue: { englishName: deleted.englishName },
      note: 'Species deleted by Administrator.',
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Species DELETE error:', err);
    return NextResponse.json({ error: 'Failed to delete species.' }, { status: 500 });
  }
}
