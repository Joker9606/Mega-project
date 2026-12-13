import { useState } from 'react';
import {
  RATING_LABELS,
  type RatingDistribution,
  type StarScore,
} from '../utils/reviews';

interface StarIconProps {
  filled: boolean;
  className?: string;
}

export function StarIcon({ filled, className = 'h-4 w-4' }: StarIconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={className}
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

interface StarRatingDisplayProps {
  rating: number | null;
  totalReviews?: number;
  size?: 'xs' | 'sm' | 'md';
  showCount?: boolean;
  emptyLabel?: string;
}

export function StarRatingDisplay({
  rating,
  totalReviews = 0,
  size = 'sm',
  showCount = true,
  emptyLabel = 'No reviews yet',
}: StarRatingDisplayProps) {
  if (rating === null || totalReviews === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
        <StarIcon
          filled={false}
          className={size === 'xs' ? 'h-3.5 w-3.5 text-slate-300' : 'h-4 w-4 text-slate-300'}
        />
        <span>{emptyLabel}</span>
      </span>
    );
  }

  const iconClass =
    size === 'xs' ? 'h-3.5 w-3.5' : size === 'md' ? 'h-5 w-5' : 'h-4 w-4';
  const rounded = Math.round(rating);

  return (
    <span
      className="inline-flex items-center gap-1.5"
      aria-label={`Rated ${rating.toFixed(1)} out of 5 from ${totalReviews} ${totalReviews === 1 ? 'review' : 'reviews'}`}
    >
      <span className="inline-flex items-center gap-0.5 text-amber-400">
        {[1, 2, 3, 4, 5].map((star) => (
          <StarIcon
            key={star}
            filled={star <= rounded}
            className={`${iconClass} ${star <= rounded ? 'text-amber-400' : 'text-slate-200'}`}
          />
        ))}
      </span>
      <span className="text-xs font-bold text-slate-900">
        {rating.toFixed(1)}
      </span>
      {showCount ? (
        <span className="text-xs text-slate-500">
          ({totalReviews} {totalReviews === 1 ? 'review' : 'reviews'})
        </span>
      ) : null}
    </span>
  );
}

interface StarRatingInputProps {
  value: number;
  onChange: (rating: StarScore) => void;
  error?: string;
}

export function StarRatingInput({
  value,
  onChange,
  error,
}: StarRatingInputProps) {
  const [hovered, setHovered] = useState<number>(0);
  const activeRating = hovered || value;
  const activeLabel =
    activeRating >= 1 && activeRating <= 5
      ? RATING_LABELS[activeRating as StarScore]
      : 'Select rating';

  return (
    <div>
      <div
        role="radiogroup"
        aria-label="Rate worker from 1 to 5 stars"
        className="flex flex-wrap items-center gap-2"
        onMouseLeave={() => setHovered(0)}
      >
        <div className="inline-flex items-center gap-1">
          {([1, 2, 3, 4, 5] as StarScore[]).map((star) => {
            const isFilled = star <= activeRating;
            const isSelected = star === value;
            return (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={`${star} ${star === 1 ? 'star' : 'stars'} — ${RATING_LABELS[star]}`}
                onMouseEnter={() => setHovered(star)}
                onClick={() => onChange(star)}
                className={`rounded-lg p-1.5 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer ${
                  isFilled ? 'text-amber-400' : 'text-slate-300 hover:text-amber-300'
                }`}
              >
                <StarIcon filled={isFilled} className="h-7 w-7 sm:h-8 sm:w-8" />
              </button>
            );
          })}
        </div>

        <span
          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
            activeRating > 0
              ? 'bg-amber-50 text-amber-800 border border-amber-200/80'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          {activeRating > 0 ? `${activeRating}/5 · ${activeLabel}` : activeLabel}
        </span>
      </div>

      {error ? (
        <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface RatingDistributionBarsProps {
  distribution: RatingDistribution;
  totalReviews: number;
}

export function RatingDistributionBars({
  distribution,
  totalReviews,
}: RatingDistributionBarsProps) {
  return (
    <div className="space-y-1.5">
      {([5, 4, 3, 2, 1] as StarScore[]).map((star) => {
        const count = distribution[star] ?? 0;
        const pct = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
        return (
          <div key={star} className="flex items-center gap-2.5 text-xs">
            <span className="w-8 shrink-0 font-semibold text-slate-700 text-right">
              {star}★
            </span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-amber-400 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="w-8 shrink-0 text-right text-slate-500 font-medium">
              {count}
            </span>
          </div>
        );
      })}
    </div>
  );
}
