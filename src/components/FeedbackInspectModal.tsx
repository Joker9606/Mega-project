import type { ReviewRecord } from '../utils/networkStore';
import { computeRatingSummary } from '../utils/reviews';
import { FeedbackCard } from './FeedbackCard';
import { RatingDistributionBars, StarRatingDisplay } from './StarRating';

interface FeedbackInspectModalProps {
  title: string;
  subtitle: string;
  reviews: ReviewRecord[];
  emptyMessage: string;
  onClose: () => void;
}

export function FeedbackInspectModal({
  title,
  subtitle,
  reviews,
  emptyMessage,
  onClose,
}: FeedbackInspectModalProps) {
  const summary = computeRatingSummary(reviews);
  const sortedReviews = [...reviews].sort(
    (a, b) =>
      new Date(b.updatedAt ?? b.createdAt).getTime() -
      new Date(a.updatedAt ?? a.createdAt).getTime()
  );

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 backdrop-blur-xs px-3.5 sm:px-4 py-4 sm:py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-inspect-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-start justify-between gap-4 border-b border-slate-200/80 bg-white px-4 sm:px-6 py-3.5 sm:py-4">
          <div>
            <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
              Verified Service Feedback
            </span>
            <h2
              id="feedback-inspect-title"
              className="mt-1.5 font-display text-lg sm:text-xl font-bold text-slate-900"
            >
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close feedback modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-slate-50/50">
          {/* Summary */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-3xl font-extrabold text-slate-900">
                  {summary.averageRating !== null
                    ? summary.averageRating.toFixed(1)
                    : '—'}
                </span>
                <StarRatingDisplay
                  rating={summary.averageRating}
                  totalReviews={summary.totalReviews}
                  size="sm"
                />
              </div>
              {summary.topTags.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {summary.topTags.slice(0, 4).map((item) => (
                    <span
                      key={item.tag}
                      className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700"
                    >
                      {item.tag} ({item.count})
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            <RatingDistributionBars
              distribution={summary.distribution}
              totalReviews={summary.totalReviews}
            />
          </div>

          {/* Reviews List */}
          {sortedReviews.length > 0 ? (
            <div className="space-y-3">
              {sortedReviews.map((rev) => (
                <FeedbackCard key={rev.id} review={rev} compact />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-sm font-semibold text-slate-800">
                No reviews yet
              </p>
              <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
                {emptyMessage}
              </p>
            </div>
          )}
        </div>

        <div className="border-t border-slate-200/80 bg-white px-6 py-3.5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
