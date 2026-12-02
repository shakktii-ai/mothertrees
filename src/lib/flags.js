import { DEFAULT_THRESHOLDS } from './constants.js';

const SEVERITY_ORDER = { HIGH: 0, MEDIUM: 1, LOW: 2 };

/**
 * Generate Needs-Attention flags sorted High -> Medium -> Low (SRS Section 6.3).
 */
export function buildNeedsAttentionFlags({
  trees = [],
  lots = [],
  thresholds = DEFAULT_THRESHOLDS,
  now = new Date(),
}) {
  const flags = [];
  const shortViabDays = Number(thresholds.shortViabilityMaxDays ?? 30);
  const germDueDays = Number(thresholds.germinationDueDays ?? 15);

  for (const tree of trees) {
    const code = tree.treeCode || tree.clientTempId || String(tree._id);
    const district = tree.assignedDistrict || '';
    const range = tree.assignedRange || tree.declaredRange || '';

    // HIGH: Verified by same user who tagged
    if (
      tree.verification?.sameUserFlag ||
      (tree.verification?.verifierId &&
        String(tree.verification.verifierId) === String(tree.taggerId))
    ) {
      flags.push({
        id: `same-user-${tree._id}`,
        severity: 'HIGH',
        type: 'VERIFIED_BY_SAME_USER',
        title: 'Tree verified by same user who tagged it',
        titleMr: 'टॅग करणाऱ्या वापरकर्त्यानेच झाडाची पडताळणी केली आहे',
        entityType: 'TREE',
        entityId: String(tree._id),
        entityCode: code,
        district,
        range,
        createdAt: tree.verification?.verifiedAt || tree.updatedAt,
      });
    }

    // MEDIUM: Tree point outside tagger jurisdiction
    if (tree.outsideJurisdictionFlag) {
      flags.push({
        id: `outside-jur-${tree._id}`,
        severity: 'MEDIUM',
        type: 'OUTSIDE_JURISDICTION',
        title: 'Tree GPS lies outside tagger jurisdiction',
        titleMr: 'झाडाचे GPS क्षेत्र कार्यक्षेत्राबाहेर आहे',
        entityType: 'TREE',
        entityId: String(tree._id),
        entityCode: code,
        district,
        range,
        createdAt: tree.createdAt,
      });
    }

    // MEDIUM: Same-species Plus Tree within minimum spacing
    if (tree.spacingWarningFlag) {
      flags.push({
        id: `spacing-${tree._id}`,
        severity: 'MEDIUM',
        type: 'SPACING_CONFLICT',
        title: `Same-species tree within ${thresholds.minSameSpeciesSpacingM || 100}m spacing`,
        titleMr: 'समान प्रजातीचे झाड किमान अंतराच्या आत आहे',
        entityType: 'TREE',
        entityId: String(tree._id),
        entityCode: code,
        district,
        range,
        createdAt: tree.createdAt,
      });
    }

    // LOW: Awaiting RFO or DCF for more than 14 days
    if (tree.status === 'TAGGED' || tree.status === 'VERIFIED') {
      const refDate =
        tree.status === 'VERIFIED'
          ? new Date(tree.verification?.verifiedAt || tree.updatedAt)
          : new Date(tree.createdAt);
      const waitDays = Math.floor((now - refDate) / (1000 * 60 * 60 * 24));
      if (waitDays > 14) {
        flags.push({
          id: `awaiting-${tree._id}`,
          severity: 'LOW',
          type: 'AWAITING_ACTION_OVER_14_DAYS',
          title: `Awaiting ${tree.status === 'TAGGED' ? 'RFO verification' : 'DCF approval'} for ${waitDays} days`,
          titleMr: `${waitDays} दिवसांपासून ${tree.status === 'TAGGED' ? 'RFO पडताळणी' : 'DCF मंजुरी'} प्रलंबित`,
          entityType: 'TREE',
          entityId: String(tree._id),
          entityCode: code,
          district,
          range,
          createdAt: refDate,
        });
      }
    }
  }

  for (const lot of lots) {
    const species = lot.speciesId;
    const ageDays = Math.floor(
      (now - new Date(lot.collectionDate)) / (1000 * 60 * 60 * 24)
    );

    // HIGH: Short-viability seed stored beyond configured days with stock remaining
    if (
      species?.isShortViability &&
      Number(lot.remainingWeightKg) > 0 &&
      ageDays > shortViabDays
    ) {
      flags.push({
        id: `short-viab-${lot._id}`,
        severity: 'HIGH',
        type: 'SHORT_VIABILITY_EXCEEDED',
        title: `Short-viability seed held ${ageDays} days (max ${shortViabDays}d)`,
        titleMr: `अल्प-टिकाऊ बियाणे ${ageDays} दिवसांपासून साठवले आहे`,
        entityType: 'SEED_LOT',
        entityId: String(lot._id),
        entityCode: lot.lotCode,
        district: lot.districtName,
        range: lot.rangeName,
        createdAt: lot.collectionDate,
      });
    }

    // MEDIUM: Germination test overdue
    if (lot.germinationPct == null && ageDays > germDueDays) {
      flags.push({
        id: `germ-overdue-${lot._id}`,
        severity: 'MEDIUM',
        type: 'GERMINATION_OVERDUE',
        title: `Germination test overdue (${ageDays} days since collection)`,
        titleMr: `उगवण चाचणी प्रलंबित (${ageDays} दिवस)`,
        entityType: 'SEED_LOT',
        entityId: String(lot._id),
        entityCode: lot.lotCode,
        district: lot.districtName,
        range: lot.rangeName,
        createdAt: lot.collectionDate,
      });
    }

    // LOW: Seed collected outside species season
    if (lot.outOfSeasonFlag) {
      flags.push({
        id: `out-season-${lot._id}`,
        severity: 'LOW',
        type: 'OUT_OF_SEASON_COLLECTION',
        title: 'Seed collected outside species collection season',
        titleMr: 'प्रजातीच्या हंगामाबाहेर बियाणे संकलन',
        entityType: 'SEED_LOT',
        entityId: String(lot._id),
        entityCode: lot.lotCode,
        district: lot.districtName,
        range: lot.rangeName,
        createdAt: lot.collectionDate,
      });
    }
  }

  return flags.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
}
