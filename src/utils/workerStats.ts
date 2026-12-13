import {
  getBookingTimingInfo,
  toLocalDateInputValue,
} from './bookingSchedule';
import type { BookingRecord, ReviewRecord } from './networkStore';
import { getWorkerRatingSummary, type RatingSummary } from './reviews';

export interface WorkerEarningsBreakdownItem {
  categoryName: string;
  amount: number;
  jobCount: number;
}

export interface WorkerEarningsSummary {
  totalEarnings: number;
  todaysEarnings: number;
  thisMonthEarnings: number;
  loggedJobsCount: number;
  unloggedJobsCount: number;
  averageEarningPerJob: number;
  byCategory: WorkerEarningsBreakdownItem[];
}

export interface WorkerPerformanceStats {
  totalBookings: number;
  completedCount: number;
  inProgressCount: number;
  acceptedCount: number;
  requestedCount: number;
  cancelledCount: number;
  declinedCount: number;
  uniqueCustomersCount: number;
  acceptanceRate: number | null;
  completionRate: number | null;
  ratingSummary: RatingSummary;
  repliedReviewsCount: number;
  reviewReplyRate: number | null;
  topCategories: { categoryName: string; totalJobs: number; completedJobs: number }[];
}

export interface WorkerDashboardMetrics {
  todayIso: string;
  todaysBookings: BookingRecord[];
  todaysCompletedCount: number;
  todaysRemainingCount: number;
  pendingRequests: BookingRecord[];
  activeJobs: BookingRecord[];
  upcomingAcceptedJobs: BookingRecord[];
  completedJobs: BookingRecord[];
  earnings: WorkerEarningsSummary;
  performance: WorkerPerformanceStats;
}

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return INR_FORMATTER.format(safe);
}

function getBookingSortStartMs(booking: BookingRecord, now: Date): number {
  return (
    getBookingTimingInfo(booking, now).start?.getTime() ??
    Number.MAX_SAFE_INTEGER
  );
}

