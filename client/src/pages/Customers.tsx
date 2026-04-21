import React, { useEffect, useState, useRef } from 'react';
import api from '../lib/api';
import { Customer } from '../types';
import { formatDate, daysSince, cn } from '../lib/utils';
import { Upload, Plus, Search, Trash2, Activity, RefreshCw, X, Phone, Mail, Calendar } from 'lucide-react';

export default function Customers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', email: '', lastVisit: '' });
  const [uploading, setUploading] = useState(false);
  const [importResult, setImportResult] = useState<{ imported: number; skipped: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const r = await api.get('/customers', { params: { search, page, limit: 50 } });
      setCustomers(r.data.customers);
      setTotal(r.data.total);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCustomers(); }, [search, page]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/customers', form);
    setShowAdd(false);
    setForm({ name: '', phone: '', email: '', lastVisit: '' });
    fetchCustomers();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this customer?')) return;
    await api.delete(`/customers/${id}`);
    fetchCustomers();
  };

  const handleVisit = async (id: string, name: string) => {
    await api.post(`/customers/${id}/visit`);
    alert(`Visit logged for ${name}. Review request scheduled in 2h, rebook message queued.`);
    fetchCustomers();
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const r = await api.post('/customers/upload', fd);
      setImportResult(r.data);
      fetchCustomers();
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const lapsedColor = (days: number | null) => {
    if (days === null) return 'text-gray-400';
    if (days >= 90) return 'text-red-600 font-semibold';
    if (days >= 60) return 'text-orange-500 font-semibold';
    if (days >= 30) return 'text-yellow-600';
    return 'text-green-600';
  };

  return (
    <div className="max-w-6xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
          <p className="text-sm text-gray-500 mt-0.5">{total} total · Upload a CSV or add manually</p>
        </div>
        <div className="flex gap-2">
          <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleUpload} />
          <button onClick={() => fileRef.current?.click()} disabled={uploading}
            className="flex items-center gap-2 border border-gray-300 text-gray-700 font-medium text-sm px-3.5 py-2 rounded-lg hover:bg-gray-50 transition-colors">
            <Upload size={15} />{uploading ? 'Importing…' : 'Import CSV'}
          </button>
          <button onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 bg-sky-500 text-white font-medium text-sm px-3.5 py-2 rounded-lg hover:bg-sky-600 transition-colors">
            <Plus size={15} />Add customer
          </button>
        </div>
      </div>

      {importResult && (
        <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-3 flex items-center justify-between">
          <p className="text-sm text-green-700">✓ Imported <strong>{importResult.imported}</strong> customers ({importResult.skipped} skipped)</p>
          <button onClick={() => setImportResult(null)}><X size={15} className="text-green-600" /></button>
        </div>
      )}

      {/* CSV format hint */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-xs text-blue-700">
        <strong>CSV format:</strong> Your file should have columns: <code className="bg-blue-100 px-1 rounded">name, phone, email, last_visit</code> (header names are flexible)
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="w-full border border-gray-300 rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          placeholder="Search by name, phone, or email…" />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-400 text-sm">Loading customers…</div>
        ) : !customers.length ? (
          <div className="p-12 text-center">
            <p className="text-gray-400 mb-3">No customers found</p>
            <button onClick={() => setShowAdd(true)} className="text-sky-600 text-sm font-medium hover:underline">Add your first customer</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Name</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Phone</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Email</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Last Visit</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Days Since</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Visits</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {customers.map((c) => {
                  const days = daysSince(c.lastVisit);
                  return (
                    <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 font-medium text-gray-900">{c.name}</td>
                      <td className="px-4 py-3 text-gray-600">
                        <span className="flex items-center gap-1.5"><Phone size={12} />{c.phone}</span>
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {c.email ? <span className="flex items-center gap-1.5"><Mail size={12} />{c.email}</span> : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3 text-gray-600">{formatDate(c.lastVisit)}</td>
                      <td className={cn('px-4 py-3', lapsedColor(days))}>
                        {days !== null ? `${days}d` : '—'}
                        {days !== null && days >= 30 && (
                          <span className={cn('ml-1.5 badge text-xs', days >= 90 ? 'bg-red-100 text-red-700' : days >= 60 ? 'bg-orange-100 text-orange-700' : 'bg-yellow-100 text-yellow-700')}>
                            {days >= 90 ? '90d' : days >= 60 ? '60d' : '30d'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-600">{c.totalVisits}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 justify-end">
                          <button onClick={() => handleVisit(c.id, c.name)} title="Log visit"
                            className="p-1.5 rounded-lg hover:bg-green-50 text-green-600 hover:text-green-700 transition-colors">
                            <Calendar size={15} />
                          </button>
                          <button onClick={() => handleDelete(c.id)} title="Delete"
                            className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {total > 50 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
            <span className="text-xs text-gray-500">Showing {customers.length} of {total}</span>
            <div className="flex gap-2">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                className="text-xs px-3 py-1.5 border rounded-lg disabled:opacity-40 hover:bg-gray-50">Prev</button>
              <button disabled={page * 50 >= total} onClick={() => setPage(p => p + 1)}
                className="text-xs px-3 py-1.5 border rounded-lg disabled:opacity-40 hover:bg-gray-50">Next</button>
            </div>
          </div>
        )}
      </div>

      {/* Add modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-gray-900">Add customer</h2>
              <button onClick={() => setShowAdd(false)}><X size={18} className="text-gray-500" /></button>
            </div>
            <form onSubmit={handleAdd} className="space-y-4">
              {[
                { label: 'Name*', key: 'name', type: 'text', required: true, placeholder: 'Jane Smith' },
                { label: 'Phone*', key: 'phone', type: 'tel', required: true, placeholder: '+1 555 000 0000' },
                { label: 'Email', key: 'email', type: 'email', required: false, placeholder: 'jane@example.com' },
                { label: 'Last visit date', key: 'lastVisit', type: 'date', required: false, placeholder: '' },
              ].map(({ label, key, type, required, placeholder }) => (
                <div key={key}>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
                  <input type={type} required={required} placeholder={placeholder}
                    value={(form as any)[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                </div>
              ))}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setShowAdd(false)}
                  className="flex-1 border border-gray-300 rounded-lg py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                <button type="submit"
                  className="flex-1 bg-sky-500 text-white rounded-lg py-2.5 text-sm font-semibold hover:bg-sky-600">Add customer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
