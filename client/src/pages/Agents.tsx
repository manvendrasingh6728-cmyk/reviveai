import React, { useEffect, useState } from 'react';
import api from '../lib/api';
import { AgentSettings, AgentLog, GoogleReview } from '../types';
import { agentTypeColor, formatRelative, cn } from '../lib/utils';
import { Star, RotateCcw, Calendar, Shield, Play, ChevronDown, ChevronUp } from 'lucide-react';

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!checked)}
      className={cn('relative w-11 h-6 rounded-full transition-colors', checked ? 'bg-sky-500' : 'bg-gray-300')}>
      <span className={cn('absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform', checked ? 'translate-x-5.5 left-0.5' : 'left-0.5')} style={{ transform: checked ? 'translateX(20px)' : 'translateX(2px)' }} />
    </button>
  );
}

function TextArea({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1.5">{label}</label>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={3} placeholder={placeholder}
        className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none font-mono" />
      <p className="text-xs text-gray-400 mt-1">Variables: <code>{'{name}'}</code> <code>{'{business}'}</code> <code>{'{link}'}</code></p>
    </div>
  );
}

const AGENTS = [
  { key: 'review', label: 'Review Agent', icon: Star, color: 'bg-yellow-100 text-yellow-600', desc: 'Sends a review request SMS 2h after a visit, with a follow-up after 24h.' },
  { key: 'winback', label: 'Winback Agent', icon: RotateCcw, color: 'bg-blue-100 text-blue-600', desc: 'Daily scan — texts customers at 30, 60, and 90 days since last visit.' },
  { key: 'rebook', label: 'Rebook Agent', icon: Calendar, color: 'bg-green-100 text-green-600', desc: 'Sends a rebooking prompt immediately after every visit is logged.' },
  { key: 'reputation', label: 'Reputation Monitor', icon: Shield, color: 'bg-purple-100 text-purple-600', desc: 'Monitors Google reviews and emails you when a review under 4★ appears.' },
];

