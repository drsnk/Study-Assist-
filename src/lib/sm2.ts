import type { SM2Record } from '../types/workbook';

export type ReviewRating = 'again' | 'good' | 'easy';

const DAY_MS = 24 * 60 * 60 * 1000;

export function createInitialSM2(key: string): SM2Record {
  return {
    key,
    easinessFactor: 2.5,
    interval: 0,
    repetitions: 0,
    nextReviewAt: Date.now(),
    lastReviewedAt: 0,
    lastRating: 'good',
  };
}

/**
 * Standard SM-2 algorithm adapted to a crisp 3-button active recall rating bar:
 * - Again (quality = 1): Reset repetitions, schedule in 10 minutes (displayed as <1d / Today)
 * - Good  (quality = 4): Normal interval progression (1d -> 6d -> interval * EF)
 * - Easy  (quality = 5): Boosted interval & EF (+0.1 bonus)
 */
export function computeSM2Review(
  existing: SM2Record | undefined,
  key: string,
  rating: ReviewRating,
  now = Date.now(),
): SM2Record {
  const prev = existing ?? createInitialSM2(key);
  const quality = rating === 'again' ? 1 : rating === 'good' ? 4 : 5;

  let ef = prev.easinessFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  if (ef < 1.3) ef = 1.3;

  let repetitions = prev.repetitions;
  let interval = prev.interval;

  if (rating === 'again') {
    repetitions = 0;
    interval = 0; // re-queue immediately / same day
  } else {
    repetitions += 1;
    if (repetitions === 1) {
      interval = rating === 'easy' ? 4 : 1;
    } else if (repetitions === 2) {
      interval = rating === 'easy' ? 10 : 6;
    } else {
      const multiplier = rating === 'easy' ? ef * 1.3 : ef;
      interval = Math.max(1, Math.round(interval * multiplier));
    }
  }

  const nextReviewAt =
    interval === 0 ? now + 10 * 60 * 1000 : now + interval * DAY_MS;

  return {
    key,
    easinessFactor: Number(ef.toFixed(2)),
    interval,
    repetitions,
    nextReviewAt,
    lastReviewedAt: now,
    lastRating: rating,
  };
}

export function previewIntervals(existing: SM2Record | undefined, key: string): Record<ReviewRating, string> {
  const format = (rec: SM2Record) => {
    if (rec.interval === 0) return '10m';
    if (rec.interval === 1) return '1d';
    if (rec.interval < 30) return `${rec.interval}d`;
    const months = (rec.interval / 30).toFixed(1).replace(/\.0$/, '');
    return `${months}mo`;
  };
  return {
    again: format(computeSM2Review(existing, key, 'again')),
    good: format(computeSM2Review(existing, key, 'good')),
    easy: format(computeSM2Review(existing, key, 'easy')),
  };
}

export function isDue(record: SM2Record | undefined, now = Date.now()): boolean {
  if (!record) return true;
  return record.nextReviewAt <= now;
}

export function formatDueLabel(record: SM2Record | undefined, now = Date.now()): string {
  if (!record || !record.lastReviewedAt) return 'New';
  const diff = record.nextReviewAt - now;
  if (diff <= 0) return 'Due now';
  const hours = Math.round(diff / (60 * 60 * 1000));
  if (hours < 24) return `In ${Math.max(1, hours)}h`;
  const days = Math.round(diff / DAY_MS);
  return `In ${days}d`;
}
