import React, { useEffect, useState } from 'react';
import api from '../lib/api';
import { Plan } from '../types';
import { useAuth } from '../hooks/useAuth';
import { CheckCircle, Zap, ExternalLink } from 'lucide-react';
import { cn, tierColor } from '../lib/utils';

export default function Billing() {
  const { business } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState<string | null>(null);

  useEffect(() => {
    api.get('/stripe/plans').then((r) => setPlans(r.data));
  }, []);

  const checkout = async (tier: string) => {
    setLoading(tier);
    try {
      const r = await api.post('/stripe/create-checkout', { tier });
      window.location.href = r.data.url;
    } catch {
      alert('Failed to start checkout. Please try again.');
      setLoading(null);
    }
  };

  const portal = async () => {
    setLoading('portal');
    try {
      const r = await api.post('/stripe/create-portal');
      window.location.href = r.data.url;
    } catch {
      alert('Could not open billing portal.');
      setLoading(null);
    }
  };

  const current = business?.subscriptionTier ?? 'free';
  const isActive = business?.subscriptionStatus === 'active';

  const planOrder = ['starter', 'growth', 'pro'];
  const sortedPlans = [...plans].sort((a, b) => planOrder.indexOf(a.id) - planOrder.indexOf(b.id));

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Billing & Plans</h1>
        <p className="text-sm text-gray-500 mt-0.5">Manage your subscription</p>
      </div>

      {/* Current plan */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">Current plan</p>
          <div className="flex items-center gap-2 mt-1">
            <span className={cn('badge text-sm px-3 py-1 capitalize', tierColor(current))}>{current}</span>
            {isActive && <span className="badge bg-green-100 text-green-700">Active</span>}
            {!isActive && current !== 'free' && <span className="badge bg-red-100 text-red-700">Inactive</span>}
          </div>
        </div>
        {current !== 'free' && (
          <button onClick={portal} disabled={loading === 'portal'}
            className="flex items-center gap-2 border border-gray-300 text-gray-700 text-sm font-medium px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors">
            <ExternalLink size={14} />
            {loading === 'portal' ? 'Opening…' : 'Manage subscription'}
          </button>
        )}
      </div>

      {/* Plan cards */}
      <div className="grid md:grid-cols-3 gap-5">
        {sortedPlans.map((plan) => {
          const isCurrent = plan.id === current;
          const isPopular = plan.id === 'growth';
          return (
            <div key={plan.id} className={cn('relative bg-white rounded-2xl border-2 p-6 flex flex-col', isCurrent ? 'border-sky-500 ring-2 ring-sky-500' : isPopular ? 'border-violet-400' : 'border-gray-200')}>
              {isCurrent && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-sky-500 text-white text-xs font-bold px-3 py-1 rounded-full">Current plan</div>
              )}
              {isPopular && !isCurrent && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-violet-500 text-white text-xs font-bold px-3 py-1 rounded-full">Most Popular</div>
              )}

              <div className="mb-4">
                <div className="flex items-center gap-2 mb-1">
                  <Zap size={16} className="text-sky-500" />
                  <span className="font-bold text-gray-900">{plan.name}</span>
                </div>
                <div className="flex items-end gap-1">
                  <span className="text-4xl font-extrabold text-gray-900">${plan.price}</span>
                  <span className="text-gray-400 mb-1 text-sm">/month</span>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {plan.limits.customers === -1 ? 'Unlimited customers' : `Up to ${plan.limits.customers.toLocaleString()} customers`}
                </p>
              </div>

              <ul className="space-y-2 mb-6 flex-1">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-gray-600">
                    <CheckCircle size={14} className="text-green-500 mt-0.5 flex-shrink-0" />{f}
                  </li>
                ))}
              </ul>

              <button
                onClick={() => !isCurrent && checkout(plan.id)}
                disabled={isCurrent || !!loading}
                className={cn('w-full py-2.5 rounded-xl text-sm font-semibold transition-colors',
                  isCurrent
                    ? 'bg-gray-100 text-gray-500 cursor-default'
                    : isPopular
                    ? 'bg-violet-500 text-white hover:bg-violet-600'
                    : 'bg-gray-900 text-white hover:bg-gray-700'
                )}>
                {loading === plan.id ? 'Redirecting…' : isCurrent ? 'Current plan' : `Upgrade to ${plan.name}`}
              </button>
            </div>
          );
        })}
      </div>

      <p className="text-center text-xs text-gray-400">Secure payments via Stripe. Cancel anytime. No hidden fees.</p>
    </div>
  );
}
