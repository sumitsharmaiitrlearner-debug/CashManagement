import { useCallback, useEffect, useState } from 'react';
import CollectionCard from '../components/CollectionCard';
import { useAuth } from '../context/AuthContext';
import api, { apiError } from '../services/api';
import type { Collection, CollectionPage, CollectionStatus } from '../types';

const TABS: { key: CollectionStatus | 'ALL'; label: string }[] = [
  { key: 'PENDING', label: 'Pending' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'ALL', label: 'All' },
];

const PAGE_SIZE = 12;

export default function ApprovalsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<CollectionStatus | 'ALL'>('PENDING');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<CollectionPage | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectRemark, setRejectRemark] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    const params: Record<string, unknown> = { page, page_size: PAGE_SIZE };
    if (tab !== 'ALL') params.status = tab;
    api
      .get<CollectionPage>('/api/collections', { params })
      .then((res) => {
        setData(res.data);
        setError('');
      })
      .catch((err) => setError(apiError(err, 'Could not load collections.')))
      .finally(() => setLoading(false));
  }, [page, tab]);

  useEffect(() => {
    load();
  }, [load]);

  const switchTab = (key: CollectionStatus | 'ALL') => {
    setTab(key);
    setPage(1);
    setRejectingId(null);
  };

  const approve = async (item: Collection) => {
    setBusyId(item.id);
    setError('');
    try {
      await api.post(`/api/collections/${item.id}/approve`);
      load();
    } catch (err) {
      setError(apiError(err, 'Could not approve this collection.'));
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (item: Collection) => {
    if (rejectRemark.trim().length < 3) {
      setError('Enter a reason for rejecting (at least 3 characters).');
      return;
    }
    setBusyId(item.id);
    setError('');
    try {
      await api.post(`/api/collections/${item.id}/reject`, { remark: rejectRemark.trim() });
      setRejectingId(null);
      setRejectRemark('');
      load();
    } catch (err) {
      setError(apiError(err, 'Could not reject this collection.'));
    } finally {
      setBusyId(null);
    }
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-gray-900">Approvals</h1>
        <p className="text-sm text-muted mt-1">
          Cash Collector collections: Manager or Admin approves · Manager collections: Admin only · Admin
          collections are auto-approved.
        </p>
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => switchTab(t.key)}
            className={`px-3.5 py-1.5 rounded-full text-sm font-medium border transition-colors ${
              tab === t.key
                ? 'bg-primary text-white border-primary'
                : 'bg-white text-gray-600 border-border hover:bg-gray-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-danger mb-4">{error}</p>}

      {loading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : (data?.items.length ?? 0) === 0 ? (
        <div className="bg-white rounded-2xl border border-border shadow-sm p-10 text-center text-sm text-muted">
          Nothing {tab === 'ALL' ? 'here' : tab.toLowerCase()} right now.
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data?.items.map((item) => (
              <CollectionCard
                key={item.id}
                item={item}
                showStaff
                actions={
                  item.status === 'PENDING' ? (
                    item.staff.role === 'MANAGER' && user?.role !== 'ADMIN' ? (
                      <p className="text-xs text-muted">
                        Created by a manager — only an Admin can approve or reject this collection.
                      </p>
                    ) : rejectingId === item.id ? (
                      <div className="w-full space-y-2">
                        <textarea
                          value={rejectRemark}
                          onChange={(e) => setRejectRemark(e.target.value)}
                          rows={2}
                          maxLength={500}
                          placeholder="Reason for rejecting…"
                          className="w-full border border-border rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => reject(item)}
                            disabled={busyId === item.id}
                            className="flex-1 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-xl py-2 disabled:opacity-50"
                          >
                            {busyId === item.id ? 'Rejecting…' : 'Confirm reject'}
                          </button>
                          <button
                            onClick={() => {
                              setRejectingId(null);
                              setRejectRemark('');
                              setError('');
                            }}
                            className="border border-border text-sm font-medium rounded-xl px-3 py-2"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={() => approve(item)}
                          disabled={busyId === item.id}
                          className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-xl py-2 disabled:opacity-50"
                        >
                          {busyId === item.id ? 'Working…' : 'Approve'}
                        </button>
                        <button
                          onClick={() => {
                            setRejectingId(item.id);
                            setRejectRemark('');
                            setError('');
                          }}
                          className="border border-red-200 text-red-600 text-sm font-medium rounded-xl px-4 py-2 hover:bg-red-50"
                        >
                          Reject
                        </button>
                      </>
                    )
                  ) : null
                }
              />
            ))}
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 mt-5">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="border border-border rounded-lg px-3 py-1.5 text-sm disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm text-muted">Page {page} of {totalPages}</span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="border border-border rounded-lg px-3 py-1.5 text-sm disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
