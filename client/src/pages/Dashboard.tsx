import React, { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import api from '../lib/api';
import { AnalyticsData } from '../types';
import { agentTypeColor, formatRelative, cn } from '../lib/utils';
import { Users, MessageSquare, Star, RotateCcw, Calendar, Shield, TrendingUp, AlertCircle, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';

function StatCard({ icon: Icon, label, value, sub, color }: { icon: any; label: string; value: string | number; sub?: string; color: string }) {
  return (
    <div className="stat-card flex items-start gap-4">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
        <Icon size={20} />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        <p className="text-sm font-medium text-gray-600">{label}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { business } = useAuth();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics').then((r) => setData(r.data)).finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 bg-gray-200 rounded w-64" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">{Array(4).fill(0).map((_, i) => <div key={i} className="h-28 bg-gray-200 rounded-xl" />)}</div>
    </div>
  );

  const isFree = business?.subscriptionTier === 'free';

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Good morning, {business?.name?.split(' ')[0]} 👋</h1>
          <p className="text-gray-500 text-sm mt-0.5">Here's what your AI agents have been doing.</p>
        </div>
        {isFree && (
          <Link to="/billing" className="flex items-center gap-1.5 bg-gradient-to-r from-sky-500 to-violet-600 text-white text-sm font-semibold px-4 py-2 rounded-lg hover:opacity-90">
            Upgrade plan <ArrowUpRight size={14} />
          </Link>
        )}
      </div>

      {/* Upgrade banner */}
      {isFree && (
        <div className="bg-gradient-to-r from-sky-50 to-violet-50 border border-sky-200 rounded-xl px-5 py-4 flex items-start gap-3">
          <AlertCircle size={18} className="text-sky-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-sky-900">You're on the free plan</p>
            <p className="text-xs text-sky-700 mt-0.5">Upgrade to Starter or Growth to activate your AI agents and start sending SMS messages.</p>
          </div>
        </div>
      )}

      {/* Overview stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Total customers" value={data?.overview.totalCustomers ?? 0} sub={`+${data?.overview.newCustomers30d ?? 0} this month`} color="bg-blue-100 text-blue-600" />
        <StatCard icon={MessageSquare} label="SMS sent" value={data?.overview.totalSMS ?? 0} sub={`${data?.overview.sms7d ?? 0} this week`} color="bg-sky-100 text-sky-600" />
        <StatCard icon={Star} label="Avg. Google rating" value={data?.reputation.avgRating ?? '—'} sub={`${data?.reputation.totalReviews ?? 0} total reviews`} color="bg-yellow-100 text-yellow-600" />
        <StatCard icon={TrendingUp} label="Customers won back" value={data?.agents.winbackSent ?? 0} sub="winback SMS sent" color="bg-green-100 text-green-600" />
      </div>

      {/* Agent breakdown */}
      <div className="grid md:grid-cols-3 gap-4">
        {[
          { icon: Star, label: 'Review Agent', value: data?.agents.reviewRequests ?? 0, sub: 'review requests sent', color: 'bg-yellow-100 text-yellow-600' },
          { icon: Calendar, label: 'Rebook Agent', value: data?.agents.rebookSent ?? 0, sub: 'rebook messages sent', color: 'bg-green-100 text-green-600' },
          { icon: Shield, label: 'Reputation Monitor', value: data?.reputation.lowStarReviews ?? 0, sub: 'low-star alerts', color: 'bg-purple-100 text-purple-600' },
        ].map((s) => <StatCard key={s.label} {...s} />)}
      </div>

      {/* Recent agent activity */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">Recent agent activity</h2>
          <Link to="/agents" className="text-sm text-sky-600 hover:text-sky-700 font-medium">View all →</Link>
        </div>
        {!data?.recentLogs?.length ? (
          <p className="text-sm text-gray-400 text-center py-10">No agent activity yet. Upgrade your plan to activate agents.</p>
        ) : (
          <div className="divide-y divide-gray-100">
            {data.recentLogs.slice(0, 8).map((log) => (
              <div key={log.id} className="flex items-center gap-3 px-5 py-3">
                <span className={cn('badge capitalize', agentTypeColor(log.agentType))}>{log.agentType}</span>
                <span className="text-sm text-gray-700 flex-1">{log.action}</span>
                <span className={cn('text-xs font-medium', log.status === 'success' ? 'text-green-600' : 'text-red-500')}>{log.status}</span>
                <span className="text-xs text-gray-400">{formatRelative(log.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
