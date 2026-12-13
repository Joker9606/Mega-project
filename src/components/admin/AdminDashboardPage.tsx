import { useMemo, useState } from 'react';
import type { HomeServiceItem, ServiceCategory } from '../../data/servicesData';
import {
  computeBookingFinancials,
  type CommissionConfig,
  type OfferCoupon,
  type PlatformSettings,
} from '../../utils/adminStore';
import type {
  BookingRecord,
  CustomerSummary,
  ReviewRecord,
  StoredAccount,
  SupportTicketRecord,
  SupportTicketStatus,
  WorkerApprovalStatus,
  WorkerProfile,
} from '../../utils/networkStore';
import { formatInr } from '../../utils/workerStats';
import type { AuthenticatedUser } from '../AuthPage';
import { BrandLogo } from '../BrandLogo';
import {
  CategoryManagementSection,
  OffersManagementSection,
  ServiceManagementSection,
} from './AdminCatalogAndPromoSections';
import {
  CommissionManagementSection,
  PaymentManagementSection,
  ReportsSection,
  ReviewsManagementSection,
  SettingsSection,
} from './AdminFinanceAndTrustSections';
import {
  BookingManagementSection,
  UserManagementSection,
  WorkerManagementSection,
} from './AdminOperationsSections';

export type AdminPageId =
  | 'dashboard'
  | 'users'
  | 'workers'
  | 'services'
  | 'categories'
  | 'bookings'
  | 'payments'
  | 'commissions'
  | 'reviews'
  | 'reports'
  | 'offers'
  | 'settings';

interface AdminNavItem {
  id: AdminPageId;
  label: string;
  group: 'Overview' | 'Operations' | 'Catalog & Offers' | 'Finance' | 'Trust & System';
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { id: 'dashboard', label: 'Dashboard', group: 'Overview' },
  { id: 'users', label: 'User Management', group: 'Operations' },
  { id: 'workers', label: 'Worker Management', group: 'Operations' },
  { id: 'bookings', label: 'Booking Management', group: 'Operations' },
  { id: 'services', label: 'Service Management', group: 'Catalog & Offers' },
  { id: 'categories', label: 'Category Management', group: 'Catalog & Offers' },
  { id: 'offers', label: 'Offers & Coupons', group: 'Catalog & Offers' },
  { id: 'payments', label: 'Payment Management', group: 'Finance' },
  { id: 'commissions', label: 'Commission Management', group: 'Finance' },
  { id: 'reviews', label: 'Reviews Management', group: 'Trust & System' },
  { id: 'reports', label: 'Reports', group: 'Trust & System' },
  { id: 'settings', label: 'Settings', group: 'Trust & System' },
];

const NAV_GROUPS: AdminNavItem['group'][] = [
  'Overview',
  'Operations',
  'Catalog & Offers',
  'Finance',
  'Trust & System',
];

const PAGE_DESCRIPTIONS: Record<AdminPageId, string> = {
  dashboard: 'Platform-wide bookings, revenue, customers, and worker operations.',
  users: 'View, edit, block, and manage registered customer accounts.',
  workers: 'Approve, reject, verify identity badges, and manage service workers.',
  services: 'Add, edit, and control active marketplace services.',
  categories: 'Organize and configure service categories across cities.',
  bookings: 'Monitor all bookings, reassign workers, and update job statuses.',
  payments: 'Track customer transactions, refunds, and platform commissions.',
  commissions: 'Configure global and category-specific commission rates.',
  reviews: 'Moderate customer reviews and resolve complaints & safety reports.',
  reports: 'Analyze revenue, booking trends, and worker performance with CSV export.',
  offers: 'Create and manage promotional offers and discount coupon codes.',
  settings: 'Configure platform policies, brand settings, and data backups.',
};