export default function Agents() {
  const [settings, setSettings] = useState<AgentSettings | null>(null);
  const [logs, setLogs] = useState<AgentLog[]>([]);
  const [reviews, setReviews] = useState<GoogleReview[]>([]);
  const [saving, setSaving] = useState(false);
  const [triggering, setTriggering] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string>('review');
  const [tab, setTab] = useState<'settings' | 'logs' | 'reviews'>('settings');

  useEffect(() => {
    Promise.all([
      api.get('/agents/settings'),
      api.get('/agents/logs'),
      api.get('/agents/reviews'),
    ]).then(([s, l, r]) => {
      setSettings(s.data);
      setLogs(l.data.logs);
      setReviews(r.data.reviews);
    });
  }, []);

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      await api.patch('/agents/settings', settings);
      alert('Settings saved!');
    } finally {
      setSaving(false);
    }
  };

  const trigger = async (agentKey: string) => {
    setTriggering(agentKey);
    try {
      await api.post(`/agents/trigger/${agentKey}`);
      const l = await api.get('/agents/logs');
      setLogs(l.data.logs);
      alert(`${agentKey} agent triggered successfully`);
    } catch {
      alert('Agent trigger failed — check your plan and settings');
    } finally {
      setTriggering(null);
    }
  };

  const upd = (key: keyof AgentSettings, val: any) =>
    setSettings((s) => s ? { ...s, [key]: val } : s);

  if (!settings) return <div className="text-center text-gray-400 py-20">Loading agent settings…</div>;

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">AI Agents</h1>
        <p className="text-sm text-gray-500 mt-0.5">Configure and monitor your 4 automation agents</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 gap-6">
        {(['settings', 'logs', 'reviews'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={cn('pb-3 text-sm font-medium capitalize border-b-2 -mb-px transition-colors',
              tab === t ? 'border-sky-500 text-sky-600' : 'border-transparent text-gray-500 hover:text-gray-700')}>
            {t === 'reviews' ? 'Google Reviews' : t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'settings' && (
        <div className="space-y-4">
          {AGENTS.map(({ key, label, icon: Icon, color, desc }) => (
            <div key={key} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <button onClick={() => setExpanded(expanded === key ? '' : key)}
                className="w-full flex items-center gap-4 px-5 py-4 hover:bg-gray-50 transition-colors text-left">
                <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0', color)}>
                  <Icon size={18} />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-900">{label}</span>
                    <span className={cn('badge', (settings as any)[`${key}AgentEnabled`] ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500')}>
                      {(settings as any)[`${key}AgentEnabled`] ? 'Active' : 'Disabled'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{desc}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={(e) => { e.stopPropagation(); trigger(key); }}
                    disabled={triggering === key}
                    className="flex items-center gap-1.5 text-xs font-medium bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1.5 rounded-lg transition-colors">
                    <Play size={11} />{triggering === key ? 'Running…' : 'Test run'}
                  </button>
                  {expanded === key ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
                </div>
              </button>

              {expanded === key && (
                <div className="px-5 pb-5 border-t border-gray-100 space-y-4 pt-4">
                  <div className="flex items-center gap-3">
                    <Toggle checked={(settings as any)[`${key}AgentEnabled`]} onChange={(v) => upd(`${key}AgentEnabled` as any, v)} />
                    <span className="text-sm text-gray-700">Enable {label}</span>
                  </div>

                  {key === 'review' && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1.5">Google Review Link</label>
                        <input value={settings.reviewGoogleLink ?? ''} onChange={(e) => upd('reviewGoogleLink', e.target.value)}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                          placeholder="https://g.page/r/YOUR_REVIEW_LINK/review" />
                      </div>
                      <TextArea label="Review request message" value={settings.reviewMessage} onChange={(v) => upd('reviewMessage', v)} />
                      <TextArea label="Follow-up message (24h later)" value={settings.reviewFollowUpMsg} onChange={(v) => upd('reviewFollowUpMsg', v)} />
                    </>
                  )}

                  {key === 'winback' && (
                    <>
                      <TextArea label="30-day message" value={settings.winback30Message} onChange={(v) => upd('winback30Message', v)} />
                      <TextArea label="60-day message" value={settings.winback60Message} onChange={(v) => upd('winback60Message', v)} />
                      <TextArea label="90-day message" value={settings.winback90Message} onChange={(v) => upd('winback90Message', v)} />
                    </>
                  )}

                  {key === 'rebook' && (
                    <TextArea label="Rebook message" value={settings.rebookMessage} onChange={(v) => upd('rebookMessage', v)} />
                  )}

                  {key === 'reputation' && (
                    <div>
                      <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1.5">Alert email (overrides account email)</label>
                      <input value={settings.alertEmail ?? ''} onChange={(e) => upd('alertEmail', e.target.value)}
                        type="email" className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                        placeholder="owner@yourbusiness.com" />
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          <div className="flex justify-end">
            <button onClick={save} disabled={saving}
              className="bg-sky-500 text-white font-semibold px-6 py-2.5 rounded-lg text-sm hover:bg-sky-600 transition-colors disabled:opacity-60">
              {saving ? 'Saving…' : 'Save all settings'}
            </button>
          </div>
        </div>
      )}

      {tab === 'logs' && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          {!logs.length ? (
            <p className="text-center text-gray-400 py-12 text-sm">No agent activity yet.</p>
          ) : (
            <div className="divide-y divide-gray-100">
              {logs.map((log) => (
                <div key={log.id} className="flex items-center gap-3 px-5 py-3">
                  <span className={cn('badge capitalize', agentTypeColor(log.agentType))}>{log.agentType}</span>
                  <span className="text-sm text-gray-700 flex-1">{log.action}</span>
                  <span className={cn('text-xs font-medium', log.status === 'success' ? 'text-green-600' : 'text-red-500')}>{log.status}</span>
                  <span className="text-xs text-gray-400 whitespace-nowrap">{formatRelative(log.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'reviews' && (
        <div className="space-y-3">
          {!reviews.length ? (
            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
              <p className="text-gray-400 text-sm">No reviews yet. Connect your Google Business profile in Settings.</p>
            </div>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <span className="font-semibold text-gray-900">{r.authorName}</span>
                    <div className="flex items-center gap-0.5 mt-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} size={13} className={i < r.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'} />
                      ))}
                    </div>
                  </div>
                  {r.rating < 4 && <span className="badge bg-red-100 text-red-700">⚠ Low rating</span>}
                </div>
                {r.text && <p className="text-sm text-gray-700 mb-3">"{r.text}"</p>}
                {r.aiResponse && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <p className="text-xs font-semibold text-blue-700 mb-1">AI-suggested response</p>
                    <p className="text-sm text-blue-900">{r.aiResponse}</p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
