import { useState, type FormEvent } from 'react';
import type { ReviewRecord } from '../utils/networkStore';
import { formatReviewDate } from '../utils/reviews';
import { StarRatingDisplay } from './StarRating';

interface FeedbackCardProps {
  review: ReviewRecord;
  canEdit?: boolean;
  canReply?: boolean;
  onEdit?: (review: ReviewRecord) => void;
  onReplySubmit?: (reviewId: string, replyText: string) => void;
  compact?: boolean;
}

export function FeedbackCard({
  review,
  canEdit = false,
  canReply = false,
  onEdit,
  onReplySubmit,
  compact = false,
}: FeedbackCardProps) {
  const [isReplying, setIsReplying] = useState<boolean>(false);
  const [replyDraft, setReplyDraft] = useState<string>(review.workerReply ?? '');
  const [replyError, setReplyError] = useState<string | null>(null);

  const handleSaveReply = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = replyDraft.trim();
    if (trimmed.length < 3) {
      setReplyError('Please enter at least 3 characters for your reply.');
      return;
    }
    onReplySubmit?.(review.id, trimmed);
    setReplyError(null);
    setIsReplying(false);
  };

  return (
    <article
      className={`rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white ${
        compact ? 'p-3 sm:p-4' : 'p-3.5 sm:p-5'
      } shadow-2xs space-y-2.5 sm:space-y-3`}
    >
      {/* Top Metadata */}
      <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <StarRatingDisplay
              rating={review.rating}
              totalReviews={1}
              size="sm"
              showCount={false}
            />
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold text-emerald-700">
              Verified Booking
            </span>
            {review.updatedAt ? (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] sm:text-[11px] font-medium text-slate-500">
                Edited
              </span>
            ) : null}
          </div>

          {review.headline ? (
            <h3 className="mt-1.5 font-display text-sm sm:text-base font-bold text-slate-900">
              {review.headline}
            </h3>
          ) : null}
        </div>

        <div className="text-left xs:text-right text-[11px] sm:text-xs text-slate-500 shrink-0">
          <div>{formatReviewDate(review.updatedAt ?? review.createdAt)}</div>
          <div className="font-mono text-[10px] sm:text-[11px] text-slate-400">
            {review.bookingId}
          </div>
        </div>
      </div>

      {/* Review Body */}
      <p className="text-xs sm:text-sm leading-relaxed text-slate-700">{review.comment}</p>

      {/* Highlight Tags */}
      {review.tags && review.tags.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {review.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-blue-200/80 bg-blue-50/70 px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold text-blue-700"
            >
              {tag}
            </span>
          ))}
        </div>
      ) : null}

      {/* Context Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] sm:text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            <strong className="text-slate-800">{review.customerName}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            Worker: <strong className="text-slate-800">{review.workerName}</strong>
          </span>
          {!compact ? (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>
                {review.serviceTitle} ({review.city})
              </span>
            </>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {canEdit && onEdit ? (
            <button
              type="button"
              onClick={() => onEdit(review)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 transition-colors cursor-pointer"
            >
              Edit Review
            </button>
          ) : null}

          {canReply && onReplySubmit && !isReplying ? (
            <button
              type="button"
              onClick={() => {
                setReplyDraft(review.workerReply ?? '');
                setReplyError(null);
                setIsReplying(true);
              }}
              className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
            >
              {review.workerReply ? 'Edit Reply' : 'Reply to Feedback'}
            </button>
          ) : null}
        </div>
      </div>

      {/* Existing Worker Reply */}
      {review.workerReply && !isReplying ? (
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/90 px-3.5 py-2.5 text-xs space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-900">
              Response from {review.workerName}
            </span>
            {review.workerRepliedAt ? (
              <span className="text-slate-400">
                {formatReviewDate(review.workerRepliedAt)}
              </span>
            ) : null}
          </div>
          <p className="text-slate-700 leading-relaxed">{review.workerReply}</p>
        </div>
      ) : null}

      {/* Inline Worker Reply Form */}
      {isReplying ? (
        <form
          onSubmit={handleSaveReply}
          className="rounded-xl border border-blue-200 bg-blue-50/40 p-3 space-y-2.5"
        >
          <label
            htmlFor={`reply-${review.id}`}
            className="block text-xs font-semibold text-slate-800"
          >
            Your response to {review.customerName}
          </label>
          <textarea
            id={`reply-${review.id}`}
            rows={2}
            maxLength={350}
            value={replyDraft}
            onChange={(e) => {
              setReplyDraft(e.target.value);
              if (replyError) setReplyError(null);
            }}
            placeholder="Thank the customer or share helpful follow-up notes..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
          {replyError ? (
            <p role="alert" className="text-xs font-medium text-red-600">
              {replyError}
            </p>
          ) : null}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setIsReplying(false);
                setReplyError(null);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              Save Reply
            </button>
          </div>
        </form>
      ) : null}
    </article>
  );
}
