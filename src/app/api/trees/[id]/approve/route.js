import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth, buildTreeScopeFilter } from '@/lib/auth';
import { getEffectiveThresholds } from '@/lib/thresholds';
import { logAuditEvent } from '@/lib/audit';
import MotherTree from '@/models/MotherTree';

export async function POST(request, context) {
  try {
    const { user, errorResponse } = await requireAuth({
      requireApproved: true,
      allowedRoles: ['DCF', 'ADMIN'],
    });
    if (errorResponse) return errorResponse;

    await connectDB();
    const { id } = await context.params;
    const body = await request.json();
    const {
      action,
      reason = '',
      belowThresholdJustification = '',
    } = body;

    if (!['APPROVE', 'REJECT', 'WITHDRAW'].includes(action)) {
      return NextResponse.json(
        { error: 'Action must be APPROVE, REJECT, or WITHDRAW.' },
        { status: 400 }
      );
    }

    const scopeFilter = buildTreeScopeFilter(user);
    const tree = await MotherTree.findOne({ $and: [{ _id: id }, scopeFilter] });
    if (!tree) {
      return NextResponse.json(
        { error: 'Tree not found or outside your district jurisdiction.' },
        { status: 404 }
      );
    }

    const thresholds = await getEffectiveThresholds(tree.assignedDistrict);
    const prevStatus = tree.status;

    if (action === 'APPROVE') {
      if (tree.status !== 'VERIFIED') {
        return NextResponse.json(
          { error: 'Only RFO-verified trees can be approved as Plus Trees.' },
          { status: 400 }
        );
      }

      const belowCutoff =
        Number(tree.originalScore?.total || 0) < Number(thresholds.plusTreeMinScore || 70);
      if (belowCutoff && !belowThresholdJustification.trim()) {
        return NextResponse.json(
          {
            error: `Tree score (${tree.originalScore?.total}) is below Plus threshold (${thresholds.plusTreeMinScore}). Written justification is mandatory.`,
          },
          { status: 400 }
        );
      }

      tree.status = 'APPROVED';
      tree.approval = {
        approverId: user._id,
        approvedAt: new Date(),
        decision: 'APPROVED',
        reason: reason.trim(),
        belowThresholdJustification: belowThresholdJustification.trim(),
        withdrawnAt: null,
        withdrawReason: '',
      };
    } else if (action === 'REJECT') {
      if (tree.status !== 'VERIFIED') {
        return NextResponse.json(
          { error: 'Only verified trees can be rejected in the DCF queue.' },
          { status: 400 }
        );
      }
      if (!reason.trim()) {
        return NextResponse.json({ error: 'Rejection reason is mandatory.' }, { status: 400 });
      }
      tree.status = 'REJECTED';
      tree.approval = {
        approverId: user._id,
        approvedAt: new Date(),
        decision: 'REJECTED',
        reason: reason.trim(),
        belowThresholdJustification: '',
        withdrawnAt: null,
        withdrawReason: '',
      };
    } else if (action === 'WITHDRAW') {
      if (tree.status !== 'APPROVED') {
        return NextResponse.json(
          { error: 'Only currently approved Plus Trees can be withdrawn.' },
          { status: 400 }
        );
      }
      if (!reason.trim()) {
        return NextResponse.json({ error: 'Withdrawal reason is mandatory.' }, { status: 400 });
      }
      tree.status = 'WITHDRAWN';
      tree.approval = {
        ...tree.approval,
        decision: 'WITHDRAWN',
        withdrawnAt: new Date(),
        withdrawReason: reason.trim(),
      };
    }

    await tree.save();

    await logAuditEvent({
      entityType: 'TREE',
      entityId: tree._id,
      entityCode: tree.treeCode,
      action: `DCF_${action}`,
      actor: user,
      previousValue: { status: prevStatus },
      newValue: { status: tree.status },
      note: reason.trim() || belowThresholdJustification.trim(),
    });

    return NextResponse.json({ tree });
  } catch (err) {
    console.error('Approve POST error:', err);
    return NextResponse.json({ error: 'DCF approval action failed.' }, { status: 500 });
  }
}
