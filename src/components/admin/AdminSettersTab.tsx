'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Plus, UserPlus, ExternalLink, Phone, AlertCircle, CheckCircle2 } from 'lucide-react';

interface SetterRow {
  id: string;
  name: string | null;
  phone: string;
  createdAt: string;
}

export function AdminSettersTab() {
  const [setters, setSetters] = useState<SetterRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+91');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadSetters = useCallback(() => {
    fetch('/api/admin/setters')
      .then((res) => res.json())
      .then((json) => {
        if (json?.success) {
          setSetters(json.setters || []);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/setters')
      .then((res) => res.json())
      .then((json) => {
        if (active && json?.success) {
          setSetters(json.setters || []);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/admin/setters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), phone: phone.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not create setter user.');
        return;
      }
      setName('');
      setPhone('+91');
      setSuccessMsg(`Created Setter user ${json.setter?.name || ''} (${json.setter?.phone || ''}).`);
      loadSetters();
    } catch {
      setError('Network error creating setter user.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-zinc-950">Setter Team Accounts</h2>
          <p className="text-xs text-zinc-500">
            Create and manage Setter users who prioritize leads, schedule assessments, and assign consultants.
          </p>
        </div>
        <Link
          href="/setter"
          className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 self-start sm:self-auto"
        >
          <span>Open Setter Dashboard</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Add Setter Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-zinc-800">
          <UserPlus className="h-4 w-4 text-indigo-600" />
          <span>Create New Setter User</span>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Karthik Setter"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-900"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              Mobile Number (with country code)
            </label>
            <input
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+919666666661"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-900"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{submitting ? 'Creating...' : 'Add Setter User'}</span>
          </button>
        </div>
      </form>

      {/* Setters List */}
      <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="py-8 text-center text-xs text-zinc-500">Loading setters...</div>
        ) : setters.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500">No setter accounts yet.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 text-zinc-500 uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3 font-bold">Name</th>
                <th className="py-2.5 px-3 font-bold">Phone (OTP Login)</th>
                <th className="py-2.5 px-3 font-bold">Role</th>
                <th className="py-2.5 px-3 font-bold">Created At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {setters.map((s) => (
                <tr key={s.id} className="hover:bg-zinc-50/60">
                  <td className="py-3 px-3 font-bold text-zinc-950">{s.name || 'Setter'}</td>
                  <td className="py-3 px-3 font-mono text-zinc-700">
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-indigo-500" />
                      {s.phone}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                      setter
                    </span>
                  </td>
                  <td className="py-3 px-3 text-zinc-500">
                    {new Date(s.createdAt).toLocaleDateString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
