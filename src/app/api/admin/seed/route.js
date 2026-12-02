import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { seedFullDemoData, clearAllSampleData } from '@/lib/seedEngine';

export async function POST(request) {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['ADMIN'],
    });
    if (errorResponse) return errorResponse;

    const body = await request.json();
    if (body.action === 'SEED_DEMO') {
      await seedFullDemoData();
      return NextResponse.json({ ok: true, message: 'Sample data seeded successfully.' });
    }

    if (body.action === 'CLEAR_SAMPLE') {
      if (!body.confirm) {
        return NextResponse.json({ error: 'Confirmation is required.' }, { status: 400 });
      }
      const deletedCount = await clearAllSampleData(user);
      return NextResponse.json({
        ok: true,
        deletedCount,
        message: `Removed ${deletedCount} sample records.`,
      });
    }

    return NextResponse.json({ error: 'Invalid admin seed action.' }, { status: 400 });
  } catch (err) {
    console.error('Admin seed POST error:', err);
    return NextResponse.json({ error: 'Action failed.' }, { status: 500 });
  }
}
