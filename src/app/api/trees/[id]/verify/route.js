import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth, buildTreeScopeFilter } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import MotherTree from '@/models/MotherTree';

export async function POST(request, context) {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['RFO', 'ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const { id } = await context.params;
    const body = await request.json();
    const { action, note = '', returnReason = '', verifierGps = null } = body;

    if (!['VERIFY', 'RETURN'].includes(action)) {
      return NextResponse.json({ error: 'Action must be VERIFY or RETURN.' }, { status: 400 });
    }

    const scopeFilter = buildTreeScopeFilter(user);
    const tree = await MotherTree.findOne({ $and: [{ _id: id }, scopeFilter] });
    if (!tree) {
      return NextResponse.json(
        { error: 'Tree not found or outside your range jurisdiction.' },
        { status: 404 }
      );
    }

    // Hard Rule: Verifier must be a different user from the tagger
    if (String(tree.taggerId) === String(user._id)) {
      return NextResponse.json(
        { error: 'Self-verification is prohibited. Another RFO must verify this tree.' },
        { status: 403 }
      );
    }

    if (!['TAGGED', 'RETURNED'].includes(tree.status)) {
      return NextResponse.json(
        { error: `Cannot verify/return a tree in status ${tree.status}.` },
        { status: 400 }
      );
    }

    const prevStatus = tree.status;

    if (action === 'RETURN') {
      if (!returnReason.trim()) {
        return NextResponse.json({ error: 'Return reason is mandatory.' }, { status: 400 });
      }
      tree.status = 'RETURNED';
      tree.verification = {
        verifierId: user._id,
        verifiedAt: new Date(),
        verifierGps: verifierGps || { lat: null, lng: null, accuracyM: null },
        sameUserFlag: false,
        note: note.trim(),
        returnReason: returnReason.trim(),
      };
    } else {
      const lat = Number(verifierGps?.lat);
      const lng = Number(verifierGps?.lng);
      if (Number.isNaN(lat) || Number.isNaN(lng)) {
        return NextResponse.json(
          { error: 'RFO field verification requires capturing your current GPS coordinates.' },
          { status: 400 }
        );
      }
      tree.status = 'VERIFIED';
      tree.verification = {
        verifierId: user._id,
        verifiedAt: new Date(),
        verifierGps: {
          lat,
          lng,
          accuracyM: verifierGps?.accuracyM ? Number(verifierGps.accuracyM) : null,
        },
        sameUserFlag: false,
        note: note.trim(),
        returnReason: '',
      };
    }

    await tree.save();

    await logAuditEvent({
      entityType: 'TREE',
      entityId: tree._id,
      entityCode: tree.treeCode,
      action: action === 'VERIFY' ? 'RFO_VERIFIED' : 'RFO_RETURNED',
      actor: user,
      previousValue: { status: prevStatus },
      newValue: { status: tree.status, verifierGps: tree.verification.verifierGps },
      note: action === 'VERIFY' ? note.trim() : returnReason.trim(),
    });

    return NextResponse.json({ tree });
  } catch (err) {
    console.error('Verify POST error:', err);
    return NextResponse.json({ error: 'Verification action failed.' }, { status: 500 });
  }
}
