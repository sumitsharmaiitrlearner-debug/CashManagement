import { useEffect, useState } from 'react';
import { api } from '../services/api';

type Health = { status: string; service: string; database?: string };

export default function HomePage() {
  const [apiHealth, setApiHealth] = useState<Health | null>(null);
  const [dbHealth, setDbHealth] = useState<Health | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<Health>('/health')
      .then((res) => setApiHealth(res.data))
      .catch(() => setError('Could not reach the API.'));
    api
      .get<Health>('/health/db')
      .then((res) => setDbHealth(res.data))
      .catch(() => setDbHealth(null));
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <div className="bg-white rounded-2xl border border-border shadow-sm p-8 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Cash Management</h1>
            <p className="text-sm text-muted mt-1">
              Project scaffold is running. Start building here.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3">
              <span className="text-sm font-medium text-gray-700">API</span>
              {error ? (
                <span className="text-sm text-danger font-medium">{error}</span>
              ) : apiHealth ? (
                <span className="text-sm text-success font-medium">● {apiHealth.status}</span>
              ) : (
                <span className="text-sm text-muted">checking…</span>
              )}
            </div>
            <div className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3">
              <span className="text-sm font-medium text-gray-700">Database</span>
              {dbHealth ? (
                <span className="text-sm text-success font-medium">
                  ● {dbHealth.database}
                </span>
              ) : (
                <span className="text-sm text-muted">not reachable</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
