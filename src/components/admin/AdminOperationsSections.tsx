import { useMemo, useState, type FormEvent } from 'react';
import { ALL_INDIAN_CITY_LABELS } from '../../data/indianCities';
import type { CategoryId, ServiceCategory } from '../../data/servicesData';
import type {
  BookingRecord,
  BookingStatus,
  CustomerSummary,
  ReviewRecord,
  StoredAccount,
  WorkerApprovalStatus,
  WorkerProfile,
} from '../../utils/networkStore';
import { getWorkerRatingSummary } from '../../utils/reviews';
import { formatInr } from '../../utils/workerStats';

const BOOKING_STATUS_OPTIONS: BookingStatus[] = [
  'Requested',
  'Accepted',
  'In Progress',
  'Completed',
  'Cancelled',
  'Declined',
];

const BOOKING_STATUS_BADGE: Record<BookingStatus, string> = {
  Requested: 'bg-amber-50 text-amber-800 border-amber-200',
  Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200',
  Completed: 'bg-teal-50 text-teal-700 border-teal-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  Declined: 'bg-red-50 text-red-700 border-red-200',
};

const APPROVAL_BADGE: Record<WorkerApprovalStatus, string> = {
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

/* ============================================================================
 * 1. USER MANAGEMENT SECTION
 * ========================================================================== */

interface UserManagementSectionProps {
  accounts: StoredAccount[];
  customers: CustomerSummary[];
  bookings: BookingRecord[];
  onToggleBlockAccount: (
    accountId: string,
    blocked: boolean,
    reason?: string
  ) => void;
  onUpdateCustomerAccount: (
    accountId: string,
    updates: { name: string; phone: string; city: string }
  ) => void;
  onDeleteAccount: (accountId: string) => void;
}

export function UserManagementSection({
  accounts,
  customers,
  bookings,
  onToggleBlockAccount,
  onUpdateCustomerAccount,
  onDeleteAccount,
}: UserManagementSectionProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'blocked'>(
    'all'
  );
  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerSummary | null>(null);
  const [editingCustomer, setEditingCustomer] =
    useState<CustomerSummary | null>(null);
  const [editForm, setEditForm] = useState({ name: '', phone: '', city: '' });
  const [blockingTarget, setBlockingTarget] =
    useState<CustomerSummary | null>(null);
  const [blockReason, setBlockReason] = useState('');

  const customerMetrics = useMemo(() => {
    const map = new Map<
      string,
      { count: number; completed: number; spend: number }
    >();
    for (const bk of bookings) {
      const key = bk.customerId || bk.customerIdentifier.toLowerCase();
      const prev = map.get(key) ?? { count: 0, completed: 0, spend: 0 };
      prev.count += 1;
      if (bk.status === 'Completed') {
        prev.completed += 1;
        prev.spend += bk.earningsAmount ?? 0;
      }
      map.set(key, prev);
    }
    return map;
  }, [bookings]);

  const getMetrics = (c: CustomerSummary) => {
    return (
      customerMetrics.get(c.id) ??
      customerMetrics.get(c.identifier.toLowerCase()) ??
      customerMetrics.get(c.email.toLowerCase()) ?? {
        count: 0,
        completed: 0,
        spend: 0,
      }
    );
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter === 'active' && c.isBlocked) return false;
      if (statusFilter === 'blocked' && !c.isBlocked) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
      );
    });
  }, [customers, search, statusFilter]);

  const activeCount = customers.filter((c) => !c.isBlocked).length;
  const blockedCount = customers.filter((c) => c.isBlocked).length;

  const openEdit = (c: CustomerSummary) => {
    setEditingCustomer(c);
    setEditForm({ name: c.name, phone: c.phone, city: c.city });
  };

  const handleSaveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingCustomer || !editForm.name.trim()) return;
    onUpdateCustomerAccount(editingCustomer.id, {
      name: editForm.name.trim(),
      phone: editForm.phone.trim(),
      city: editForm.city,
    });
    setEditingCustomer(null);
  };

  const handleConfirmBlock = (e: FormEvent) => {
    e.preventDefault();
    if (!blockingTarget) return;
    onToggleBlockAccount(
      blockingTarget.id,
      true,
      blockReason.trim() || 'Policy violation'
    );
    setBlockingTarget(null);
    setBlockReason('');
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Total Customers</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900">
            {customers.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Active Customers</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-700">
            {activeCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Blocked Customers</p>
          <p className="mt-1 font-display text-2xl font-bold text-rose-600">
            {blockedCount}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers by name, ID, email, phone, or city..."
            className="w-full sm:max-w-sm rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <div className="flex items-center gap-1.5">
            {(['all', 'active', 'blocked'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Customer</th>
                <th className="py-2.5 px-3">Contact</th>
                <th className="py-2.5 px-3">City</th>
                <th className="py-2.5 px-3">Bookings</th>
                <th className="py-2.5 px-3">Total Spend</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No customer accounts match the current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((customer) => {
                  const m = getMetrics(customer);
                  return (
                    <tr key={customer.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-slate-900">
                          {customer.name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {customer.id}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        <div>{customer.email}</div>
                        <div className="text-[11px] text-slate-500">
                          {customer.phone}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        {customer.city}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-800">
                        {m.count} ({m.completed} done)
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900">
                        {formatInr(m.spend)}
                      </td>
                      <td className="py-3 px-3">
                        {customer.isBlocked ? (
                          <span className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                            Blocked
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedCustomer(customer)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(customer)}
                            className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 cursor-pointer"
                          >
                            Edit
                          </button>
                          {customer.isBlocked ? (
                            <button
                              type="button"
                              onClick={() =>
                                onToggleBlockAccount(customer.id, false)
                              }
                              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                            >
                              Unblock
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setBlockingTarget(customer);
                                setBlockReason('');
                              }}
                              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                            >
                              Block
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Delete customer account ${customer.name} (${customer.id})?`
                                )
                              ) {
                                onDeleteAccount(customer.id);
                              }
                            }}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* View Customer Modal */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setSelectedCustomer(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {selectedCustomer.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedCustomer.id} · Joined{' '}
                  {new Date(selectedCustomer.joinedAt).toLocaleDateString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs">
              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="font-semibold text-slate-900 break-all">
                  {selectedCustomer.email}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Phone</dt>
                <dd className="font-semibold text-slate-900">
                  {selectedCustomer.phone}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">City</dt>
                <dd className="font-semibold text-slate-900">
                  {selectedCustomer.city}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Status</dt>
                <dd className="font-semibold text-slate-900">
                  {selectedCustomer.isBlocked
                    ? `Blocked (${selectedCustomer.blockedReason || 'No reason'})`
                    : 'Active'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">Saved Address</dt>
                <dd className="font-medium text-slate-800">
                  {accounts.find((a) => a.id === selectedCustomer.id)?.address ||
                    'Not specified'}
                </dd>
              </div>
            </dl>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Recent Bookings
              </h4>
              {bookings.filter(
                (b) =>
                  b.customerId === selectedCustomer.id ||
                  b.customerIdentifier.toLowerCase() ===
                    selectedCustomer.identifier.toLowerCase()
              ).length === 0 ? (
                <p className="text-xs text-slate-500">
                  No bookings placed by this customer yet.
                </p>
              ) : (
                <ul className="space-y-2 max-h-48 overflow-y-auto">
                  {bookings
                    .filter(
                      (b) =>
                        b.customerId === selectedCustomer.id ||
                        b.customerIdentifier.toLowerCase() ===
                          selectedCustomer.identifier.toLowerCase()
                    )
                    .map((b) => (
                      <li
                        key={b.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            {b.serviceTitle}
                          </div>
                          <div className="text-slate-500">
                            {b.id} · {b.formattedDate} · Worker: {b.workerName}
                          </div>
                        </div>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${BOOKING_STATUS_BADGE[b.status]}`}
                        >
                          {b.status}
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Customer Modal */}
      {editingCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setEditingCustomer(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">
              Manage Customer: {editingCustomer.name}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, name: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  required
                  value={editForm.phone}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, phone: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  City
                </label>
                <select
                  value={editForm.city}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, city: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  {ALL_INDIAN_CITY_LABELS.map((cityLabel) => (
                    <option key={cityLabel} value={cityLabel}>
                      {cityLabel}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Block Customer Modal */}
      {blockingTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setBlockingTarget(null)}
        >
          <form
            onSubmit={handleConfirmBlock}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">
              Block Customer Account
            </h3>
            <p className="text-xs text-slate-600">
              Blocking <strong>{blockingTarget.name}</strong> prevents them from
              logging in or placing new bookings.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Suspension Reason
              </label>
              <textarea
                rows={3}
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="e.g., Repeated no-shows or policy violation..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBlockingTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                Confirm Block
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. WORKER MANAGEMENT SECTION
 * ========================================================================== */

interface WorkerManagementSectionProps {
  accounts: StoredAccount[];
  workers: WorkerProfile[];
  categories: ServiceCategory[];
  bookings: BookingRecord[];
  reviews: ReviewRecord[];
  onApproveWorker: (
    workerId: string,
    status: WorkerApprovalStatus,
    note?: string
  ) => void;
  onToggleVerifyWorker: (workerId: string, verified: boolean) => void;
  onToggleBlockAccount: (
    accountId: string,
    blocked: boolean,
    reason?: string
  ) => void;
  onToggleWorkerAvailability: (workerId: string, available: boolean) => void;
  onDeleteAccount: (accountId: string) => void;
}

export function WorkerManagementSection({
  accounts,
  workers,
  categories,
  bookings,
  reviews,
  onApproveWorker,
  onToggleVerifyWorker,
  onToggleBlockAccount,
  onToggleWorkerAvailability,
  onDeleteAccount,
}: WorkerManagementSectionProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<
    'all' | 'pending' | 'approved' | 'rejected' | 'verified' | 'blocked'
  >('all');
  const [inspectWorker, setInspectWorker] = useState<WorkerProfile | null>(null);
  const [rejectTarget, setRejectTarget] = useState<WorkerProfile | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const categoryMap = useMemo(
    () =>
      Object.fromEntries(categories.map((c) => [c.id, c])) as Record<
        CategoryId,
        ServiceCategory
      >,
    [categories]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workers.filter((w) => {
      if (filter === 'pending' && w.workerApprovalStatus !== 'Pending')
        return false;
      if (filter === 'approved' && w.workerApprovalStatus !== 'Approved')
        return false;
      if (filter === 'rejected' && w.workerApprovalStatus !== 'Rejected')
        return false;
      if (filter === 'verified' && !w.isVerifiedByAdmin) return false;
      if (filter === 'blocked' && !w.isBlocked) return false;

      if (!q) return true;
      const catName =
        (w.serviceCategoryIds[0] &&
          categoryMap[w.serviceCategoryIds[0]]?.name.toLowerCase()) ||
        '';
      return (
        w.name.toLowerCase().includes(q) ||
        w.email.toLowerCase().includes(q) ||
        w.phone.includes(q) ||
        w.city.toLowerCase().includes(q) ||
        w.id.toLowerCase().includes(q) ||
        catName.includes(q)
      );
    });
  }, [categoryMap, filter, search, workers]);

  const pendingCount = workers.filter(
    (w) => w.workerApprovalStatus === 'Pending'
  ).length;
  const verifiedCount = workers.filter((w) => w.isVerifiedByAdmin).length;
  const blockedCount = workers.filter((w) => w.isBlocked).length;

  const handleRejectSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    onApproveWorker(
      rejectTarget.id,
      'Rejected',
      rejectReason.trim() || 'Does not meet onboarding verification requirements.'
    );
    setRejectTarget(null);
    setRejectReason('');
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Total Workers</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900">
            {workers.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">
            Pending Approval
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-700">
            {pendingCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Admin Verified</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-700">
            {verifiedCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Blocked Workers</p>
          <p className="mt-1 font-display text-2xl font-bold text-rose-600">
            {blockedCount}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search workers by name, ID, category, city, or phone..."
            className="w-full lg:max-w-sm rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'All'],
                ['pending', 'Pending'],
                ['approved', 'Approved'],
                ['rejected', 'Rejected'],
                ['verified', 'Verified'],
                ['blocked', 'Blocked'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  filter === key
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Worker</th>
                <th className="py-2.5 px-3">Category &amp; City</th>
                <th className="py-2.5 px-3">Aadhaar / KYC</th>
                <th className="py-2.5 px-3">Approval</th>
                <th className="py-2.5 px-3">Jobs &amp; Rating</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No workers match the selected filter.
                  </td>
                </tr>
              ) : (
                filtered.map((worker) => {
                  const rawAcc = accounts.find((a) => a.id === worker.id);
                  const cat =
                    worker.serviceCategoryIds[0] &&
                    categoryMap[worker.serviceCategoryIds[0]];
                  const workerJobs = bookings.filter(
                    (b) => b.workerId === worker.id
                  );
                  const completedJobs = workerJobs.filter(
                    (b) => b.status === 'Completed'
                  ).length;
                  const rating = getWorkerRatingSummary(reviews, worker.id);
                  return (
                    <tr key={worker.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            {worker.name}
                          </span>
                          {worker.isVerifiedByAdmin && (
                            <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                              ✓ Verified
                            </span>
                          )}
                          {worker.isBlocked && (
                            <span className="rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                              Blocked
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {worker.id} · {worker.phone}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-800">
                          {cat?.shortLabel ||
                            worker.serviceCategoryIds[0] ||
                            'Unassigned'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {worker.city} ·{' '}
                          {worker.isAvailable ? 'Online' : 'Offline'}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <div className="font-mono text-slate-700">
                          {rawAcc?.aadhaarLast4
                            ? `XXXX XXXX ${rawAcc.aadhaarLast4}`
                            : 'Not provided'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {worker.isVerifiedByAdmin
                            ? 'Admin Verified'
                            : 'Pending Check'}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${APPROVAL_BADGE[worker.workerApprovalStatus]}`}
                        >
                          {worker.workerApprovalStatus}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-700">
                        <div>
                          {completedJobs} / {workerJobs.length} jobs
                        </div>
                        <div className="text-[11px] text-slate-500">
                          ★{' '}
                          {rating.totalReviews > 0
                            ? `${(rating.averageRating ?? 0).toFixed(1)} (${rating.totalReviews})`
                            : 'No reviews'}
                        </div>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectWorker(worker)}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            Inspect
                          </button>
                          {worker.workerApprovalStatus !== 'Approved' && (
                            <button
                              type="button"
                              onClick={() =>
                                onApproveWorker(worker.id, 'Approved')
                              }
                              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {worker.workerApprovalStatus !== 'Rejected' && (
                            <button
                              type="button"
                              onClick={() => {
                                setRejectTarget(worker);
                                setRejectReason('');
                              }}
                              className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                            >
                              Reject
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onToggleVerifyWorker(
                                worker.id,
                                !worker.isVerifiedByAdmin
                              )
                            }
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                              worker.isVerifiedByAdmin
                                ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                                : 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                            }`}
                          >
                            {worker.isVerifiedByAdmin ? 'Unverify' : 'Verify'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onToggleBlockAccount(
                                worker.id,
                                !worker.isBlocked,
                                !worker.isBlocked
                                  ? 'Suspended by platform admin'
                                  : undefined
                              )
                            }
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                              worker.isBlocked
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-rose-200 bg-rose-50 text-rose-700'
                            }`}
                          >
                            {worker.isBlocked ? 'Unblock' : 'Block'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Worker Modal */}
      {inspectWorker && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setInspectWorker(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {inspectWorker.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {inspectWorker.id} · {inspectWorker.city}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectWorker(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs">
              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="font-semibold text-slate-900 break-all">
                  {inspectWorker.email}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Phone</dt>
                <dd className="font-semibold text-slate-900">
                  {inspectWorker.phone}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Service Details</dt>
                <dd className="font-semibold text-slate-900">
                  {inspectWorker.serviceDetails || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Experience</dt>
                <dd className="font-semibold text-slate-900">
                  {typeof inspectWorker.experienceYears === 'number'
                    ? `${inspectWorker.experienceYears} years`
                    : 'Not listed'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">Skills</dt>
                <dd className="mt-1 flex flex-wrap gap-1">
                  {inspectWorker.skills.length > 0 ? (
                    inspectWorker.skills.map((s) => (
                      <span
                        key={s}
                        className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[11px]"
                      >
                        {s}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-500">No skills added</span>
                  )}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">Bio</dt>
                <dd className="text-slate-700 mt-0.5">
                  {inspectWorker.bio || 'No bio written.'}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() =>
                  onToggleWorkerAvailability(
                    inspectWorker.id,
                    !inspectWorker.isAvailable
                  )
                }
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {inspectWorker.isAvailable
                  ? 'Set Worker Offline'
                  : 'Set Worker Online'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `Permanently delete worker ${inspectWorker.name}?`
                    )
                  ) {
                    onDeleteAccount(inspectWorker.id);
                    setInspectWorker(null);
                  }
                }}
                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                Delete Worker
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Worker Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setRejectTarget(null)}
        >
          <form
            onSubmit={handleRejectSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">
              Reject Worker Application
            </h3>
            <p className="text-xs text-slate-600">
              Rejecting <strong>{rejectTarget.name}</strong> removes them from
              public city search listings.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Rejection Reason
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Incomplete Aadhaar / skill details..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 3. BOOKING MANAGEMENT SECTION
 * ========================================================================== */

interface BookingManagementSectionProps {
  bookings: BookingRecord[];
  workers: WorkerProfile[];
  onAdminUpdateBooking: (
    bookingId: string,
    updates: Partial<BookingRecord>
  ) => void;
  onDeleteBooking: (bookingId: string) => void;
}

export function BookingManagementSection({
  bookings,
  workers,
  onAdminUpdateBooking,
  onDeleteBooking,
}: BookingManagementSectionProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [selectedBooking, setSelectedBooking] = useState<BookingRecord | null>(
    null
  );
  const [adminNoteDraft, setAdminNoteDraft] = useState('');
  const [reassignWorkerId, setReassignWorkerId] = useState('');

  const availableCities = useMemo(
    () => Array.from(new Set(bookings.map((b) => b.city))).sort(),
    [bookings]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (cityFilter !== 'all' && b.city !== cityFilter) return false;
      if (!q) return true;
      return (
        b.id.toLowerCase().includes(q) ||
        b.serviceTitle.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.workerName.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q)
      );
    });
  }, [bookings, cityFilter, search, statusFilter]);

  const openManageModal = (bk: BookingRecord) => {
    setSelectedBooking(bk);
    setAdminNoteDraft(bk.adminNote ?? '');
    setReassignWorkerId(bk.workerId);
  };

  const handleSaveManage = () => {
    if (!selectedBooking) return;
    const newWorker = workers.find((w) => w.id === reassignWorkerId);
    onAdminUpdateBooking(selectedBooking.id, {
      adminNote: adminNoteDraft.trim() || undefined,
      ...(newWorker && newWorker.id !== selectedBooking.workerId
        ? { workerId: newWorker.id, workerName: newWorker.name }
        : {}),
    });
    setSelectedBooking(null);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {BOOKING_STATUS_OPTIONS.map((st) => (
          <div
            key={st}
            className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs"
          >
            <p className="text-[11px] font-medium text-slate-500">{st}</p>
            <p className="mt-1 font-display text-xl font-bold text-slate-900">
              {bookings.filter((b) => b.status === st).length}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by booking ID, service, customer, or worker..."
            className="w-full lg:max-w-sm rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | BookingStatus)
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              {BOOKING_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">All Cities</option>
              {availableCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Booking</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Worker</th>
                <th className="py-2.5 px-3">Schedule &amp; City</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No bookings found.
                  </td>
                </tr>
              ) : (
                filtered.map((bk) => (
                  <tr key={bk.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-900">
                        {bk.serviceTitle}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {bk.id}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      <div className="font-medium">{bk.customerName}</div>
                      <div className="text-[11px] text-slate-500">
                        {bk.customerIdentifier}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      <div className="font-medium">{bk.workerName}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {bk.workerId}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600">
                      <div>
                        {bk.formattedDate} · {bk.timeSlot}
                      </div>
                      <div className="text-slate-500">{bk.city}</div>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={bk.status}
                        onChange={(e) =>
                          onAdminUpdateBooking(bk.id, {
                            status: e.target.value as BookingStatus,
                            ...(e.target.value === 'Completed' &&
                            !bk.completedAt
                              ? { completedAt: new Date().toLocaleString() }
                              : {}),
                          })
                        }
                        aria-label={`Status for ${bk.id}`}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${BOOKING_STATUS_BADGE[bk.status]}`}
                      >
                        {BOOKING_STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openManageModal(bk)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          Manage
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete booking ${bk.id}?`)) {
                              onDeleteBooking(bk.id);
                            }
                          }}
                          className="rounded-lg border border-rose-200 px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manage Booking Modal */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setSelectedBooking(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Booking {selectedBooking.id}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedBooking.serviceTitle} · {selectedBooking.city}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs">
              <div>
                <dt className="text-slate-500">Customer</dt>
                <dd className="font-semibold text-slate-900">
                  {selectedBooking.customerName}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Schedule</dt>
                <dd className="font-semibold text-slate-900">
                  {selectedBooking.formattedDate} ({selectedBooking.timeSlot})
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">Service Address</dt>
                <dd className="font-medium text-slate-800">
                  {selectedBooking.location}
                </dd>
              </div>
              {selectedBooking.specialInstructions && (
                <div className="col-span-2">
                  <dt className="text-slate-500">Customer Instructions</dt>
                  <dd className="text-slate-700">
                    {selectedBooking.specialInstructions}
                  </dd>
                </div>
              )}
            </dl>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Worker
                </label>
                <select
                  value={reassignWorkerId}
                  onChange={(e) => setReassignWorkerId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  {workers.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.city}) — {w.id}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Admin Internal Note
                </label>
                <textarea
                  rows={2}
                  value={adminNoteDraft}
                  onChange={(e) => setAdminNoteDraft(e.target.value)}
                  placeholder="Add escalation, reassignment, or support notes..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveManage}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                Save Updates
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
