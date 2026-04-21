import React, { useEffect, useState } from 'react';
import api from '../lib/api';
import { ReceptionistSettings } from '../types';
import { cn } from '../lib/utils';
import {
  Phone, Bot, MessageSquare, Shield, Plus, Trash2,
  ExternalLink, AlertCircle, ChevronDown, ChevronUp, CheckCircle,
} from 'lucide-react';

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!checked)}
      className={cn('relative w-11 h-6 rounded-full transition-colors flex-shrink-0', checked ? 'bg-sky-500' : 'bg-gray-300')}>
      <span className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform"
        style={{ transform: checked ? 'translateX(22px)' : 'translateX(2px)' }} />
    </button>
  );
}

interface FAQ { q: string; a: string }

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function Receptionist() {
  const [settings, setSettings] = useState<ReceptionistSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [hours, setHours] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<string>('missed');

  useEffect(() => {
    api.get('/inbox/receptionist/settings').then((r) => {
      const s: ReceptionistSettings = r.data;
      setSettings(s);
      try { setFaqs(JSON.parse(s.faqs || '[]')); } catch { setFaqs([]); }
      try { setHours(JSON.parse(s.businessHours || '{}')); } catch { setHours({}); }
    });
  }, []);

  const upd = (key: keyof ReceptionistSettings, val: any) =>
    setSettings((s) => s ? { ...s, [key]: val } : s);

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      await api.patch('/inbox/receptionist/settings', {
        ...settings,
        faqs: JSON.stringify(faqs),
        businessHours: JSON.stringify(hours),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const addFaq = () => setFaqs((f) => [...f, { q: '', a: '' }]);
  const updateFaq = (i: number, field: 'q' | 'a', val: string) =>
    setFaqs((f) => f.map((item, idx) => idx === i ? { ...item, [field]: val } : item));
  const removeFaq = (i: number) => setFaqs((f) => f.filter((_, idx) => idx !== i));

  if (!settings) return <div className="text-center text-gray-400 py-20">Loading settings…</div>;

  const serverUrl = import.meta.env.VITE_SERVER_URL || 'https://yourserver.com';

  const SECTIONS = [
    { key: 'missed', label: 'Missed Call Text Back', icon: MessageSquare, color: 'bg-blue-100 text-blue-600' },
    { key: 'receptionist', label: 'AI Receptionist (Voice)', icon: Bot, color: 'bg-violet-100 text-violet-600' },
    { key: 'setup', label: 'Twilio Setup Guide', icon: Phone, color: 'bg-sky-100 text-sky-600' },
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">AI Receptionist</h1>
        <p className="text-sm text-gray-500 mt-0.5">Configure missed call auto-texts and the AI voice receptionist</p>
      </div>

      {/* Twilio number */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">
          Your Twilio phone number
          <span className="text-xs text-gray-400 font-normal ml-2">(customers call or text this number)</span>
        </label>
        <input type="tel" value={settings.twilioNumber ?? ''} onChange={(e) => upd('twilioNumber', e.target.value)}
          placeholder="+15551234567"
          className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
        <p className="text-xs text-gray-400 mt-1.5">
          Get a number in your{' '}
          <a href="https://console.twilio.com/us1/develop/phone-numbers/manage/incoming" target="_blank" rel="noreferrer"
            className="text-sky-600 hover:underline inline-flex items-center gap-0.5">
            Twilio Console <ExternalLink size={10} />
          </a>
        </p>
      </div>

      {/* Collapsible sections */}
      {SECTIONS.map(({ key, label, icon: Icon, color }) => (
        <div key={key} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <button onClick={() => setExpanded(expanded === key ? '' : key)}
            className="w-full flex items-center gap-4 px-5 py-4 hover:bg-gray-50 transition-colors text-left">
            <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0', color)}>
              <Icon size={18} />
            </div>
            <span className="font-semibold text-gray-900 flex-1">{label}</span>
            {expanded === key ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
          </button>

          {expanded === key && (
            <div className="px-5 pb-6 border-t border-gray-100 pt-5 space-y-5">

              {/* ─── Missed Call Text Back ───────────────────────────────── */}
              {key === 'missed' && (
                <>
                  <div className="flex items-center gap-3">
                    <Toggle checked={settings.missedCallEnabled} onChange={(v) => upd('missedCallEnabled', v)} />
                    <div>
                      <p className="text-sm font-medium text-gray-700">Enable Missed Call Text Back</p>
                      <p className="text-xs text-gray-400">Auto-texts the caller within 5 seconds of a missed call</p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Auto-text message</label>
                    <textarea value={settings.missedCallMessage}
                      onChange={(e) => upd('missedCallMessage', e.target.value)} rows={3}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none" />
                    <p className="text-xs text-gray-400 mt-1">Variables: <code className="bg-gray-100 px-1 rounded">{'{business}'}</code> <code className="bg-gray-100 px-1 rounded">{'{name}'}</code></p>
                  </div>

                  <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 flex gap-2.5">
                    <AlertCircle size={15} className="text-blue-600 mt-0.5 flex-shrink-0" />
                    <div className="text-xs text-blue-700 space-y-1">
                      <p className="font-semibold">How it works</p>
                      <p>When a caller hangs up without being answered, Twilio notifies ReviveAI. We text the caller within 5 seconds. When they reply, the message appears in your <strong>Inbox</strong> tab for you to respond.</p>
                    </div>
                  </div>
                </>
              )}

              {/* ─── AI Receptionist ─────────────────────────────────────── */}
              {key === 'receptionist' && (
                <>
                  <div className="flex items-center gap-3">
                    <Toggle checked={settings.enabled} onChange={(v) => upd('enabled', v)} />
                    <div>
                      <p className="text-sm font-medium text-gray-700">Enable AI Receptionist</p>
                      <p className="text-xs text-gray-400">Claude answers calls, handles FAQs, and books appointments</p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Opening greeting</label>
                    <textarea value={settings.greeting}
                      onChange={(e) => upd('greeting', e.target.value)} rows={2}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none" />
                    <p className="text-xs text-gray-400 mt-1">Variable: <code className="bg-gray-100 px-1 rounded">{'{business}'}</code></p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">After-hours message</label>
                    <textarea value={settings.afterHoursMsg}
                      onChange={(e) => upd('afterHoursMsg', e.target.value)} rows={2}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none" />
                  </div>

                  {/* Business hours */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Business hours</label>
                    <div className="space-y-2">
                      {DAYS.map((day) => (
                        <div key={day} className="flex items-center gap-3">
                          <span className="text-sm text-gray-600 w-24 flex-shrink-0">{day}</span>
                          <input value={hours[day] ?? ''} onChange={(e) => setHours((h) => ({ ...h, [day]: e.target.value }))}
                            placeholder="e.g. 9:00 AM – 6:00 PM  or  Closed"
                            className="flex-1 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* FAQs */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-medium text-gray-700">FAQs (used by the AI to answer calls)</label>
                      <button type="button" onClick={addFaq}
                        className="flex items-center gap-1 text-xs text-sky-600 hover:text-sky-700 font-medium">
                        <Plus size={13} />Add FAQ
                      </button>
                    </div>
                    {!faqs.length && (
                      <p className="text-xs text-gray-400 italic">No FAQs added. Add your pricing, services, location, etc.</p>
                    )}
                    <div className="space-y-3">
                      {faqs.map((faq, i) => (
                        <div key={i} className="flex gap-2 items-start">
                          <div className="flex-1 space-y-1.5">
                            <input value={faq.q} onChange={(e) => updateFaq(i, 'q', e.target.value)}
                              placeholder="Question e.g. What are your prices?"
                              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                            <textarea value={faq.a} onChange={(e) => updateFaq(i, 'a', e.target.value)}
                              placeholder="Answer e.g. Our haircuts start at $35…" rows={2}
                              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none" />
                          </div>
                          <button type="button" onClick={() => removeFaq(i)}
                            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors mt-0.5">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* ─── Setup Guide ─────────────────────────────────────────── */}
              {key === 'setup' && (
                <div className="space-y-4">
                  <p className="text-sm text-gray-600">Follow these steps to connect your Twilio number to ReviveAI:</p>

                  {[
                    {
                      step: '1',
                      title: 'Set Voice webhook URL',
                      desc: 'In Twilio Console → Phone Numbers → your number → Voice Configuration:',
                      code: `${serverUrl}/api/voice/incoming`,
                      sub: 'HTTP POST · "A call comes in"',
                    },
                    {
                      step: '2',
                      title: 'Set Call Status Callback',
                      desc: 'In the same Voice Configuration section, set Status Callback URL:',
                      code: `${serverUrl}/api/voice/status-callback`,
                      sub: 'HTTP POST · triggers missed-call text & call transcript',
                    },
                    {
                      step: '3',
                      title: 'Set Messaging webhook URL',
                      desc: 'In Twilio Console → Phone Numbers → your number → Messaging Configuration:',
                      code: `${serverUrl}/api/voice/sms-webhook`,
                      sub: 'HTTP POST · "A message comes in"',
                    },
                    {
                      step: '4',
                      title: 'Forward your business number',
                      desc: 'Tell your phone carrier to forward unanswered calls to your Twilio number. Or have customers call the Twilio number directly.',
                      code: null,
                      sub: null,
                    },
                  ].map(({ step, title, desc, code, sub }) => (
                    <div key={step} className="flex gap-3">
                      <div className="w-6 h-6 bg-sky-100 text-sky-700 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">{step}</div>
                      <div>
                        <p className="text-sm font-semibold text-gray-900">{title}</p>
                        <p className="text-xs text-gray-500 mt-0.5">{desc}</p>
                        {code && (
                          <div className="mt-1.5 bg-gray-900 text-green-400 font-mono text-xs px-3 py-2 rounded-lg">
                            {code}
                            {sub && <p className="text-gray-500 mt-0.5 text-xs"># {sub}</p>}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex gap-2.5">
                    <AlertCircle size={15} className="text-amber-600 mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-amber-700">
                      <strong>Local development:</strong> Use{' '}
                      <a href="https://ngrok.com" target="_blank" rel="noreferrer" className="underline">ngrok</a> to expose your server:
                      <code className="bg-amber-100 px-1 ml-1 rounded">ngrok http 4000</code>
                      {' '}then use the ngrok URL above instead of localhost.
                    </p>
                  </div>
                </div>
              )}

            </div>
          )}
        </div>
      ))}

      <div className="flex items-center gap-3">
        <button onClick={save} disabled={saving}
          className="bg-sky-500 text-white font-semibold px-6 py-2.5 rounded-lg text-sm hover:bg-sky-600 transition-colors disabled:opacity-60">
          {saving ? 'Saving…' : 'Save settings'}
        </button>
        {saved && (
          <span className="flex items-center gap-1.5 text-sm text-green-600 font-medium">
            <CheckCircle size={15} />Saved!
          </span>
        )}
      </div>
    </div>
  );
}
