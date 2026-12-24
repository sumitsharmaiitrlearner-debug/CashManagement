import { useEffect, useState } from 'react';
import CollectionCard from '../components/CollectionCard';
import api, { apiError } from '../services/api';
import type { Category, CollectionPage, CollectionStatus, User } from '../types';

const PAGE_SIZE = 12;

const STATUS_OPTIONS: { value: '' | CollectionStatus; label: string }[] = [
  { value: '', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
];

export default function TransactionsPage() {
  const [status, setStatus] = useState<'' | CollectionStatus>('');
  const [staffId, setStaffId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [staff, setStaff] = useState<User[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [data, setData] = useState<CollectionPage | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<User[]>('/api/staff').then((res) => setStaff(res.data)).catch(() => {});
    api.get<Category[]>('/api/categories').then((res) => setCategories(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params: Record<string, unknown> = { page, page_size: PAGE_SIZE };
    if (status) params.status = status;
    if (staffId) params.staff_id = staffId;
    if (categoryId) params.category_id = categoryId;
    if (fromDate) params.from_date = fromDate;
    if (toDate) params.to_date = toDate;
    api
      .get<CollectionPage>('/api/collections', { params })
      .then((res) => {
        setData(res.data);
        setError('');
      })
      .catch((err) => setError(apiError(err, 'Could not load transactions.')))
      .finally(() => setLoading(false));
  }, [status, staffId, categoryId, fromDate, toDate, page]);

  function change<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      setPage(1);
    };
  }

  const clearFilters = () => {
    setStatus('');
    setStaffId('');
    setCategoryId('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const hasFilters = Boolean(status || staffId || categoryId || fromDate || toDate);

  return (
    <div>
      <div className="flex items-center justify-between gap-3 flex-wrap mb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Transactions</h1>
          <p className="text-sm text-muted mt-1">
            {data ? `${data.total} matching record${data.total === 1 ? '' : 's'}` : 'Loading…'}
          </p>
        </div>
        {hasFilters && (
          <button onClick={clearFilters} className="text-sm text-primary hover:underline">
            Clear filters
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-border shadow-sm p-4 mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="block">
          <span className="text-xs font-medium text-gray-500">Status</span>
          <select
            value={status}
            onChange={(e) => change(setStatus)(e.target.value as '' | CollectionStatus)}
            className="mt-1 w-full border border-border rounded-xl px-3 py-2 text-sm bg-white"
          >
            {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-xs font-medium text-gray-500">Collected by</span>
          <select value={staffId} onChange={(e) => change(setStaffId)(e.target.value)} className="mt-1 w-full border border-border rounded-xl px-3 py-2 text-sm bg-white">
            <option value="">All people</option>
            {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-xs font-medium text-gray-500">Category</span>
          <select value={categoryId} onChange={(e) => change(setCategoryId)(e.target.value)} className="mt-1 w-full border border-border rounded-xl px-3 py-2 text-sm bg-white">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-xs font-medium text-gray-500">From</span>
          <input type="date" value={fromDate} max={toDate || undefined} onChange={(e) => change(setFromDate)(e.target.value)} className="mt-1 w-full border border-border rounded-xl px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-gray-500">To</span>
          <input type="date" value={toDate} min={fromDate || undefined} onChange={(e) => change(setToDate)(e.target.value)} className="mt-1 w-full border border-border rounded-xl px-3 py-2 text-sm" />
        </label>
      </div>

      {error && <p className="text-sm text-danger mb-4">{error}</p>}

      {loading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : (data?.items.length ?? 0) === 0 ? (
        <div className="bg-white rounded-2xl border border-border shadow-sm p-10 text-center text-sm text-muted">
          No transactions match these filters.
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data?.items.map((item) => <CollectionCard key={item.id} item={item} showStaff />)}
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 mt-5">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="border border-border rounded-lg px-3 py-1.5 text-sm disabled:opacity-40">
                Previous
              </button>
              <span className="text-sm text-muted">Page {page} of {totalPages}</span>
              <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="border border-border rounded-lg px-3 py-1.5 text-sm disabled:opacity-40">
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
