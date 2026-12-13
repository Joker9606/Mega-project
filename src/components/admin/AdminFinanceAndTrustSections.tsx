import { useMemo, useState, type FormEvent } from 'react';
import type { HomeServiceItem, ServiceCategory } from '../../data/servicesData';
import {
  computeBookingFinancials,
  downloadCsvFile,
  getCommissionRateForCategory,
  type CommissionConfig,
  type PlatformSettings,
} from '../../utils/adminStore';
import type {
  BookingPaymentStatus,
  BookingRecord,
  ReviewRecord,
  SupportTicketRecord,
  SupportTicketStatus,
  WorkerProfile,
} from '../../utils/networkStore';
import {
  TICKET_PRIORITY_STYLES,
  TICKET_STATUS_META,
  TICKET_TYPE_META,
  formatSupportTimestamp,
} from '../../utils/support';
import { formatInr } from '../../utils/workerStats';

/* ============================================================================
 * 7. PAYMENT MANAGEMENT SECTION
 * ========================================================================== */

interface PaymentManagementSectionProps {
  bookings: BookingRecord[];
  services: HomeServiceItem[];
  commissionConfig: CommissionConfig;
  onAdminUpdateBooking: (
    bookingId: string,
    updates: Partial<BookingRecord>
  ) => void;
}

