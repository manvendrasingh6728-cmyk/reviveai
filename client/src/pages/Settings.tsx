import React, { useEffect, useState } from 'react';
import api from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { ExternalLink, Link2, Link2Off } from 'lucide-react';

export default function Settings() {
  const { business, refresh } = useAuth();
  const [form, setForm] = useState({
    name: '', phone: '', website: '', bookingLink: '', googlePlaceId: '', alertEmail: '',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [googleConnecting, setGoogleConnecting] = useState(false);

  useEffect(() => {
    if (business) {
      setForm({
        name: business.name || '',
        phone: business.phone || '',
        website: business.website || '',
        bookingLink: business.bookingLink || '',
        googlePlaceId: business.googlePlaceId || '',
        alertEmail: '',
      });
    }
    // Load alert email from agent settings
    api.get('/agents/settings').then((r) => {
      setForm((f) => ({ ...f, alertEmail: r.data.alertEmail || '' }));
    });
  }, [business]);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/auth/me', form);
      await refresh();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const connectGoogle = async () => {
    setGoogleConnecting(true);
    try {
      const r = await api.get('/google/connect');
      window.location.href = r.data.url;
    } catch {
      alert('Failed to start Google OAuth');
      setGoogleConnecting(false);
    }
  };

  const disconnectGoogle = async () => {
    if (!confirm('Disconnect Google Business? The Reputation Monitor will stop working.')) return;
    await api.delete('/google/disconnect');
    await refresh();
  };

  // Handle Google OAuth callback params
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const googleStatus = params.get('google');
    if (googleStatus === 'connected') {
      refresh();
      alert('Google Business connected successfully!');
    } else if (googleStatus === 'error') {
      alert('Google connection failed. Please try again.');
    }
  }, []);

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-0.5">Manage your business profile and integrations</p>
      </div>

      {/* Business profile */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h2 className="font-semibold text-gray-900 mb-5">Business profile</h2>
        <form onSubmit={handleSave} className="space-y-4">
          {[
            { label: 'Business name', key: 'name', type: 'text', placeholder: 'Glow Beauty Studio' },
            { label: 'Phone number', key: 'phone', type: 'tel', placeholder: '+1 555 000 0000' },
            { label: 'Website', key: 'website', type: 'url', placeholder: 'https://yourbusiness.com' },
            { label: 'Booking link (included in Rebook & Winback SMS)', key: 'bookingLink', type: 'url', placeholder: 'https://book.yourbusiness.com' },
            { label: 'Google Place ID (for Reputation Monitor)', key: 'googlePlaceId', type: 'text', placeholder: 'ChIJ...' },
            { label: 'Alert email for low-star reviews', key: 'alertEmail', type: 'email', placeholder: 'owner@yourbusiness.com' },
          ].map(({ label, key, type, placeholder }) => (
            <div key={key}>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
              <input type={type} value={(form as any)[key]} onChange={set(key)} placeholder={placeholder}
                className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
            </div>
          ))}
          <div className="flex items-center gap-3 pt-1">
            <button type="submit" disabled={saving}
              className="bg-sky-500 text-white font-semibold px-6 py-2.5 rounded-lg text-sm hover:bg-sky-600 transition-colors disabled:opacity-60">
              {saving ? 'Saving…' : 'Save changes'}
            </button>
            {saved && <span className="text-sm text-green-600 font-medium">✓ Saved!</span>}
          </div>
        </form>
      </div>

      {/* Google Business */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h2 className="font-semibold text-gray-900 mb-1">Google Business Profile</h2>
        <p className="text-sm text-gray-500 mb-5">Connect your Google Business account to enable the Reputation Monitor.</p>
        {business?.googleConnected ? (
          <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-xl px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="w-2.5 h-2.5 bg-green-500 rounded-full" />
              <span className="text-sm font-semibold text-green-800">Connected to Google Business</span>
            </div>
            <button onClick={disconnectGoogle}
              className="flex items-center gap-1.5 text-red-600 hover:text-red-700 text-sm font-medium">
              <Link2Off size={14} />Disconnect
            </button>
          </div>
        ) : (
          <button onClick={connectGoogle} disabled={googleConnecting}
            className="flex items-center gap-2 bg-white border-2 border-gray-300 hover:border-gray-400 rounded-xl px-5 py-3 text-sm font-semibold text-gray-700 transition-colors">
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="" className="w-5 h-5" />
            {googleConnecting ? 'Connecting…' : 'Connect Google Business'}
          </button>
        )}
        <p className="text-xs text-gray-400 mt-3">
          Need your Google Place ID?{' '}
          <a href="https://developers.google.com/maps/documentation/places/web-service/place-id" target="_blank" rel="noreferrer" className="text-sky-600 hover:underline">
            Find it here <ExternalLink size={10} className="inline" />
          </a>
        </p>
      </div>

      {/* Account info */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h2 className="font-semibold text-gray-900 mb-4">Account</h2>
        <div className="space-y-2 text-sm text-gray-600">
          <div className="flex justify-between"><span className="text-gray-500">Email</span><span className="font-medium">{business?.email}</span></div>
          <div className="flex justify-between"><span className="text-gray-500">Member since</span><span className="font-medium">{business?.createdAt ? new Date(business.createdAt).toLocaleDateString() : '—'}</span></div>
          <div className="flex justify-between"><span className="text-gray-500">Plan</span><span className="font-medium capitalize">{business?.subscriptionTier}</span></div>
        </div>
      </div>
    </div>
  );
}
