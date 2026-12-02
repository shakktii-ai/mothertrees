import bcrypt from 'bcryptjs';

export async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

/**
 * Role-based Mongo filter for Mother Trees (Section 7):
 * Beat Guard -> own beat (or range if beat unset)
 * Forester / RFO -> own range within district
 * ACF / DCF -> own district
 * ADMIN -> state-wide
 */
export function buildTreeScopeFilter(user) {
  if (!user || user.role === 'ADMIN') return {};
  const { district, range, beat } = user.jurisdiction || {};

  if (user.role === 'DCF' || user.role === 'ACF') {
    return district ? { assignedDistrict: district } : { _id: null };
  }
  if (user.role === 'RFO' || user.role === 'FORESTER') {
    if (!district || !range) return { _id: null };
    return {
      assignedDistrict: district,
      $or: [{ assignedRange: range }, { declaredRange: range }],
    };
  }
  if (user.role === 'BEAT_GUARD') {
    if (!district) return { _id: null };
    if (beat) {
      return {
        assignedDistrict: district,
        $or: [{ assignedBeat: beat }, { declaredBeat: beat }],
      };
    }
    if (range) {
      return {
        assignedDistrict: district,
        $or: [{ assignedRange: range }, { declaredRange: range }],
      };
    }
    return { taggerId: user._id };
  }
  return { _id: null };
}

/**
 * Role-based filter for Collection Reminders & Seed Lots (Section 7):
 */
export function buildRangeOrDistrictFilter(
  user,
  districtField = 'districtName',
  rangeField = 'rangeName'
) {
  if (!user || user.role === 'ADMIN') return {};
  const { district, range } = user.jurisdiction || {};

  if (user.role === 'DCF' || user.role === 'ACF') {
    return district ? { [districtField]: district } : { _id: null };
  }
  if (['RFO', 'FORESTER', 'BEAT_GUARD'].includes(user.role)) {
    if (!district) return { _id: null };
    if (range) {
      return { [districtField]: district, [rangeField]: range };
    }
    return { [districtField]: district };
  }
  return { _id: null };
}

/**
 * Dashboard & Needs-Attention District-level scope filter (Section 7).
 */
export function buildDistrictScopeFilter(user, districtField = 'assignedDistrict') {
  if (!user || user.role === 'ADMIN') return {};
  const district = user.jurisdiction?.district;
  return district ? { [districtField]: district } : { _id: null };
}

/**
 * Check whether an approver has authority over a target user request (Section 5.1).
 */
export function canApproveUser(approver, targetUser, acfFallbackApprover = false) {
  if (!approver || approver.status !== 'APPROVED') return false;
  if (String(approver._id) === String(targetUser._id)) return false;

  const targetRole = targetUser.role;
  const sameDistrict =
    approver.jurisdiction?.district &&
    approver.jurisdiction.district === targetUser.jurisdiction?.district;
  const sameRange =
    sameDistrict &&
    approver.jurisdiction?.range &&
    approver.jurisdiction.range === targetUser.jurisdiction?.range;

  if (approver.role === 'ADMIN') {
    return ['BEAT_GUARD', 'FORESTER', 'RFO', 'ACF', 'DCF', 'ADMIN'].includes(targetRole);
  }
  if (approver.role === 'DCF') {
    return sameDistrict && ['RFO', 'ACF', 'FORESTER', 'BEAT_GUARD'].includes(targetRole);
  }
  if (approver.role === 'ACF') {
    return acfFallbackApprover && sameDistrict && ['FORESTER', 'BEAT_GUARD'].includes(targetRole);
  }
  if (approver.role === 'RFO') {
    return sameRange && ['FORESTER', 'BEAT_GUARD'].includes(targetRole);
  }
  return false;
}