interface AdminDashboardPageProps {
  user: AuthenticatedUser;
  accounts: StoredAccount[];
  customers: CustomerSummary[];
  workers: WorkerProfile[];
  bookings: BookingRecord[];
  reviews: ReviewRecord[];
  supportTickets: SupportTicketRecord[];
  categories: ServiceCategory[];
  services: HomeServiceItem[];
  commissionConfig: CommissionConfig;
  offers: OfferCoupon[];
  platformSettings: PlatformSettings;
  onSaveCategories: (next: ServiceCategory[]) => void;
  onSaveServices: (next: HomeServiceItem[]) => void;
  onSaveCommissionConfig: (next: CommissionConfig) => void;
  onSaveOffers: (next: OfferCoupon[]) => void;
  onSavePlatformSettings: (next: PlatformSettings) => void;
  onResetCatalogDefaults: () => void;
  onToggleBlockAccount: (
    accountId: string,
    blocked: boolean,
    reason?: string
  ) => void;
  onUpdateCustomerAccount: (
    accountId: string,
    updates: { name: string; phone: string; city: string }
  ) => void;
  onApproveWorker: (
    workerId: string,
    status: WorkerApprovalStatus,
    note?: string
  ) => void;
  onToggleVerifyWorker: (workerId: string, verified: boolean) => void;
  onToggleWorkerAvailability: (workerId: string, available: boolean) => void;
  onDeleteAccount: (accountId: string) => void;
  onAdminUpdateBooking: (
    bookingId: string,
    updates: Partial<BookingRecord>
  ) => void;
  onDeleteBooking: (bookingId: string) => void;
  onToggleHideReview: (reviewId: string, hidden: boolean, note?: string) => void;
  onDeleteReview: (reviewId: string) => void;
  onAdminReplyTicket: (ticketId: string, message: string) => void;
  onAdminUpdateTicketStatus: (
    ticketId: string,
    status: SupportTicketStatus,
    resolutionNote?: string
  ) => void;
  onLogout: () => void;
}

