import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, CheckCircle2, Clock, IndianRupee, Wallet } from 'lucide-react';
import CollectionCard from '../components/CollectionCard';
import api, { apiError } from '../services/api';
import type { CollectionPage, Stats } from '../types';

const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

function StatCard({
  icon,
  label,
  amount,
  count,
  tint,
}: {
  icon: React.ReactNode;
  label: string;
  amount: number;
  count: number;
  tint: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-border shadow-sm p-4">
      <div className="flex items-center gap-2 text-sm text-muted">
        <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${tint}`}>{icon}</span>
        {label}
      </div>
      <p className="text-2xl font-bold text-gray-900 mt-2">{money(amount)}</p>
      <p className="text-xs text-muted">{count} collection{count === 1 ? '' : 's'}</p>
    </div>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<CollectionPage | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<Stats>('/api/stats').then((res) => setStats(res.data)).catch((err) => setError(apiError(err, 'Could not load stats.')));
    api
      .get<CollectionPage>('/api/collections', { params: { page: 1, page_size: 6 } })
      .then((res) => setRecent(res.data))
      .catch(() => {});
  }, []);

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!stats) return <p className="text-sm text-muted">Loading dashboard…</p>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-muted mt-1">Total cash collections across all staff.</p>
        </div>
        <Link to="/transactions" className="border border-border bg-white rounded-xl px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
          View all transactions
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" />} label="Approved total" amount={stats.approved.amount} count={stats.approved.count} tint="bg-emerald-50" />
        <StatCard icon={<Clock className="w-4 h-4 text-amber-600" />} label="Pending approval" amount={stats.pending.amount} count={stats.pending.count} tint="bg-amber-50" />
        <StatCard icon={<Wallet className="w-4 h-4 text-gray-600" />} label="Collected (approved + pending)" amount={stats.all_time.amount} count={stats.all_time.count} tint="bg-gray-100" />
        <StatCard icon={<IndianRupee className="w-4 h-4 text-primary" />} label="Approved today" amount={stats.today_approved.amount} count={stats.today_approved.count} tint="bg-primary/10" />
        <StatCard icon={<ArrowDownLeft className="w-4 h-4 text-accent" />} label="Approved this month" amount={stats.month_approved.amount} count={stats.month_approved.count} tint="bg-cyan-50" />
        <StatCard icon={<CheckCircle2 className="w-4 h-4 text-red-600" />} label="Rejected" amount={stats.rejected.amount} count={stats.rejected.count} tint="bg-red-50" />
      </div>

      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-gray-900">Recent activity</h2>
          <Link to="/transactions" className="text-sm text-primary hover:underline">See all</Link>
        </div>
        {(recent?.items.length ?? 0) === 0 ? (
          <div className="bg-white rounded-2xl border border-border shadow-sm p-8 text-center text-sm text-muted">
            No collections yet.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recent?.items.map((item) => <CollectionCard key={item.id} item={item} showStaff />)}
          </div>
        )}
      </div>
    </div>
  );
}
