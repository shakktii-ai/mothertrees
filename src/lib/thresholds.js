import ThresholdConfig, { DEFAULT_THRESHOLDS } from '../models/ThresholdConfig.js';

/**
 * Fetch effective thresholds for a district (district overrides merged over state defaults).
 */
export async function getEffectiveThresholds(districtName = '') {
  const stateDoc = await ThresholdConfig.findOne({ scope: 'STATE_DEFAULT' }).lean();
  const base = stateDoc
    ? { ...DEFAULT_THRESHOLDS, ...stripMeta(stateDoc) }
    : { ...DEFAULT_THRESHOLDS };

  if (!districtName) return base;

  const districtDoc = await ThresholdConfig.findOne({
    scope: 'DISTRICT',
    districtName,
  }).lean();

  if (!districtDoc) return base;
  return { ...base, ...stripMeta(districtDoc) };
}

function stripMeta(doc) {
  const {
    _id,
    __v,
    scope,
    districtName,
    updatedBy,
    createdAt,
    updatedAt,
    ...fields
  } = doc;
  return fields;
}
