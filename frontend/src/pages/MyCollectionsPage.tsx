import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import CollectionCard from '../components/CollectionCard';
import api, { apiError } from '../services/api';
import type { CollectionPage } from '../types';

const PAGE_SIZE = 12;

export default function MyCollectionsPage() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<CollectionPage | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get<CollectionPage>('/api/collections/mine', { params: { page, page_size: PAGE_SIZE } })
      .then((res) => {
        setData(res.data);
        setError('');
      })
      .catch((err) => setError(apiError(err, 'Could not load your collections.')))
      .finally(() => setLoading(false));
  }, [page]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div>
      <div className="flex items-center justify-between mb-5 gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Collections</h1>
          <p className="text-sm text-muted mt-1">
            {data ? `${data.total} record${data.total === 1 ? '' : 's'}` : 'Loading…'}
          </p>
        </div>
        <Link
          to="/collect"
          className="bg-primary hover:bg-primary-dark text-white font-medium rounded-xl px-4 py-2 text-sm"
        >
          New Collection
        </Link>
      </div>

      {error && <p className="text-sm text-danger mb-4">{error}</p>}

      {loading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : (data?.items.length ?? 0) === 0 ? (
        <div className="bg-white rounded-2xl border border-border shadow-sm p-10 text-center text-sm text-muted">
          No collections yet.{' '}
          <Link to="/collect" className="text-primary hover:underline">Record your first one</Link>.
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data?.items.map((item) => <CollectionCard key={item.id} item={item} />)}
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