export function computeWorkerDashboardMetrics(
  workerId: string,
  allBookings: BookingRecord[],
  allReviews: ReviewRecord[],
  now: Date = new Date()
): WorkerDashboardMetrics {
  const todayIso = toLocalDateInputValue(now);
  const currentMonthPrefix = todayIso.slice(0, 7);

  const workerBookings = allBookings.filter((bk) => bk.workerId === workerId);
  const workerReviews = allReviews.filter((rev) => rev.workerId === workerId);

  const todaysBookings = workerBookings
    .filter(
      (bk) =>
        bk.date === todayIso &&
        bk.status !== 'Declined' &&
        bk.status !== 'Cancelled'
    )
    .sort((a, b) => getBookingSortStartMs(a, now) - getBookingSortStartMs(b, now));

  const todaysCompletedCount = todaysBookings.filter(
    (bk) => bk.status === 'Completed'
  ).length;
  const todaysRemainingCount = todaysBookings.length - todaysCompletedCount;

  const pendingRequests = workerBookings
    .filter((bk) => bk.status === 'Requested')
    .sort((a, b) => getBookingSortStartMs(a, now) - getBookingSortStartMs(b, now));

  const activeJobs = workerBookings
    .filter((bk) => {
      if (bk.status === 'In Progress') return true;
      if (bk.status === 'Accepted') {
        return getBookingTimingInfo(bk, now).isWithinSlotWindow;
      }
      return false;
    })
    .sort((a, b) => getBookingSortStartMs(a, now) - getBookingSortStartMs(b, now));

  const upcomingAcceptedJobs = workerBookings
    .filter(
      (bk) =>
        bk.status === 'Accepted' &&
        !getBookingTimingInfo(bk, now).isWithinSlotWindow
    )
    .sort((a, b) => getBookingSortStartMs(a, now) - getBookingSortStartMs(b, now));

  const completedJobs = workerBookings
    .filter((bk) => bk.status === 'Completed')
    .sort((a, b) => {
      const timeA = getBookingTimingInfo(a, now).start?.getTime() ?? 0;
      const timeB = getBookingTimingInfo(b, now).start?.getTime() ?? 0;
      return timeB - timeA;
    });

  // Earnings calculation (strictly from real completed jobs)
  let totalEarnings = 0;
  let todaysEarnings = 0;
  let thisMonthEarnings = 0;
  let loggedJobsCount = 0;
  let unloggedJobsCount = 0;
  const earningsByCatMap = new Map<string, { amount: number; jobCount: number }>();

  for (const job of completedJobs) {
    const hasAmount =
      typeof job.earningsAmount === 'number' &&
      Number.isFinite(job.earningsAmount) &&
      job.earningsAmount >= 0;

    if (!hasAmount) {
      unloggedJobsCount += 1;
      continue;
    }

    const amount = Math.round(job.earningsAmount as number);
    loggedJobsCount += 1;
    totalEarnings += amount;

    const completedDay = job.completedAt
      ? job.completedAt.slice(0, 10)
      : job.date;
    if (completedDay === todayIso || job.date === todayIso) {
      todaysEarnings += amount;
    }
    if (job.date.startsWith(currentMonthPrefix) || completedDay.startsWith(currentMonthPrefix)) {
      thisMonthEarnings += amount;
    }

    const prevCat = earningsByCatMap.get(job.categoryName) ?? {
      amount: 0,
      jobCount: 0,
    };
    earningsByCatMap.set(job.categoryName, {
      amount: prevCat.amount + amount,
      jobCount: prevCat.jobCount + 1,
    });
  }

  const byCategory: WorkerEarningsBreakdownItem[] = Array.from(
    earningsByCatMap.entries()
  )
    .map(([categoryName, entry]) => ({
      categoryName,
      amount: entry.amount,
      jobCount: entry.jobCount,
    }))
    .sort((a, b) => b.amount - a.amount || b.jobCount - a.jobCount);

  const averageEarningPerJob =
    loggedJobsCount > 0 ? Math.round(totalEarnings / loggedJobsCount) : 0;

  // Performance statistics
  const completedCount = completedJobs.length;
  const inProgressCount = workerBookings.filter(
    (bk) => bk.status === 'In Progress'
  ).length;
  const acceptedCount = workerBookings.filter(
    (bk) => bk.status === 'Accepted'
  ).length;
  const requestedCount = pendingRequests.length;
  const cancelledCount = workerBookings.filter(
    (bk) => bk.status === 'Cancelled'
  ).length;
  const declinedCount = workerBookings.filter(
    (bk) => bk.status === 'Declined'
  ).length;

  const uniqueCustomerSet = new Set(
    workerBookings
      .filter((bk) => bk.status !== 'Declined' && bk.status !== 'Cancelled')
      .map((bk) => bk.customerIdentifier)
  );

  const acceptedPipelineCount = completedCount + inProgressCount + acceptedCount;
  const decisionTotal = acceptedPipelineCount + declinedCount;
  const acceptanceRate =
    decisionTotal > 0
      ? Math.round((acceptedPipelineCount / decisionTotal) * 100)
      : null;

  const completionDenominator =
    completedCount + inProgressCount + acceptedCount + cancelledCount;
  const completionRate =
    completionDenominator > 0
      ? Math.round((completedCount / completionDenominator) * 100)
      : null;

  const ratingSummary = getWorkerRatingSummary(workerReviews, workerId);
  const repliedReviewsCount = workerReviews.filter(
    (rev) => Boolean(rev.workerReply?.trim())
  ).length;
  const reviewReplyRate =
    workerReviews.length > 0
      ? Math.round((repliedReviewsCount / workerReviews.length) * 100)
      : null;

  const categoryPerfMap = new Map<
    string,
    { totalJobs: number; completedJobs: number }
  >();
  for (const bk of workerBookings) {
    if (bk.status === 'Declined') continue;
    const prev = categoryPerfMap.get(bk.categoryName) ?? {
      totalJobs: 0,
      completedJobs: 0,
    };
    categoryPerfMap.set(bk.categoryName, {
      totalJobs: prev.totalJobs + 1,
      completedJobs: prev.completedJobs + (bk.status === 'Completed' ? 1 : 0),
    });
  }

  const topCategories = Array.from(categoryPerfMap.entries())
    .map(([categoryName, entry]) => ({
      categoryName,
      totalJobs: entry.totalJobs,
      completedJobs: entry.completedJobs,
    }))
    .sort((a, b) => b.totalJobs - a.totalJobs || b.completedJobs - a.completedJobs);

  return {
    todayIso,
    todaysBookings,
    todaysCompletedCount,
    todaysRemainingCount,
    pendingRequests,
    activeJobs,
    upcomingAcceptedJobs,
    completedJobs,
    earnings: {
      totalEarnings,
      todaysEarnings,
      thisMonthEarnings,
      loggedJobsCount,
      unloggedJobsCount,
      averageEarningPerJob,
      byCategory,
    },
    performance: {
      totalBookings: workerBookings.length,
      completedCount,
      inProgressCount,
      acceptedCount,
      requestedCount,
      cancelledCount,
      declinedCount,
      uniqueCustomersCount: uniqueCustomerSet.size,
      acceptanceRate,
      completionRate,
      ratingSummary,
      repliedReviewsCount,
      reviewReplyRate,
      topCategories,
    },
  };
}
