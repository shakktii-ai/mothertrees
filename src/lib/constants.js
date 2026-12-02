export const ROLES = ['BEAT_GUARD', 'FORESTER', 'RFO', 'ACF', 'DCF', 'ADMIN'];
export const USER_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'INACTIVE'];
export const TREE_STATUSES = [
  'TAGGED',
  'RETURNED',
  'VERIFIED',
  'APPROVED',
  'REJECTED',
  'WITHDRAWN',
];

export const DEFAULT_THRESHOLDS = {
  plusTreeMinScore: 70,
  candidateMinScore: 55,
  heightSuperiorityPct: 20,
  gbhSuperiorityPct: 30,
  minSameSpeciesSpacingM: 100,
  comparisonRadiusM: 50,
  minComparisonTrees: 3,
  remindBeforeSeasonDays: 30,
  missedSeasonVisibilityDays: 60,
  shortViabilityMaxDays: 30,
  germinationDueDays: 15,
  gpsAccuracyWarningM: 20,
  acfFallbackApprover: false,
  allowSelfRegistration: false,
};
