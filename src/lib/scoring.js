import { DEFAULT_THRESHOLDS } from './constants.js';

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Calculate 100-point Selection Score per SRS Section 6.1.
 */
export function calculateSelectionScore({
  measurements,
  comparisonTrees = [],
  ratings,
  thresholds = DEFAULT_THRESHOLDS,
}) {
  const cfg = { ...DEFAULT_THRESHOLDS, ...thresholds };
  const heightM = Number(measurements?.heightM || 0);
  const gbhCm = Number(measurements?.gbhCm || 0);
  const clearBoleM = Number(measurements?.clearBoleM || 0);

  // Mean comparison height and GBH
  const validComps = (comparisonTrees || []).filter(
    (c) => Number(c.heightM) > 0 && Number(c.gbhCm) > 0
  );
  const meanCompHeight =
    validComps.length > 0
      ? validComps.reduce((s, c) => s + Number(c.heightM), 0) / validComps.length
      : heightM;
  const meanCompGbh =
    validComps.length > 0
      ? validComps.reduce((s, c) => s + Number(c.gbhCm), 0) / validComps.length
      : gbhCm;

  // 1. Height superiority (max 20)
  const heightSupRatio =
    meanCompHeight > 0 ? (heightM - meanCompHeight) / meanCompHeight : 0;
  const heightSuperiority = round2(
    clamp((heightSupRatio / (cfg.heightSuperiorityPct / 100)) * 20, 0, 20)
  );

  // 2. GBH superiority (max 20)
  const gbhSupRatio = meanCompGbh > 0 ? (gbhCm - meanCompGbh) / meanCompGbh : 0;
  const gbhSuperiority = round2(
    clamp((gbhSupRatio / (cfg.gbhSuperiorityPct / 100)) * 20, 0, 20)
  );

  // 3. Clear bole ratio (max 10): 10 * (clear bole / height) / 0.5, clamped 0-10
  const boleRatio = heightM > 0 ? clearBoleM / heightM : 0;
  const clearBoleRatio = round2(clamp((10 * boleRatio) / 0.5, 0, 10));

  // 4-7. Qualitative ratings (0 / 1 / 2)
  const stemMap = [0, 7.5, 15];
  const crownMap = [0, 7.5, 15];
  const healthMap = [0, 5, 10];
  const seedMap = [0, 5, 10];

  const stemStraightness = stemMap[Number(ratings?.stemStraightness ?? 0)] ?? 0;
  const branchingCrown = crownMap[Number(ratings?.branchingCrown ?? 0)] ?? 0;
  const health = healthMap[Number(ratings?.health ?? 0)] ?? 0;
  const seedBearing = seedMap[Number(ratings?.seedBearing ?? 0)] ?? 0;

  const total = round2(
    heightSuperiority +
      gbhSuperiority +
      clearBoleRatio +
      stemStraightness +
      branchingCrown +
      health +
      seedBearing
  );

  let verdict = 'NOT_RECOMMENDED';
  if (total >= cfg.plusTreeMinScore) {
    verdict = 'PLUS_RECOMMENDED';
  } else if (total >= cfg.candidateMinScore) {
    verdict = 'CANDIDATE';
  }

  return {
    total,
    breakdown: {
      heightSuperiority,
      gbhSuperiority,
      clearBoleRatio,
      stemStraightness,
      branchingCrown,
      health,
      seedBearing,
    },
    verdict,
    meanComparisonHeight: round2(meanCompHeight),
    meanComparisonGbh: round2(meanCompGbh),
    thresholdSnapshot: {
      plusTreeMinScore: cfg.plusTreeMinScore,
      candidateMinScore: cfg.candidateMinScore,
      heightSuperiorityPct: cfg.heightSuperiorityPct,
      gbhSuperiorityPct: cfg.gbhSuperiorityPct,
    },
  };
}
