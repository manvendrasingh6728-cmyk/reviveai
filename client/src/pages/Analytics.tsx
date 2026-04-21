import React, { useEffect, useState } from 'react';
import api from '../lib/api';
import { AnalyticsData } from '../types';
import { smsTypeLabel } from '../lib/utils';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';
import { MessageSquare, Star, RotateCcw, Calendar, TrendingUp, Users } from 'lucide-react';

const COLORS = ['#0ea5e9', '#8b5cf6', '#22c55e', '#f59e0b', '#ef4444', '#ec4899'];

function MetricCard({ label, value, icon: Icon, color, sub }: any) {
  return (
    <div className="stat-card">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-medium text-gray-500">{label}</p>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${color}`}>
          <Icon size={16} />
        </div>
      </div>
      <p className="text-3xl font-bold text-gray-900">{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  );
}

export default function Analytics() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics').then((r) => setData(r.data)).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-center text-gray-400 py-20">Loading analytics…</div>;
  if (!data) return null;

  const timelineData = data.smsTimeline.map((d) => ({
    date: new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    SMS: Number(d.count),
  }));

  const pieData = data.smsByType.map((s) => ({
    name: smsTypeLabel(s.type),
    value: s.count,
  }));

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
        <p className="text-sm text-gray-500 mt-0.5">Performance overview for all 4 AI agents</p>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <MetricCard label="Total customers" value={data.overview.totalCustomers} icon={Users} color="bg-blue-100 text-blue-600" sub={`+${data.overview.newCustomers30d} added this month`} />
        <MetricCard label="Total SMS sent" value={data.overview.totalSMS} icon={MessageSquare} color="bg-sky-100 text-sky-600" sub={`${data.overview.sms7d} in last 7 days`} />
        <MetricCard label="Review requests" value={data.agents.reviewRequests} icon={Star} color="bg-yellow-100 text-yellow-600" sub="via Review Agent" />
        <MetricCard label="Winback messages" value={data.agents.winbackSent} icon={RotateCcw} color="bg-blue-100 text-blue-600" sub="via Winback Agent" />
        <MetricCard label="Rebook messages" value={data.agents.rebookSent} icon={Calendar} color="bg-green-100 text-green-600" sub="via Rebook Agent" />
        <MetricCard label="Avg. Google rating" value={data.reputation.avgRating || '—'} icon={TrendingUp} color="bg-amber-100 text-amber-600" sub={`${data.reputation.lowStarReviews} alerts sent`} />
      </div>

      {/* SMS timeline */}
      {timelineData.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h2 className="font-semibold text-gray-900 mb-5">SMS volume — last 30 days</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={timelineData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9ca3af' }} />
              <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }} />
              <Bar dataKey="SMS" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* SMS breakdown */}
      {pieData.length > 0 && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <h2 className="font-semibold text-gray-900 mb-5">SMS by agent type</h2>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                  {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <h2 className="font-semibold text-gray-900 mb-4">Agent breakdown</h2>
            <div className="space-y-3">
              {pieData.map((item, i) => (
                <div key={item.name} className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                  <span className="text-sm text-gray-700 flex-1">{item.name}</span>
                  <span className="text-sm font-semibold text-gray-900">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {pieData.length === 0 && timelineData.length === 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-16 text-center">
          <p className="text-gray-400 font-medium">No data yet</p>
          <p className="text-gray-400 text-sm mt-1">Analytics will populate as your AI agents start sending messages.</p>
        </div>
      )}
    </div>
  );
}
