import assert from 'node:assert/strict';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { point } from '@turf/helpers';
import { calculateSelectionScore } from '../lib/scoring.js';
import { computeReminderState } from '../lib/reminders.js';
import { buildNeedsAttentionFlags } from '../lib/flags.js';
import { canApproveUser } from '../lib/rbac.js';
import { MAHARASHTRA_SPECIES_100 } from '../data/maharashtraSpecies100.js';
import {
  MAHARASHTRA_STATE_BOUNDARY,
  MAHARASHTRA_DISTRICTS_36,
} from '../data/maharashtraBoundaries.js';

// 1. Verify 100 species and 36 districts exist
assert.equal(MAHARASHTRA_SPECIES_100.length, 100, 'Must have 100 Maharashtra species');
assert.equal(MAHARASHTRA_DISTRICTS_36.length, 36, 'Must have 36 Maharashtra districts');

// 2. Verify Selection Score math
const score = calculateSelectionScore({
  measurements: { heightM: 29, gbhCm: 205, clearBoleM: 15 },
  comparisonTrees: [
    { heightM: 22, gbhCm: 145 },
    { heightM: 21, gbhCm: 140 },
    { heightM: 23, gbhCm: 150 },
  ],
  ratings: { stemStraightness: 2, branchingCrown: 2, health: 2, seedBearing: 2 },
});
assert.equal(score.total, 100, 'Superior candidate should score 100');
assert.equal(score.verdict, 'PLUS_RECOMMENDED');

const lowScore = calculateSelectionScore({
  measurements: { heightM: 18, gbhCm: 110, clearBoleM: 3 },
  comparisonTrees: [
    { heightM: 22, gbhCm: 145 },
    { heightM: 21, gbhCm: 140 },
    { heightM: 23, gbhCm: 150 },
  ],
  ratings: { stemStraightness: 0, branchingCrown: 0, health: 1, seedBearing: 0 },
});
assert.ok(lowScore.total < 55);
assert.equal(lowScore.verdict, 'NOT_RECOMMENDED');

// 3. Verify Maharashtra state point-in-polygon rejects outside points
const inGadchiroli = booleanPointInPolygon(
  point([80.03, 19.44]),
  { type: 'Feature', geometry: MAHARASHTRA_STATE_BOUNDARY.geometry, properties: {} }
);
const inDelhi = booleanPointInPolygon(
  point([77.2, 28.6]),
  { type: 'Feature', geometry: MAHARASHTRA_STATE_BOUNDARY.geometry, properties: {} }
);
assert.equal(inGadchiroli, true, 'Gadchiroli must be inside Maharashtra');
assert.equal(inDelhi, false, 'Delhi must be rejected outside Maharashtra');

// 4. Verify Hierarchical User Approval Authority
const rfo = { _id: 'rfo1', role: 'RFO', status: 'APPROVED', jurisdiction: { district: 'Gadchiroli', range: 'Allapalli' } };
const dcf = { _id: 'dcf1', role: 'DCF', status: 'APPROVED', jurisdiction: { district: 'Gadchiroli' } };
const guard = { _id: 'g1', role: 'BEAT_GUARD', status: 'PENDING', jurisdiction: { district: 'Gadchiroli', range: 'Allapalli' } };
const otherRangeGuard = { _id: 'g2', role: 'BEAT_GUARD', status: 'PENDING', jurisdiction: { district: 'Gadchiroli', range: 'Sironcha' } };
const dcfOtherDistrict = { _id: 'dcf2', role: 'DCF', status: 'PENDING', jurisdiction: { district: 'Pune' } };
assert.equal(canApproveUser(rfo, guard), true);
assert.equal(canApproveUser(rfo, otherRangeGuard), false);
assert.equal(canApproveUser(rfo, dcf), false, 'RFO cannot approve DCF');
assert.equal(canApproveUser(dcf, dcfOtherDistrict), false, 'DCF cannot approve another district DCF');
const rfoPending = { ...rfo, _id: 'rfo2', status: 'PENDING' };
assert.equal(canApproveUser(dcf, rfoPending), true, 'DCF approves RFO in same district');

// 5. Verify Reminder State & Needs Attention Severity Sorting
const remDue = computeReminderState({
  tree: { _id: 't1' },
  species: { collectionMonths: [12, 1] },
  lotsForTree: [],
  now: new Date('2026-12-05T00:00:00Z'),
});
assert.equal(remDue.state, 'DUE_NOW');

const flags = buildNeedsAttentionFlags({
  trees: [
    { _id: 't1', treeCode: 'T1', status: 'TAGGED', outsideJurisdictionFlag: true, createdAt: new Date() },
  ],
  lots: [
    {
      _id: 'l1',
      lotCode: 'L1',
      speciesId: { isShortViability: true },
      remainingWeightKg: 5,
      collectionDate: new Date(Date.now() - 40 * 86400000),
      germinationPct: null,
      outOfSeasonFlag: true,
    },
  ],
  now: new Date(),
});
assert.equal(flags[0].severity, 'HIGH', 'Highest severity flags must sort first');

console.log('ALL BUSINESS LOGIC CHECKS PASSED');
