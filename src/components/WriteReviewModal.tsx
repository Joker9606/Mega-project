import { useState, type FormEvent } from 'react';
import type { BookingRecord, ReviewRecord } from '../utils/networkStore';
import {
  REVIEW_HIGHLIGHT_TAGS,
  validateReviewInput,
  type ReviewValidationErrors,
  type StarScore,
} from '../utils/reviews';
import { StarRatingInput } from './StarRating';

export interface ReviewSubmissionInput {
  bookingId: string;
  rating: StarScore;
  headline: string;
  comment: string;
  tags: string[];
}

interface WriteReviewModalProps {
  booking: BookingRecord;
  existingReview?: ReviewRecord | null;
  onClose: () => void;
  onSubmit: (input: ReviewSubmissionInput) => void;
}

export function WriteReviewModal({
  booking,
  existingReview = null,
  onClose,
  onSubmit,
}: WriteReviewModalProps) {
  const [rating, setRating] = useState<number>(existingReview?.rating ?? 0);
  const [headline, setHeadline] = useState<string>(
    existingReview?.headline ?? ''
  );
  const [comment, setComment] = useState<string>(existingReview?.comment ?? '');
  const [selectedTags, setSelectedTags] = useState<string[]>(
    existingReview?.tags ?? []
  );
  const [errors, setErrors] = useState<ReviewValidationErrors>({});
  const [hasSubmitted, setHasSubmitted] = useState<boolean>(false);

  const isEditing = Boolean(existingReview);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleRatingChange = (nextRating: StarScore) => {
    setRating(nextRating);
    if (hasSubmitted) {
      setErrors(validateReviewInput(nextRating, comment));
    }
  };

  const handleCommentChange = (nextComment: string) => {
    setComment(nextComment);
    if (hasSubmitted) {
      setErrors(validateReviewInput(rating, nextComment));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setHasSubmitted(true);

    const validationErrors = validateReviewInput(rating, comment);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    onSubmit({
      bookingId: booking.id,
      rating: rating as StarScore,
      headline: headline.trim(),
      comment: comment.trim(),
      tags: selectedTags,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/55 backdrop-blur-xs px-3.5 sm:px-4 py-4 sm:py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="write-review-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-4 xs:p-5 sm:p-6 shadow-2xl max-h-[90dvh] overflow-y-auto space-y-5"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 border border-amber-200/80">
              {isEditing ? 'Edit Review' : 'Rate & Review Worker'}
            </span>
            <h2
              id="write-review-title"
              className="mt-1.5 font-display text-lg sm:text-xl font-bold text-slate-900"
            >
              How was {booking.workerName}&apos;s service?
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {booking.serviceTitle} · {booking.formattedDate} · Booking{' '}
              <span className="font-mono">{booking.id}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close review modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Worker & Service Context Box */}
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-slate-500">Worker:</span>{' '}
            <strong className="text-slate-900">{booking.workerName}</strong>
          </div>
          <div>
            <span className="text-slate-500">City:</span>{' '}
            <strong className="text-slate-900">{booking.city}</strong>
          </div>
        </div>

        {/* 1. Star Rating */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            1. Overall Rating <span className="text-red-500">*</span>
          </label>
          <StarRatingInput
            value={rating}
            onChange={handleRatingChange}
            error={errors.rating}
          />
        </div>

        {/* 2. Quick Highlights */}
        <div>
          <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            2. What went well? <span className="font-normal text-slate-400">(Optional)</span>
          </span>
          <div className="flex flex-wrap gap-2">
            {REVIEW_HIGHLIGHT_TAGS.map((tag) => {
              const isSelected = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => toggleTag(tag)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'border border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/60'
                  }`}
                >
                  {isSelected ? `✓ ${tag}` : tag}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Optional Short Title */}
        <div>
          <label
            htmlFor="review-headline-input"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
          >
            3. Review Title <span className="font-normal text-slate-400">(Optional)</span>
          </label>
          <input
            id="review-headline-input"
            type="text"
            maxLength={80}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="e.g. Prompt arrival and neat work"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        {/* 4. Written Review */}
        <div>
          <label
            htmlFor="review-comment-input"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
          >
            4. Write Your Review <span className="text-red-500">*</span>
          </label>
          <textarea
            id="review-comment-input"
            rows={4}
            maxLength={500}
            value={comment}
            onChange={(e) => handleCommentChange(e.target.value)}
            aria-invalid={Boolean(errors.comment)}
            placeholder="Share details about punctuality, workmanship, behavior, and overall service quality..."
            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
              errors.comment
                ? 'border-red-500 bg-red-50/30 focus:border-red-500 focus:ring-red-500/20'
                : 'border-slate-200 bg-white hover:border-slate-300 focus:border-blue-600 focus:ring-blue-600/15'
            }`}
          />
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
            {errors.comment ? (
              <span role="alert" className="font-medium text-red-600">
                {errors.comment}
              </span>
            ) : (
              <span className="text-slate-500">
                Minimum 10 characters · Visible in service feedback
              </span>
            )}
            <span className="shrink-0 text-slate-400">{comment.length}/500</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
          >
            {isEditing ? 'Update Review' : 'Submit Review'}
          </button>
        </div>
      </form>
    </div>
  );
}
