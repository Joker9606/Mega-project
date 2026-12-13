import { useMemo, useState, type FormEvent } from 'react';
import type { HomeServiceItem, ServiceCategory } from '../../data/servicesData';
import {
  CATEGORY_GRADIENT_PRESETS,
  type OfferCoupon,
  type OfferDiscountType,
} from '../../utils/adminStore';
import type { WorkerProfile } from '../../utils/networkStore';

/* ============================================================================
 * 4. SERVICE MANAGEMENT SECTION
 * ========================================================================== */

interface ServiceManagementSectionProps {
  services: HomeServiceItem[];
  categories: ServiceCategory[];
  onSaveServices: (next: HomeServiceItem[]) => void;
}

export function ServiceManagementSection({
  services,
  categories,
  onSaveServices,
}: ServiceManagementSectionProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '',
    categoryId: categories[0]?.id ?? 'plumbing',
    tagline: '',
    duration: '45 mins',
    tagsText: '',
    includesText: '',
    isPopular: false,
    isActive: true,
  });

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (categoryFilter !== 'all' && s.categoryId !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.tagline.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [categoryFilter, search, services]);

  const openCreateModal = () => {
    const defaultCat = categories[0]?.id ?? 'plumbing';
    setEditingId(null);
    setForm({
      title: '',
      categoryId: defaultCat,
      tagline: '',
      duration: '45 mins',
      tagsText: '',
      includesText: '',
      isPopular: false,
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (svc: HomeServiceItem) => {
    setEditingId(svc.id);
    setForm({
      title: svc.title,
      categoryId: svc.categoryId,
      tagline: svc.tagline,
      duration: svc.duration,
      tagsText: svc.tags.join(', '),
      includesText: svc.includes.join('\n'),
      isPopular: Boolean(svc.isPopular),
      isActive: svc.isActive !== false,
    });
    setModalOpen(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;

    const tags = form.tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const includes = form.includesText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (editingId) {
      onSaveServices(
        services.map((svc) =>
          svc.id === editingId
            ? {
                ...svc,
                title: form.title.trim(),
                categoryId: form.categoryId,
                tagline: form.tagline.trim() || 'Essential neighborhood service',
                duration: form.duration.trim() || '45 mins',
                tags: tags.length > 0 ? tags : [form.title.trim().toLowerCase()],
                includes:
                  includes.length > 0
                    ? includes
                    : ['Standard on-site inspection and service delivery'],
                isPopular: form.isPopular,
                isActive: form.isActive,
              }
            : svc
        )
      );
    } else {
      const slug = form.title
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const newSvc: HomeServiceItem = {
        id: `svc-${slug || Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        categoryId: form.categoryId,
        title: form.title.trim(),
        tagline: form.tagline.trim() || 'Essential neighborhood service',
        duration: form.duration.trim() || '45 mins',
        tags: tags.length > 0 ? tags : [form.title.trim().toLowerCase()],
        includes:
          includes.length > 0
            ? includes
            : ['Standard on-site inspection and service delivery'],
        isPopular: form.isPopular,
        isActive: form.isActive,
      };
      onSaveServices([newSvc, ...services]);
    }
    setModalOpen(false);
  };

  const handleToggleActive = (id: string) => {
    onSaveServices(
      services.map((s) =>
        s.id === id ? { ...s, isActive: s.isActive === false } : s
      )
    );
  };

  const handleDelete = (svc: HomeServiceItem) => {
    if (window.confirm(`Delete service "${svc.title}"?`)) {
      onSaveServices(services.filter((s) => s.id !== svc.id));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-600">
            Manage all catalog services, durations, and active visibility.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-blue-700 cursor-pointer"
        >
          <span>+ Add New Service</span>
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search services by name or tag..."
            className="w-full sm:max-w-sm rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">All Categories ({services.length})</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Service</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Duration</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((svc) => {
                const isActive = svc.isActive !== false;
                return (
                  <tr key={svc.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {svc.title}
                        </span>
                        {svc.isPopular && (
                          <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            Popular
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {svc.tagline}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      {categoryMap[svc.categoryId]?.shortLabel ?? svc.categoryId}
                    </td>
                    <td className="py-3 px-3 text-slate-600">{svc.duration}</td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(svc.id)}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                          isActive
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-100 text-slate-500'
                        }`}
                      >
                        {isActive ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(svc)}
                          className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(svc)}
                          className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-3.5 max-h-[90dvh] overflow-y-auto"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">
              {editingId ? 'Edit Service' : 'Add New Service'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Service Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="e.g., RO Water Purifier Repair"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category *
                </label>
                <select
                  value={form.categoryId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, categoryId: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Estimated Duration
                </label>
                <input
                  type="text"
                  value={form.duration}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, duration: e.target.value }))
                  }
                  placeholder="e.g., 45 mins"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tagline
                </label>
                <input
                  type="text"
                  value={form.tagline}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, tagline: e.target.value }))
                  }
                  placeholder="Short summary..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Search Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.tagsText}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, tagsText: e.target.value }))
                  }
                  placeholder="ro, purifier, filter, water"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  What&apos;s Included (one per line)
                </label>
                <textarea
                  rows={3}
                  value={form.includesText}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, includesText: e.target.value }))
                  }
                  placeholder="Filter cleaning & TDS check&#10;Leak inspection & pipe fitting"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isPopular}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, isPopular: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  Mark as Popular
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, isActive: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  Active in Marketplace
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                {editingId ? 'Save Changes' : 'Create Service'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 5. CATEGORY MANAGEMENT SECTION
 * ========================================================================== */

interface CategoryManagementSectionProps {
  categories: ServiceCategory[];
  services: HomeServiceItem[];
  workers: WorkerProfile[];
  onSaveCategories: (next: ServiceCategory[]) => void;
}

export function CategoryManagementSection({
  categories,
  services,
  workers,
  onSaveCategories,
}: CategoryManagementSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    id: '',
    name: '',
    shortLabel: '',
    description: '',
    presetIndex: 0,
    isActive: true,
  });

  const openCreate = () => {
    setEditingId(null);
    setForm({
      id: '',
      name: '',
      shortLabel: '',
      description: '',
      presetIndex: 0,
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (cat: ServiceCategory) => {
    const presetIdx = CATEGORY_GRADIENT_PRESETS.findIndex(
      (p) => p.bgClass === cat.bgClass
    );
    setEditingId(cat.id);
    setForm({
      id: cat.id,
      name: cat.name,
      shortLabel: cat.shortLabel,
      description: cat.description ?? '',
      presetIndex: presetIdx >= 0 ? presetIdx : 0,
      isActive: cat.isActive !== false,
    });
    setModalOpen(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const preset =
      CATEGORY_GRADIENT_PRESETS[form.presetIndex] ??
      CATEGORY_GRADIENT_PRESETS[0];

    if (editingId) {
      onSaveCategories(
        categories.map((cat) =>
          cat.id === editingId
            ? {
                ...cat,
                name: form.name.trim(),
                shortLabel: form.shortLabel.trim() || form.name.trim(),
                description: form.description.trim() || undefined,
                accentBg: preset.accentBg,
                bgClass: preset.bgClass,
                isActive: form.isActive,
              }
            : cat
        )
      );
    } else {
      const generatedId = (form.id.trim() || form.shortLabel || form.name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const uniqueId = categories.some((c) => c.id === generatedId)
        ? `${generatedId}-${Date.now().toString(36).slice(-4)}`
        : generatedId || `cat-${Date.now().toString(36)}`;
      onSaveCategories([
        ...categories,
        {
          id: uniqueId,
          name: form.name.trim(),
          shortLabel: form.shortLabel.trim() || form.name.trim(),
          description: form.description.trim() || undefined,
          accentBg: preset.accentBg,
          bgClass: preset.bgClass,
          isActive: form.isActive,
        },
      ]);
    }
    setModalOpen(false);
  };

  const handleDelete = (cat: ServiceCategory) => {
    const linkedServices = services.filter((s) => s.categoryId === cat.id).length;
    if (linkedServices > 0) {
      window.alert(
        `Cannot delete "${cat.name}" while ${linkedServices} service(s) belong to it. Reassign or delete those services first, or disable the category.`
      );
      return;
    }
    if (window.confirm(`Delete category "${cat.name}"?`)) {
      onSaveCategories(categories.filter((c) => c.id !== cat.id));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Organize service categories, marketplace badges, and category
          availability.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-blue-700 cursor-pointer"
        >
          + Add Category
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat) => {
          const svcCount = services.filter((s) => s.categoryId === cat.id).length;
          const workerCount = workers.filter((w) =>
            w.serviceCategoryIds.includes(cat.id)
          ).length;
          const active = cat.isActive !== false;
          return (
            <div
              key={cat.id}
              className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span
                    className={`inline-block rounded-lg bg-gradient-to-r ${cat.bgClass} px-2.5 py-1 text-[11px] font-bold text-white`}
                  >
                    {cat.shortLabel}
                  </span>
                  <h4 className="mt-2 font-display text-sm font-bold text-slate-900">
                    {cat.name}
                  </h4>
                  <p className="text-[11px] font-mono text-slate-400">
                    {cat.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSaveCategories(
                      categories.map((c) =>
                        c.id === cat.id
                          ? { ...c, isActive: c.isActive === false }
                          : c
                      )
                    )
                  }
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                    active
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-slate-100 text-slate-500'
                  }`}
                >
                  {active ? 'Active' : 'Hidden'}
                </button>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                <span>
                  <strong className="text-slate-900">{svcCount}</strong>{' '}
                  services ·{' '}
                  <strong className="text-slate-900">{workerCount}</strong>{' '}
                  workers
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(cat)}
                    className="rounded-lg border border-rose-200 px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-3.5"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">
              {editingId ? 'Edit Category' : 'Add Service Category'}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category Display Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="e.g., Home Security & CCTV"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Short Label *
                </label>
                <input
                  type="text"
                  required
                  value={form.shortLabel}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, shortLabel: e.target.value }))
                  }
                  placeholder="e.g., Security"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Color Theme
                </label>
                <select
                  value={form.presetIndex}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      presetIndex: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  {CATEGORY_GRADIENT_PRESETS.map((preset, idx) => (
                    <option key={preset.label} value={idx}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {!editingId && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Slug ID (optional)
                </label>
                <input
                  type="text"
                  value={form.id}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, id: e.target.value }))
                  }
                  placeholder="auto-generated if blank"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-blue-600 focus:outline-none"
                />
              </div>
            )}
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) =>
                  setForm((p) => ({ ...p, isActive: e.target.checked }))
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              Visible to users and workers
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                {editingId ? 'Save Changes' : 'Create Category'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 6. OFFERS & COUPONS SECTION
 * ========================================================================== */

interface OffersManagementSectionProps {
  offers: OfferCoupon[];
  categories: ServiceCategory[];
  onSaveOffers: (next: OfferCoupon[]) => void;
}

export function OffersManagementSection({
  offers,
  categories,
  onSaveOffers,
}: OffersManagementSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: '',
    title: '',
    description: '',
    discountType: 'percentage' as OfferDiscountType,
    discountValue: '15',
    maxDiscount: '150',
    minOrderAmount: '199',
    categoryId: 'all',
    validUntil: '2027-12-31',
    usageLimit: '200',
    isActive: true,
  });

  const openCreate = () => {
    setEditingId(null);
    setForm({
      code: '',
      title: '',
      description: '',
      discountType: 'percentage',
      discountValue: '15',
      maxDiscount: '150',
      minOrderAmount: '199',
      categoryId: 'all',
      validUntil: '2027-12-31',
      usageLimit: '200',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (offer: OfferCoupon) => {
    setEditingId(offer.id);
    setForm({
      code: offer.code,
      title: offer.title,
      description: offer.description,
      discountType: offer.discountType,
      discountValue: String(offer.discountValue),
      maxDiscount: offer.maxDiscount ? String(offer.maxDiscount) : '',
      minOrderAmount: String(offer.minOrderAmount),
      categoryId: offer.categoryId,
      validUntil: offer.validUntil,
      usageLimit: String(offer.usageLimit),
      isActive: offer.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = form.code.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode || !form.title.trim()) return;

    const payload: OfferCoupon = {
      id: editingId ?? `OFR-${Date.now().toString(36).toUpperCase()}`,
      code: cleanCode,
      title: form.title.trim(),
      description: form.description.trim(),
      discountType: form.discountType,
      discountValue: Math.max(1, Number(form.discountValue) || 10),
      ...(form.discountType === 'percentage' && form.maxDiscount
        ? { maxDiscount: Math.max(0, Number(form.maxDiscount) || 0) }
        : {}),
      minOrderAmount: Math.max(0, Number(form.minOrderAmount) || 0),
      categoryId: form.categoryId,
      validUntil: form.validUntil || '2027-12-31',
      usageLimit: Math.max(0, Number(form.usageLimit) || 0),
      usedCount: editingId
        ? offers.find((o) => o.id === editingId)?.usedCount ?? 0
        : 0,
      isActive: form.isActive,
      createdAt: editingId
        ? offers.find((o) => o.id === editingId)?.createdAt ??
          new Date().toISOString()
        : new Date().toISOString(),
    };

    if (editingId) {
      onSaveOffers(offers.map((o) => (o.id === editingId ? payload : o)));
    } else {
      onSaveOffers([payload, ...offers]);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Create promo codes and promotional discounts redeemable during
          customer booking.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-blue-700 cursor-pointer"
        >
          + Create Offer / Coupon
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Total Offers</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900">
            {offers.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Active Coupons</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-700">
            {offers.filter((o) => o.isActive).length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">
            Total Redemptions
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-blue-700">
            {offers.reduce((sum, o) => sum + o.usedCount, 0)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {offers.map((offer) => (
          <div
            key={offer.id}
            className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-lg border border-dashed border-blue-400 bg-blue-50 px-2.5 py-0.5 font-mono text-xs font-bold text-blue-800">
                    {offer.code}
                  </span>
                  <span className="text-xs font-bold text-emerald-700">
                    {offer.discountType === 'percentage'
                      ? `${offer.discountValue}% OFF`
                      : `₹${offer.discountValue} FLAT OFF`}
                  </span>
                </div>
                <h4 className="mt-2 font-display text-sm font-bold text-slate-900">
                  {offer.title}
                </h4>
                <p className="mt-0.5 text-xs text-slate-600">
                  {offer.description || 'Promotional discount offer.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onSaveOffers(
                    offers.map((o) =>
                      o.id === offer.id ? { ...o, isActive: !o.isActive } : o
                    )
                  )
                }
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                  offer.isActive
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-slate-100 text-slate-500'
                }`}
              >
                {offer.isActive ? 'Active' : 'Paused'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
              <span>
                Min: ₹{offer.minOrderAmount} · Valid till {offer.validUntil} ·{' '}
                Used {offer.usedCount}/{offer.usageLimit || '∞'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEdit(offer)}
                  className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Delete offer ${offer.code}?`)) {
                      onSaveOffers(offers.filter((o) => o.id !== offer.id));
                    }
                  }}
                  className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-3.5 max-h-[90dvh] overflow-y-auto"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">
              {editingId ? 'Edit Offer' : 'Create Promotional Offer'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Coupon Code *
                </label>
                <input
                  type="text"
                  required
                  value={form.code}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      code: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="e.g., SAVE20"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono uppercase focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Offer Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="e.g., Monsoon Home Care"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Offer terms shown in admin..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Discount Type
                </label>
                <select
                  value={form.discountType}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      discountType: e.target.value as OfferDiscountType,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="flat">Flat Amount (₹)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Discount Value *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={form.discountValue}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, discountValue: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              {form.discountType === 'percentage' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Max Discount Cap (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.maxDiscount}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, maxDiscount: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Min Order Amount (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.minOrderAmount}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, minOrderAmount: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category Scope
                </label>
                <select
                  value={form.categoryId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, categoryId: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  <option value="all">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Valid Until
                </label>
                <input
                  type="date"
                  value={form.validUntil}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, validUntil: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Usage Limit (0 = unlimited)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.usageLimit}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, usageLimit: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) =>
                  setForm((p) => ({ ...p, isActive: e.target.checked }))
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              Coupon Active Immediately
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                {editingId ? 'Save Offer' : 'Create Offer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