export function AdminDashboardPage({
  user,
  accounts,
  customers,
  workers,
  bookings,
  reviews,
  supportTickets,
  categories,
  services,
  commissionConfig,
  offers,
  platformSettings,
  onSaveCategories,
  onSaveServices,
  onSaveCommissionConfig,
  onSaveOffers,
  onSavePlatformSettings,
  onResetCatalogDefaults,
  onToggleBlockAccount,
  onUpdateCustomerAccount,
  onApproveWorker,
  onToggleVerifyWorker,
  onToggleWorkerAvailability,
  onDeleteAccount,
  onAdminUpdateBooking,
  onDeleteBooking,
  onToggleHideReview,
  onDeleteReview,
  onAdminReplyTicket,
  onAdminUpdateTicketStatus,
  onLogout,
}: AdminDashboardPageProps) {
  const [activePage, setActivePage] = useState<AdminPageId>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const pendingWorkersCount = useMemo(
    () => workers.filter((w) => w.workerApprovalStatus === 'Pending').length,
    [workers]
  );

  const openTicketsCount = useMemo(
    () =>
      supportTickets.filter(
        (t) => t.status === 'Open' || t.status === 'Under Review'
      ).length,
    [supportTickets]
  );

  const dashboardStats = useMemo(() => {
    let grossRevenue = 0;
    let totalCommission = 0;
    let activeBookings = 0;
    let completedBookings = 0;

    for (const bk of bookings) {
      if (
        bk.status === 'Requested' ||
        bk.status === 'Accepted' ||
        bk.status === 'In Progress'
      ) {
        activeBookings += 1;
      }
      if (bk.status === 'Completed') {
        completedBookings += 1;
      }
      if (bk.status !== 'Cancelled' && bk.status !== 'Declined') {
        const fin = computeBookingFinancials(bk, services, commissionConfig);
        if (fin.paymentStatus !== 'Refunded') {
          grossRevenue += fin.netPayableAmount;
          totalCommission += fin.commissionAmount;
        }
      }
    }

    const activeCustomers = customers.filter((c) => !c.isBlocked).length;
    const approvedWorkers = workers.filter(
      (w) => !w.isBlocked && w.workerApprovalStatus === 'Approved'
    ).length;

    return {
      grossRevenue,
      totalCommission,
      activeBookings,
      completedBookings,
      activeCustomers,
      approvedWorkers,
    };
  }, [bookings, commissionConfig, customers, services, workers]);

  const topCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const bk of bookings) {
      counts.set(bk.categoryId, (counts.get(bk.categoryId) ?? 0) + 1);
    }
    return categories
      .map((cat) => ({
        id: cat.id,
        label: cat.shortLabel,
        count: counts.get(cat.id) ?? 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [bookings, categories]);

  const maxTopCatCount = Math.max(1, ...topCategories.map((c) => c.count));

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      accounts,
      bookings,
      reviews,
      supportTickets,
      categories,
      services,
      commissionConfig,
      offers,
      platformSettings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `snhn-platform-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const activeNavMeta = ADMIN_NAV_ITEMS.find((i) => i.id === activePage)!;

  const renderBadgeForItem = (id: AdminPageId) => {
    if (id === 'workers' && pendingWorkersCount > 0) {
      return (
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
          {pendingWorkersCount}
        </span>
      );
    }
    if (id === 'reviews' && openTicketsCount > 0) {
      return (
        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
          {openTicketsCount}
        </span>
      );
    }
    return null;
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-slate-900 text-slate-100">
      <div className="p-4 space-y-5 overflow-y-auto">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <div>
            <div className="font-display text-sm font-bold text-white leading-tight">
              {platformSettings.brandName}
            </div>
            <span className="mt-1 inline-flex items-center rounded-full bg-blue-600/20 border border-blue-500/30 px-2 py-0.5 text-[10px] font-semibold text-blue-300">
              Admin Control Center
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <nav className="space-y-4" aria-label="Admin Navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group}>
              <div className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {group}
              </div>
              <ul className="space-y-0.5">
                {ADMIN_NAV_ITEMS.filter((item) => item.group === group).map(
                  (item) => {
                    const isActive = activePage === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setActivePage(item.id);
                            setMobileNavOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-blue-600 text-white shadow-sm'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <span className="truncate">{item.label}</span>
                          {renderBadgeForItem(item.id)}
                        </button>
                      </li>
                    );
                  }
                )}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-800 space-y-2.5">
        <div className="rounded-xl bg-slate-800/80 px-3 py-2.5 text-xs">
          <div className="font-semibold text-white truncate">{user.name}</div>
          <div className="text-[11px] text-slate-400 truncate">
            {user.identifier}
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full rounded-xl border border-slate-700 bg-slate-800/60 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-rose-600 hover:border-rose-600 hover:text-white transition-colors cursor-pointer"
        >
          Log Out
        </button>
      </div>
    </div>
  );

  const renderDashboardOverview = () => (
    <div className="space-y-6">
      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Total Bookings
            </span>
            <span className="rounded-lg bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
              {dashboardStats.activeBookings} active
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900">
            {bookings.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {dashboardStats.completedBookings} completed jobs
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Platform Revenue
            </span>
            <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
              Comm: {formatInr(dashboardStats.totalCommission)}
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900">
            {formatInr(dashboardStats.grossRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Global commission rate: {commissionConfig.globalRatePercent}%
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Registered Users
            </span>
            <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
              {dashboardStats.activeCustomers} active
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900">
            {customers.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {customers.length - dashboardStats.activeCustomers} blocked accounts
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Service Workers
            </span>
            <span className="rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
              {pendingWorkersCount} pending
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900">
            {workers.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {dashboardStats.approvedWorkers} approved ·{' '}
            {workers.filter((w) => w.isVerifiedByAdmin).length} verified
          </p>
        </div>
      </div>

      {/* Middle Analytics & Pending Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Top Categories by Booking Demand
              </h3>
              <p className="text-xs text-slate-500">
                Live distribution across {services.length} catalog services
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('reports')}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              View Full Reports →
            </button>
          </div>
          <div className="space-y-3">
            {topCategories.map((cat) => {
              const pct = Math.round((cat.count / maxTopCatCount) * 100);
              return (
                <div key={cat.id} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-slate-700">{cat.label}</span>
                    <span className="font-semibold text-slate-900">
                      {cat.count} bookings
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${cat.count > 0 ? Math.max(6, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900">
            Operations Attention Queue
          </h3>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setActivePage('workers')}
              className="w-full flex items-center justify-between rounded-xl border border-slate-200 p-3 text-left hover:border-blue-300 hover:bg-blue-50/40 transition-colors cursor-pointer"
            >
              <div>
                <div className="text-xs font-bold text-slate-900">
                  Worker Onboarding &amp; KYC
                </div>
                <div className="text-[11px] text-slate-500">
                  {pendingWorkersCount} awaiting approval ·{' '}
                  {workers.filter((w) => !w.isVerifiedByAdmin).length} unverified
                </div>
              </div>
              <span className="text-xs font-semibold text-blue-600">
                Manage →
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActivePage('reviews')}
              className="w-full flex items-center justify-between rounded-xl border border-slate-200 p-3 text-left hover:border-blue-300 hover:bg-blue-50/40 transition-colors cursor-pointer"
            >
              <div>
                <div className="text-xs font-bold text-slate-900">
                  Complaints &amp; Safety Reports
                </div>
                <div className="text-[11px] text-slate-500">
                  {openTicketsCount} open / under review tickets
                </div>
              </div>
              <span className="text-xs font-semibold text-blue-600">
                Review →
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActivePage('offers')}
              className="w-full flex items-center justify-between rounded-xl border border-slate-200 p-3 text-left hover:border-blue-300 hover:bg-blue-50/40 transition-colors cursor-pointer"
            >
              <div>
                <div className="text-xs font-bold text-slate-900">
                  Active Promotional Offers
                </div>
                <div className="text-[11px] text-slate-500">
                  {offers.filter((o) => o.isActive).length} active coupons ·{' '}
                  {offers.reduce((s, o) => s + o.usedCount, 0)} redemptions
                </div>
              </div>
              <span className="text-xs font-semibold text-blue-600">
                Configure →
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Recent Bookings Table */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-slate-900">
            Recent Platform Bookings
          </h3>
          <button
            type="button"
            onClick={() => setActivePage('bookings')}
            className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
          >
            View All Bookings →
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 px-3">Service</th>
                <th className="py-2 px-3">Customer</th>
                <th className="py-2 px-3">Worker</th>
                <th className="py-2 px-3">City</th>
                <th className="py-2 px-3">Amount</th>
                <th className="py-2 pl-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-6 text-center text-sm text-slate-500"
                  >
                    No bookings have been placed yet.
                  </td>
                </tr>
              ) : (
                bookings.slice(0, 6).map((bk) => {
                  const fin = computeBookingFinancials(
                    bk,
                    services,
                    commissionConfig
                  );
                  return (
                    <tr key={bk.id}>
                      <td className="py-2.5 pr-3 font-mono text-xs text-slate-600">
                        {bk.id}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {bk.serviceTitle}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {bk.customerName}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {bk.workerName}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{bk.city}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {fin.grossAmount > 0
                          ? formatInr(fin.netPayableAmount)
                          : 'Pending'}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800">
                          {bk.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderActiveSection = () => {
    switch (activePage) {
      case 'dashboard':
        return renderDashboardOverview();
      case 'users':
        return (
          <UserManagementSection
            accounts={accounts}
            customers={customers}
            bookings={bookings}
            onToggleBlockAccount={onToggleBlockAccount}
            onUpdateCustomerAccount={onUpdateCustomerAccount}
            onDeleteAccount={onDeleteAccount}
          />
        );
      case 'workers':
        return (
          <WorkerManagementSection
            accounts={accounts}
            workers={workers}
            categories={categories}
            bookings={bookings}
            reviews={reviews}
            onApproveWorker={onApproveWorker}
            onToggleVerifyWorker={onToggleVerifyWorker}
            onToggleBlockAccount={onToggleBlockAccount}
            onToggleWorkerAvailability={onToggleWorkerAvailability}
            onDeleteAccount={onDeleteAccount}
          />
        );
      case 'services':
        return (
          <ServiceManagementSection
            services={services}
            categories={categories}
            onSaveServices={onSaveServices}
          />
        );
      case 'categories':
        return (
          <CategoryManagementSection
            categories={categories}
            services={services}
            workers={workers}
            onSaveCategories={onSaveCategories}
          />
        );
      case 'bookings':
        return (
          <BookingManagementSection
            bookings={bookings}
            workers={workers}
            onAdminUpdateBooking={onAdminUpdateBooking}
            onDeleteBooking={onDeleteBooking}
          />
        );
      case 'payments':
        return (
          <PaymentManagementSection
            bookings={bookings}
            services={services}
            commissionConfig={commissionConfig}
            onAdminUpdateBooking={onAdminUpdateBooking}
          />
        );
      case 'commissions':
        return (
          <CommissionManagementSection
            commissionConfig={commissionConfig}
            categories={categories}
            bookings={bookings}
            services={services}
            onSaveCommission={onSaveCommissionConfig}
          />
        );
      case 'reviews':
        return (
          <ReviewsManagementSection
            reviews={reviews}
            supportTickets={supportTickets}
            onToggleHideReview={onToggleHideReview}
            onDeleteReview={onDeleteReview}
            onAdminReplyTicket={onAdminReplyTicket}
            onAdminUpdateTicketStatus={onAdminUpdateTicketStatus}
            onBlockReportedWorker={(workerId, reason) =>
              onToggleBlockAccount(workerId, true, reason)
            }
          />
        );
      case 'reports':
        return (
          <ReportsSection
            bookings={bookings}
            workers={workers}
            categories={categories}
            services={services}
            reviews={reviews}
            commissionConfig={commissionConfig}
          />
        );
      case 'offers':
        return (
          <OffersManagementSection
            offers={offers}
            categories={categories}
            onSaveOffers={onSaveOffers}
          />
        );
      case 'settings':
        return (
          <SettingsSection
            settings={platformSettings}
            onSaveSettings={onSavePlatformSettings}
            onResetCatalogDefaults={onResetCatalogDefaults}
            onExportBackup={handleExportBackup}
          />
        );
    }
  };

  return (
    <div className="min-h-dvh flex bg-slate-100/70 text-slate-900">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-dvh">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-slate-900/50"
          onClick={() => setMobileNavOpen(false)}
        >
          <div
            className="w-72 max-w-[85vw] h-full"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open admin menu"
                className="lg:hidden rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                ☰
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 truncate">
                  {activeNavMeta.label}
                </h1>
                <p className="text-xs text-slate-500 truncate">
                  {PAGE_DESCRIPTIONS[activePage]}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="hidden md:block">
                <BrandLogo />
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="lg:hidden rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Log Out
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {renderActiveSection()}
        </main>
      </div>
    </div>
  );
}