export function PaymentManagementSection({
  bookings,
  services,
  commissionConfig,
  onAdminUpdateBooking,
}: PaymentManagementSectionProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | BookingPaymentStatus
  >('all');
  const [refundTarget, setRefundTarget] = useState<{
    booking: BookingRecord;
    payable: number;
  } | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [refundAmountInput, setRefundAmountInput] = useState('');

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings
      .map((bk) => ({
        booking: bk,
        fin: computeBookingFinancials(bk, services, commissionConfig),
      }))
      .filter(({ booking, fin }) => {
        if (statusFilter !== 'all' && fin.paymentStatus !== statusFilter) {
          return false;
        }
        if (!q) return true;
        return (
          booking.id.toLowerCase().includes(q) ||
          booking.customerName.toLowerCase().includes(q) ||
          booking.workerName.toLowerCase().includes(q) ||
          booking.serviceTitle.toLowerCase().includes(q)
        );
      });
  }, [bookings, commissionConfig, search, services, statusFilter]);

  const totals = useMemo(() => {
    let gross = 0;
    let commission = 0;
    let workerNet = 0;
    let refunded = 0;
    for (const bk of bookings) {
      if (bk.status === 'Cancelled' || bk.status === 'Declined') continue;
      const fin = computeBookingFinancials(bk, services, commissionConfig);
      if (fin.paymentStatus === 'Refunded') {
        refunded += fin.refundAmount;
      } else {
        gross += fin.netPayableAmount;
        commission += fin.commissionAmount;
        workerNet += fin.workerPayout;
      }
    }
    return { gross, commission, workerNet, refunded };
  }, [bookings, commissionConfig, services]);

  const handleMarkPaid = (bk: BookingRecord, gross: number, comm: number, rate: number) => {
    onAdminUpdateBooking(bk.id, {
      paymentStatus: 'Paid',
      paymentMethod: bk.paymentMethod ?? 'UPI / Online',
      paidAt: new Date().toISOString(),
      earningsAmount: bk.earningsAmount ?? gross,
      commissionRate: rate,
      commissionAmount: comm,
    });
  };

  const openRefundModal = (bk: BookingRecord, payable: number) => {
    setRefundTarget({ booking: bk, payable });
    setRefundAmountInput(String(payable));
    setRefundReason('');
  };

  const handleConfirmRefund = (e: FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    const amt = Math.max(
      0,
      Math.min(refundTarget.payable, Number(refundAmountInput) || refundTarget.payable)
    );
    onAdminUpdateBooking(refundTarget.booking.id, {
      paymentStatus: 'Refunded',
      refundAmount: amt,
      refundReason: refundReason.trim() || 'Admin processed customer refund',
      refundedAt: new Date().toISOString(),
    });
    setRefundTarget(null);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">
            Gross Transaction Volume
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900">
            {formatInr(totals.gross)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">
            Platform Commission Earned
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-blue-700">
            {formatInr(totals.commission)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">
            Net Worker Payouts
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-700">
            {formatInr(totals.workerNet)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Total Refunded</p>
          <p className="mt-1 font-display text-2xl font-bold text-rose-600">
            {formatInr(totals.refunded)}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search transactions by booking ID, customer, or worker..."
            className="w-full sm:max-w-sm rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <div className="flex items-center gap-1.5">
            {(['all', 'Paid', 'Pending', 'Refunded'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st === 'all' ? 'All' : st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Transaction / Booking</th>
                <th className="py-2.5 px-3">Customer → Worker</th>
                <th className="py-2.5 px-3">Payable</th>
                <th className="py-2.5 px-3">Commission</th>
                <th className="py-2.5 px-3">Worker Payout</th>
                <th className="py-2.5 px-3">Payment Status</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No transactions match the current filter.
                  </td>
                </tr>
              ) : (
                rows.map(({ booking: bk, fin }) => (
                  <tr key={bk.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3">
                      <div className="font-mono text-xs font-bold text-slate-900">
                        {bk.id}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {bk.serviceTitle} · {bk.formattedDate}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <div className="font-medium text-slate-800">
                        {bk.customerName}
                      </div>
                      <div className="text-slate-500">→ {bk.workerName}</div>
                    </td>
                    <td className="py-3 px-3">
                      {fin.grossAmount > 0 ? (
                        <div className="font-semibold text-slate-900">
                          {formatInr(fin.netPayableAmount)}
                        </div>
                      ) : (
                        <div className="text-xs font-medium text-slate-400">
                          Awaiting completion
                        </div>
                      )}
                      {fin.discountAmount > 0 && (
                        <div className="text-[11px] text-emerald-700">
                          -{formatInr(fin.discountAmount)} ({bk.couponCode})
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-blue-700">
                        {formatInr(fin.commissionAmount)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {fin.commissionRate}%
                      </div>
                    </td>
                    <td className="py-3 px-3 font-semibold text-emerald-700">
                      {formatInr(fin.workerPayout)}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          fin.paymentStatus === 'Paid'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : fin.paymentStatus === 'Refunded'
                              ? 'border-rose-200 bg-rose-50 text-rose-700'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {fin.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {fin.grossAmount > 0 && fin.paymentStatus !== 'Paid' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleMarkPaid(
                                bk,
                                fin.grossAmount,
                                fin.commissionAmount,
                                fin.commissionRate
                              )
                            }
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                          >
                            Mark Paid
                          </button>
                        )}
                        {fin.grossAmount > 0 && fin.paymentStatus !== 'Refunded' && (
                          <button
                            type="button"
                            onClick={() =>
                              openRefundModal(bk, fin.netPayableAmount)
                            }
                            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                          >
                            Refund
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {refundTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setRefundTarget(null)}
        >
          <form
            onSubmit={handleConfirmRefund}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">
              Issue Refund ({refundTarget.booking.id})
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Refund Amount (INR)
              </label>
              <input
                type="number"
                min={0}
                max={refundTarget.payable}
                required
                value={refundAmountInput}
                onChange={(e) => setRefundAmountInput(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Refund Reason
              </label>
              <textarea
                rows={2}
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="e.g., Service cancelled or quality resolution..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                Process Refund
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 8. COMMISSION MANAGEMENT SECTION
 * ========================================================================== */

interface CommissionManagementSectionProps {
  commissionConfig: CommissionConfig;
  categories: ServiceCategory[];
  bookings: BookingRecord[];
  services: HomeServiceItem[];
  onSaveCommission: (next: CommissionConfig) => void;
}

export function CommissionManagementSection({
  commissionConfig,
  categories,
  bookings,
  services,
  onSaveCommission,
}: CommissionManagementSectionProps) {
  const [globalRate, setGlobalRate] = useState(
    String(commissionConfig.globalRatePercent)
  );
  const [categoryRates, setCategoryRates] = useState<Record<string, string>>(
    () =>
      Object.fromEntries(
        Object.entries(commissionConfig.categoryRates).map(([k, v]) => [
          k,
          String(v),
        ])
      )
  );
  const [samplePrice, setSamplePrice] = useState('500');
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const cleanGlobal = Math.max(0, Math.min(50, Number(globalRate) || 0));
    const cleanOverrides: Record<string, number> = {};
    for (const [catId, raw] of Object.entries(categoryRates)) {
      if (raw.trim() === '') continue;
      const num = Number(raw);
      if (Number.isFinite(num)) {
        cleanOverrides[catId] = Math.max(0, Math.min(50, num));
      }
    }
    onSaveCommission({
      globalRatePercent: cleanGlobal,
      platformFeeInr: 0,
      categoryRates: cleanOverrides,
      updatedAt: new Date().toISOString(),
    });
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  const simPrice = Math.max(0, Number(samplePrice) || 0);
  const simCommRate = Math.max(0, Math.min(50, Number(globalRate) || 0));
  const simCommAmt = Math.round((simPrice * simCommRate) / 100);
  const simWorkerPayout = Math.max(0, simPrice - simCommAmt);

  const commissionByCategory = useMemo(() => {
    const map = new Map<string, { count: number; commission: number }>();
    for (const bk of bookings) {
      if (bk.status === 'Cancelled' || bk.status === 'Declined') continue;
      const fin = computeBookingFinancials(bk, services, commissionConfig);
      const prev = map.get(bk.categoryId) ?? { count: 0, commission: 0 };
      prev.count += 1;
      prev.commission += fin.commissionAmount;
      map.set(bk.categoryId, prev);
    }
    return map;
  }, [bookings, commissionConfig, services]);

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {savedBanner && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          ✓ Platform commission rates updated and applied to completed bookings.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900">
            Global Commission Structure
          </h3>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Default Platform Commission (%)
            </label>
            <input
              type="number"
              min={0}
              max={50}
              step={0.5}
              value={globalRate}
              onChange={(e) => setGlobalRate(e.target.value)}
              className="w-full sm:max-w-xs rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Applied to worker-collected amounts for categories without a custom
              override (0–50%).
            </p>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              Save Commission Settings
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900">
            Live Payout Simulator
          </h3>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Sample Amount Collected from Customer (₹)
            </label>
            <input
              type="number"
              min={0}
              value={samplePrice}
              onChange={(e) => setSamplePrice(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <dl className="space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-600">Collected from Customer</dt>
              <dd className="font-bold text-slate-900">
                {formatInr(simPrice)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">
                Platform Commission ({simCommRate}%)
              </dt>
              <dd className="font-bold text-blue-700">
                {formatInr(simCommAmt)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2">
              <dt className="font-semibold text-slate-800">
                Net Worker Payout
              </dt>
              <dd className="font-bold text-emerald-700">
                {formatInr(simWorkerPayout)}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Category Commission Overrides
            </h3>
            <p className="text-xs text-slate-500">
              Leave blank to inherit the global rate ({globalRate}%).
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 px-3">Effective Rate</th>
                <th className="py-2 px-3">Bookings</th>
                <th className="py-2 px-3">Commission Earned</th>
                <th className="py-2 pl-3 text-right">Custom Rate (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.map((cat) => {
                const stats = commissionByCategory.get(cat.id) ?? {
                  count: 0,
                  commission: 0,
                };
                const effective = getCommissionRateForCategory(
                  cat.id,
                  commissionConfig
                );
                return (
                  <tr key={cat.id}>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">
                      {cat.name}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-blue-700">
                      {effective}%
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {stats.count}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      {formatInr(stats.commission)}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <input
                        type="number"
                        min={0}
                        max={50}
                        step={0.5}
                        placeholder={`${globalRate}% (default)`}
                        value={categoryRates[cat.id] ?? ''}
                        onChange={(e) =>
                          setCategoryRates((p) => ({
                            ...p,
                            [cat.id]: e.target.value,
                          }))
                        }
                        className="w-32 rounded-lg border border-slate-200 px-2.5 py-1 text-right text-xs focus:border-blue-600 focus:outline-none"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </form>
  );
}

/* ============================================================================
 * 9. REVIEWS & COMPLAINTS MANAGEMENT SECTION
 * ========================================================================== */

interface ReviewsManagementSectionProps {
  reviews: ReviewRecord[];
  supportTickets: SupportTicketRecord[];
  onToggleHideReview: (reviewId: string, hidden: boolean, note?: string) => void;
  onDeleteReview: (reviewId: string) => void;
  onAdminReplyTicket: (ticketId: string, message: string) => void;
  onAdminUpdateTicketStatus: (
    ticketId: string,
    status: SupportTicketStatus,
    resolutionNote?: string
  ) => void;
  onBlockReportedWorker: (workerId: string, reason: string) => void;
}

export function ReviewsManagementSection({
  reviews,
  supportTickets,
  onToggleHideReview,
  onDeleteReview,
  onAdminReplyTicket,
  onAdminUpdateTicketStatus,
  onBlockReportedWorker,
}: ReviewsManagementSectionProps) {
  const [subTab, setSubTab] = useState<'reviews' | 'complaints'>('reviews');
  const [reviewFilter, setReviewFilter] = useState<'all' | 'visible' | 'hidden'>(
    'all'
  );
  const [ticketFilter, setTicketFilter] = useState<
    'all' | 'open' | 'report_worker' | 'complaint'
  >('all');
  const [activeTicket, setActiveTicket] = useState<SupportTicketRecord | null>(
    null
  );
  const [replyDraft, setReplyDraft] = useState('');
  const [resolutionDraft, setResolutionDraft] = useState('');

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (reviewFilter === 'visible' && r.isHidden) return false;
      if (reviewFilter === 'hidden' && !r.isHidden) return false;
      return true;
    });
  }, [reviewFilter, reviews]);

  const filteredTickets = useMemo(() => {
    return supportTickets.filter((t) => {
      if (
        ticketFilter === 'open' &&
        t.status !== 'Open' &&
        t.status !== 'Under Review'
      ) {
        return false;
      }
      if (ticketFilter === 'report_worker' && t.type !== 'report_worker') {
        return false;
      }
      if (ticketFilter === 'complaint' && t.type !== 'complaint') {
        return false;
      }
      return true;
    });
  }, [supportTickets, ticketFilter]);

  const openTicketCount = supportTickets.filter(
    (t) => t.status === 'Open' || t.status === 'Under Review'
  ).length;

  const syncedActiveTicket = activeTicket
    ? supportTickets.find((t) => t.id === activeTicket.id) ?? activeTicket
    : null;

  const handleSendReply = (e: FormEvent) => {
    e.preventDefault();
    if (!syncedActiveTicket || replyDraft.trim().length < 3) return;
    onAdminReplyTicket(syncedActiveTicket.id, replyDraft.trim());
    setReplyDraft('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSubTab('reviews')}
          className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer ${
            subTab === 'reviews'
              ? 'bg-slate-900 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Customer Reviews ({reviews.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('complaints')}
          className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer ${
            subTab === 'complaints'
              ? 'bg-slate-900 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Complaints &amp; Worker Reports ({supportTickets.length})
          {openTicketCount > 0 && (
            <span className="ml-2 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
              {openTicketCount} open
            </span>
          )}
        </button>
      </div>

      {subTab === 'reviews' ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-base font-bold text-slate-900">
              Review Moderation
            </h3>
            <div className="flex items-center gap-1.5">
              {(['all', 'visible', 'hidden'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setReviewFilter(f)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                    reviewFilter === f
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {filteredReviews.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No reviews submitted yet.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredReviews.map((rev) => (
                <div
                  key={rev.id}
                  className={`rounded-xl border p-4 ${
                    rev.isHidden
                      ? 'border-rose-200 bg-rose-50/40'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-slate-900">
                          {rev.customerName}
                        </span>
                        <span className="text-xs text-slate-400">→</span>
                        <span className="font-semibold text-sm text-blue-700">
                          {rev.workerName}
                        </span>
                        <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-bold text-amber-800">
                          ★ {rev.rating}/5
                        </span>
                        {rev.isHidden && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                            Hidden from public
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {rev.serviceTitle} · {rev.city} ·{' '}
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </p>
                      {rev.headline && (
                        <p className="mt-2 text-xs font-bold text-slate-800">
                          {rev.headline}
                        </p>
                      )}
                      <p className="mt-1 text-sm text-slate-700">
                        {rev.comment}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onToggleHideReview(
                            rev.id,
                            !rev.isHidden,
                            !rev.isHidden ? 'Moderated by admin' : undefined
                          )
                        }
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        {rev.isHidden ? 'Restore' : 'Hide'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Delete this review permanently?')) {
                            onDeleteReview(rev.id);
                          }
                        }}
                        className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="font-display text-base font-bold text-slate-900">
              Complaints, Support &amp; Safety Reports Queue
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', 'All'],
                  ['open', 'Open / In Review'],
                  ['complaint', 'Complaints'],
                  ['report_worker', 'Worker Reports'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTicketFilter(key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    ticketFilter === key
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredTickets.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No support tickets or complaints in this view.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredTickets.map((ticket) => (
                <div
                  key={ticket.id}
                  className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-700">
                        {ticket.id}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${TICKET_TYPE_META[ticket.type].badgeClass}`}
                      >
                        {TICKET_TYPE_META[ticket.type].label}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${TICKET_PRIORITY_STYLES[ticket.priority]}`}
                      >
                        {ticket.priority}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${TICKET_STATUS_META[ticket.status].badgeClass}`}
                      >
                        {ticket.status}
                      </span>
                    </div>
                    <h4 className="font-semibold text-sm text-slate-900">
                      {ticket.subject}
                    </h4>
                    <p className="text-xs text-slate-600">
                      {ticket.description}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Submitted by <strong>{ticket.userName}</strong> (
                      {ticket.userRole}) · {ticket.city} ·{' '}
                      {formatSupportTimestamp(ticket.createdAt)}
                      {ticket.reportedWorkerName
                        ? ` · Reported Worker: ${ticket.reportedWorkerName}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTicket(ticket);
                        setResolutionDraft(ticket.resolutionNote ?? '');
                      }}
                      className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      Review &amp; Respond
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {syncedActiveTicket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setActiveTicket(null)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {syncedActiveTicket.subject}
                </h3>
                <p className="text-xs text-slate-500">
                  {syncedActiveTicket.id} · {syncedActiveTicket.category} ·{' '}
                  {syncedActiveTicket.userName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTicket(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700 space-y-1.5">
              <p>{syncedActiveTicket.description}</p>
              {syncedActiveTicket.reportedWorkerId && (
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200">
                  <span className="font-semibold text-rose-700">
                    Reported Worker: {syncedActiveTicket.reportedWorkerName} (
                    {syncedActiveTicket.reportedWorkerId})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onBlockReportedWorker(
                        syncedActiveTicket.reportedWorkerId!,
                        `Suspended following report ${syncedActiveTicket.id}: ${syncedActiveTicket.category}`
                      )
                    }
                    className="rounded-lg bg-rose-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    Block Reported Worker
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ticket Status
                </label>
                <select
                  value={syncedActiveTicket.status}
                  onChange={(e) =>
                    onAdminUpdateTicketStatus(
                      syncedActiveTicket.id,
                      e.target.value as SupportTicketStatus,
                      resolutionDraft.trim() || undefined
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold focus:border-blue-600 focus:outline-none"
                >
                  {(['Open', 'Under Review', 'Resolved', 'Closed'] as const).map(
                    (st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Resolution Note
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={resolutionDraft}
                    onChange={(e) => setResolutionDraft(e.target.value)}
                    placeholder="Official resolution summary..."
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onAdminUpdateTicketStatus(
                        syncedActiveTicket.id,
                        syncedActiveTicket.status,
                        resolutionDraft.trim()
                      )
                    }
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Conversation Thread
              </h4>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {(syncedActiveTicket.followUpNotes ?? []).length === 0 ? (
                  <p className="text-xs text-slate-500">No replies yet.</p>
                ) : (
                  syncedActiveTicket.followUpNotes?.map((note) => (
                    <div
                      key={note.id}
                      className={`rounded-xl border p-2.5 text-xs ${
                        note.authorRole === 'admin'
                          ? 'border-blue-200 bg-blue-50/70'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex justify-between text-[11px] text-slate-500">
                        <strong className="text-slate-800">
                          {note.authorName} ({note.authorRole})
                        </strong>
                        <span>{formatSupportTimestamp(note.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-slate-700">{note.message}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSendReply} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  placeholder="Write an admin response visible to the user..."
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  Send Reply
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 10. REPORTS SECTION (Revenue, Bookings, Performance)
 * ========================================================================== */

interface ReportsSectionProps {
  bookings: BookingRecord[];
  workers: WorkerProfile[];
  categories: ServiceCategory[];
  services: HomeServiceItem[];
  reviews: ReviewRecord[];
  commissionConfig: CommissionConfig;
}

export function ReportsSection({
  bookings,
  workers,
  categories,
  services,
  reviews,
  commissionConfig,
}: ReportsSectionProps) {
  const [reportTab, setReportTab] = useState<
    'revenue' | 'bookings' | 'performance'
  >('revenue');
  const [cityFilter, setCityFilter] = useState('all');

  const cities = useMemo(
    () => Array.from(new Set(bookings.map((b) => b.city))).sort(),
    [bookings]
  );

  const scopedBookings = useMemo(
    () =>
      cityFilter === 'all'
        ? bookings
        : bookings.filter((b) => b.city === cityFilter),
    [bookings, cityFilter]
  );

  const categoryRevenue = useMemo(() => {
    const map = new Map<
      string,
      { label: string; bookings: number; gross: number; commission: number }
    >();
    for (const cat of categories) {
      map.set(cat.id, {
        label: cat.shortLabel,
        bookings: 0,
        gross: 0,
        commission: 0,
      });
    }
    for (const bk of scopedBookings) {
      if (bk.status === 'Cancelled' || bk.status === 'Declined') continue;
      const fin = computeBookingFinancials(bk, services, commissionConfig);
      const entry = map.get(bk.categoryId) ?? {
        label: bk.categoryName,
        bookings: 0,
        gross: 0,
        commission: 0,
      };
      entry.bookings += 1;
      entry.gross += fin.netPayableAmount;
      entry.commission += fin.commissionAmount;
      map.set(bk.categoryId, entry);
    }
    return Array.from(map.values())
      .filter((x) => x.bookings > 0)
      .sort((a, b) => b.gross - a.gross);
  }, [categories, commissionConfig, scopedBookings, services]);

  const maxCategoryGross = Math.max(
    1,
    ...categoryRevenue.map((c) => c.gross)
  );

  const workerPerformance = useMemo(() => {
    return workers
      .map((w) => {
        const wBookings = scopedBookings.filter((b) => b.workerId === w.id);
        const completed = wBookings.filter((b) => b.status === 'Completed');
        const revenue = completed.reduce(
          (sum, b) =>
            sum +
            computeBookingFinancials(b, services, commissionConfig).grossAmount,
          0
        );
        const ratingCount = reviews.filter((r) => r.workerId === w.id);
        const avgRating =
          ratingCount.length > 0
            ? ratingCount.reduce((s, r) => s + r.rating, 0) / ratingCount.length
            : 0;
        return {
          worker: w,
          totalJobs: wBookings.length,
          completedJobs: completed.length,
          completionRate:
            wBookings.length > 0
              ? Math.round((completed.length / wBookings.length) * 100)
              : 0,
          revenue,
          avgRating,
          reviewCount: ratingCount.length,
        };
      })
      .sort((a, b) => b.completedJobs - a.completedJobs || b.revenue - a.revenue);
  }, [commissionConfig, reviews, scopedBookings, services, workers]);

  const handleExportCsv = () => {
    if (reportTab === 'revenue') {
      downloadCsvFile(
        `revenue-report-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Booking ID', 'Date', 'City', 'Category', 'Gross (INR)', 'Discount (INR)', 'Commission (INR)', 'Worker Payout (INR)', 'Payment Status'],
        scopedBookings.map((b) => {
          const fin = computeBookingFinancials(b, services, commissionConfig);
          return [
            b.id,
            b.date,
            b.city,
            b.categoryName,
            fin.netPayableAmount,
            fin.discountAmount,
            fin.commissionAmount,
            fin.workerPayout,
            fin.paymentStatus,
          ];
        })
      );
    } else if (reportTab === 'bookings') {
      downloadCsvFile(
        `bookings-report-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Booking ID', 'Service', 'Category', 'City', 'Date', 'Slot', 'Customer', 'Worker', 'Status'],
        scopedBookings.map((b) => [
          b.id,
          b.serviceTitle,
          b.categoryName,
          b.city,
          b.date,
          b.timeSlot,
          b.customerName,
          b.workerName,
          b.status,
        ])
      );
    } else {
      downloadCsvFile(
        `worker-performance-report-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Worker ID', 'Name', 'City', 'Total Jobs', 'Completed Jobs', 'Completion %', 'Revenue (INR)', 'Avg Rating'],
        workerPerformance.map((p) => [
          p.worker.id,
          p.worker.name,
          p.worker.city,
          p.totalJobs,
          p.completedJobs,
          p.completionRate,
          p.revenue,
          p.avgRating.toFixed(1),
        ])
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['revenue', 'Revenue & Commission'],
              ['bookings', 'Bookings Breakdown'],
              ['performance', 'Worker Performance'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setReportTab(key)}
              className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer ${
                reportTab === key
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="all">All Cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleExportCsv}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            Export CSV
          </button>
        </div>
      </div>

      {reportTab === 'revenue' && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900">
            Revenue &amp; Commission by Category
          </h3>
          {categoryRevenue.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">
              No active booking revenue recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {categoryRevenue.map((row) => {
                const widthPct = Math.max(
                  6,
                  Math.round((row.gross / maxCategoryGross) * 100)
                );
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-800">
                        {row.label} ({row.bookings} bookings)
                      </span>
                      <span className="text-slate-900 font-semibold">
                        {formatInr(row.gross)} · Comm:{' '}
                        <span className="text-blue-700">
                          {formatInr(row.commission)}
                        </span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {reportTab === 'bookings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900">
              Booking Status Distribution
            </h3>
            {(
              [
                'Requested',
                'Accepted',
                'In Progress',
                'Completed',
                'Cancelled',
                'Declined',
              ] as const
            ).map((st) => {
              const count = scopedBookings.filter((b) => b.status === st).length;
              const pct =
                scopedBookings.length > 0
                  ? Math.round((count / scopedBookings.length) * 100)
                  : 0;
              return (
                <div key={st} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{st}</span>
                    <span className="font-semibold text-slate-900">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900">
              Bookings by City
            </h3>
            {cities.length === 0 ? (
              <p className="text-sm text-slate-500">No city booking data yet.</p>
            ) : (
              cities.map((city) => {
                const count = bookings.filter((b) => b.city === city).length;
                const pct = Math.round((count / Math.max(1, bookings.length)) * 100);
                return (
                  <div key={city} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">{city}</span>
                      <span className="font-semibold text-slate-900">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {reportTab === 'performance' && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs overflow-x-auto">
          <h3 className="font-display text-base font-bold text-slate-900 mb-3">
            Worker Performance Leaderboard
          </h3>
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-3">Worker</th>
                <th className="py-2 px-3">City</th>
                <th className="py-2 px-3">Completed / Total</th>
                <th className="py-2 px-3">Completion Rate</th>
                <th className="py-2 px-3">Gross Generated</th>
                <th className="py-2 pl-3 text-right">Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {workerPerformance.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-6 text-center text-sm text-slate-500"
                  >
                    No registered workers yet.
                  </td>
                </tr>
              ) : (
                workerPerformance.map((p) => (
                  <tr key={p.worker.id}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">
                      {p.worker.name}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {p.worker.city}
                    </td>
                    <td className="py-2.5 px-3 text-slate-800">
                      {p.completedJobs} / {p.totalJobs}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-emerald-700">
                      {p.completionRate}%
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      {formatInr(p.revenue)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-semibold text-amber-700">
                      {p.reviewCount > 0
                        ? `★ ${p.avgRating.toFixed(1)} (${p.reviewCount})`
                        : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 11. SETTINGS SECTION (Platform Configuration)
 * ========================================================================== */

interface SettingsSectionProps {
  settings: PlatformSettings;
  onSaveSettings: (next: PlatformSettings) => void;
  onResetCatalogDefaults: () => void;
  onExportBackup: () => void;
}

export function SettingsSection({
  settings,
  onSaveSettings,
  onResetCatalogDefaults,
  onExportBackup,
}: SettingsSectionProps) {
  const [form, setForm] = useState<PlatformSettings>(settings);
  const [saved, setSaved] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...form,
      brandName: form.brandName.trim() || settings.brandName,
      cancellationWindowHours: Math.max(
        0,
        Math.min(72, Number(form.cancellationWindowHours) || 6)
      ),
      taxPercent: Math.max(0, Math.min(30, Number(form.taxPercent) || 0)),
      updatedAt: new Date().toISOString(),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {saved && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          ✓ Platform configuration saved.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900">
            Brand &amp; Support Contact
          </h3>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Platform Brand Name
              </label>
              <input
                type="text"
                value={form.brandName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, brandName: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Support Email
              </label>
              <input
                type="email"
                value={form.supportEmail}
                onChange={(e) =>
                  setForm((p) => ({ ...p, supportEmail: e.target.value }))
                }
                placeholder="support@example.com"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Support Phone
              </label>
              <input
                type="text"
                value={form.supportPhone}
                onChange={(e) =>
                  setForm((p) => ({ ...p, supportPhone: e.target.value }))
                }
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cancel Window (Hours)
                </label>
                <input
                  type="number"
                  min={0}
                  max={72}
                  value={form.cancellationWindowHours}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      cancellationWindowHours: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tax / GST (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={form.taxPercent}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      taxPercent: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900">
            Operational &amp; Safety Policies
          </h3>
          <div className="space-y-3 text-xs">
            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.requireWorkerApproval}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    requireWorkerApproval: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              <span>
                <strong className="text-slate-900 block">
                  Require Admin Approval for New Workers
                </strong>
                <span className="text-slate-500">
                  When enabled, newly registered workers remain Pending until
                  approved by Admin before appearing in city search.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.maintenanceMode}
                onChange={(e) =>
                  setForm((p) => ({ ...p, maintenanceMode: e.target.checked }))
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-amber-600"
              />
              <span>
                <strong className="text-slate-900 block">
                  Platform Maintenance Notice Banner
                </strong>
                <span className="text-slate-500">
                  Displays a platform-wide notice banner on the consumer home
                  screen.
                </span>
              </span>
            </label>

            {form.maintenanceMode && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Maintenance Banner Message
                </label>
                <input
                  type="text"
                  value={form.maintenanceMessage}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      maintenanceMessage: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Export Platform JSON Backup
          </button>
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  'Restore default categories and services catalog?'
                )
              ) {
                onResetCatalogDefaults();
              }
            }}
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
          >
            Reset Catalog to Defaults
          </button>
        </div>
        <button
          type="submit"
          className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
        >
          Save Configuration
        </button>
      </div>
    </form>
  );
}
