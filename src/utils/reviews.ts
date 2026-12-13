import type { ReviewRecord } from './networkStore';

export const REVIEW_HIGHLIGHT_TAGS = [
  'Punctual',
  'Quality Work',
  'Polite & Respectful',
  'Clean & Tidy',
  'Clear Communication',
  'Problem Solved',
] as const;

export const RATING_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

export type StarScore = 1 | 2 | 3 | 4 | 5;
export type RatingDistribution = Record<StarScore, number>;

export interface RatingSummary {
  averageRating: number | null;
  totalReviews: number;
  distribution: RatingDistribution;
  topTags: { tag: string; count: number }[];
}

export interface ReviewValidationErrors {
  rating?: string;
  comment?: string;
}

export function createEmptyDistribution(): RatingDistribution {
  return { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
}

export function computeRatingSummary(reviews: ReviewRecord[]): RatingSummary {
  const distribution = createEmptyDistribution();
  if (reviews.length === 0) {
    return {
      averageRating: null,
      totalReviews: 0,
      distribution,
      topTags: [],
    };
  }

  let totalScore = 0;
  const tagCounts = new Map<string, number>();

  for (const review of reviews) {
    const clamped = Math.min(5, Math.max(1, Math.round(review.rating))) as StarScore;
    totalScore += clamped;
    distribution[clamped] += 1;

    if (review.tags) {
      for (const tag of review.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      }
    }
  }

  const topTags = Array.from(tagCounts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

  return {
    averageRating: Number((totalScore / reviews.length).toFixed(1)),
    totalReviews: reviews.length,
    distribution,
    topTags,
  };
}

export function getWorkerRatingSummary(
  reviews: ReviewRecord[],
  workerId: string
): RatingSummary {
  return computeRatingSummary(reviews.filter((rev) => rev.workerId === workerId));
}

export function getServiceRatingSummary(
  reviews: ReviewRecord[],
  serviceId: string
): RatingSummary {
  return computeRatingSummary(
    reviews.filter((rev) => rev.serviceId === serviceId)
  );
}

export function getReviewForBooking(
  reviews: ReviewRecord[],
  bookingId: string
): ReviewRecord | undefined {
  return reviews.find((rev) => rev.bookingId === bookingId);
}

export function validateReviewInput(
  rating: number,
  comment: string
): ReviewValidationErrors {
  const errors: ReviewValidationErrors = {};
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    errors.rating = 'Please select a star rating from 1 to 5.';
  }

  const trimmed = comment.trim();
  if (!trimmed) {
    errors.comment = 'Please write a short review about your service experience.';
  } else if (trimmed.length < 10) {
    errors.comment = 'Please write at least 10 characters to share helpful feedback.';
  } else if (trimmed.length > 500) {
    errors.comment = 'Review must be 500 characters or fewer.';
  }

  return errors;
}

export function formatReviewDate(isoDate: string): string {
  if (!isoDate) return 'Recently';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
