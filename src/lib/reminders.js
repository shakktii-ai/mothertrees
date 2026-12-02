/**
 * Compute collection reminder state for an approved Mother Tree based on its species season
 * and existing SeedLots (SRS Section 5.7).
 */
export function computeReminderState({
  tree,
  species,
  lotsForTree = [],
  thresholds = {},
  now = new Date(),
}) {
  const months = species?.collectionMonths || [];
  if (!months.length) {
    return {
      state: 'NO_FIXED_SEASON',
      daysToNextSeason: null,
      daysSinceSeasonEnd: null,
      lastLotDate: lotsForTree[0]?.collectionDate || null,
    };
  }

  const remindDays = Number(thresholds.remindBeforeSeasonDays ?? 30);
  const missedDays = Number(thresholds.missedSeasonVisibilityDays ?? 60);

  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1; // 1..12

  // Helper: check if any lot was collected within the last 120 days or current active season year-month window
  const hasRecentSeasonLot = lotsForTree.some((lot) => {
    const d = new Date(lot.collectionDate);
    const diffDays = (now - d) / (1000 * 60 * 60 * 24);
    if (diffDays < 0 || diffDays > 180) return false;
    const lotMonth = d.getMonth() + 1;
    return months.includes(lotMonth) || diffDays <= 90;
  });

  if (hasRecentSeasonLot) {
    return {
      state: 'DONE',
      daysToNextSeason: null,
      daysSinceSeasonEnd: null,
      lastLotDate: lotsForTree[0]?.collectionDate || null,
    };
  }

  // In season right now?
  if (months.includes(curMonth)) {
    return {
      state: 'DUE_NOW',
      daysToNextSeason: 0,
      daysSinceSeasonEnd: null,
      lastLotDate: lotsForTree[0]?.collectionDate || null,
    };
  }

  // Check if season starts soon (within remindDays)
  let minDaysToStart = Infinity;
  for (let offset = 0; offset <= 12; offset++) {
    const mDate = new Date(curYear, now.getMonth() + offset, 1);
    const m = mDate.getMonth() + 1;
    if (months.includes(m)) {
      const diff = Math.ceil((mDate - now) / (1000 * 60 * 60 * 24));
      if (diff >= 0 && diff < minDaysToStart) {
        minDaysToStart = diff;
      }
    }
  }

  if (minDaysToStart <= remindDays) {
    return {
      state: 'STARTING_SOON',
      daysToNextSeason: minDaysToStart,
      daysSinceSeasonEnd: null,
      lastLotDate: lotsForTree[0]?.collectionDate || null,
    };
  }

  // Check if season ended within missedDays
  let minDaysSinceEnd = Infinity;
  for (let offset = 1; offset <= 4; offset++) {
    const prevEnd = new Date(curYear, now.getMonth() - offset + 1, 0, 23, 59, 59);
    const m = prevEnd.getMonth() + 1;
    if (months.includes(m)) {
      const diff = Math.floor((now - prevEnd) / (1000 * 60 * 60 * 24));
      if (diff >= 0 && diff < minDaysSinceEnd) {
        minDaysSinceEnd = diff;
      }
    }
  }

  if (minDaysSinceEnd <= missedDays) {
    return {
      state: 'MISSED',
      daysToNextSeason: minDaysToStart === Infinity ? null : minDaysToStart,
      daysSinceSeasonEnd: minDaysSinceEnd,
      lastLotDate: lotsForTree[0]?.collectionDate || null,
    };
  }

  return {
    state: 'UPCOMING',
    daysToNextSeason: minDaysToStart === Infinity ? null : minDaysToStart,
    daysSinceSeasonEnd: null,
    lastLotDate: lotsForTree[0]?.collectionDate || null,
  };
}
