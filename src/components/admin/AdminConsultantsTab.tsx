'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Search,
  RotateCcw,
  UserCheck,
  AlertCircle,
} from 'lucide-react';

export interface ConsultantItem {
  id: string;
  userId: string;
  name: string | null;
  phone: string;
  title: string;
  rating: number;
  studentCount: number;
  isActive: boolean;
  isDeleted?: boolean;
  deletedAt?: string | null;
  bio: string;
  credentials: string[];
  languages: string[];
  specialisations: string[];
}

interface AdminConsultantsTabProps {
  onConsultantsChanged: () => void;
  onCountChange?: (count: number) => void;
}

const EMPTY_FORM = {
  name: '',
  phone: '',
  title: '',
  bio: '',
  credentials: '',
  specialisations: '',
  languages: 'English, Hindi',
  rating: '5.0',
  isActive: true,
};

export function AdminConsultantsTab({
  onConsultantsChanged,
  onCountChange,
}: AdminConsultantsTabProps) {
  const [consultants, setConsultants] = useState<ConsultantItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'active' | 'deleted'>('active');

  // Add / Edit modal state
  const [editingConsultant, setEditingConsultant] = useState<ConsultantItem | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Action feedback
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const triggerReload = useCallback(() => {
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function loadConsultants() {
      try {
        const res = await fetch('/api/admin/consultants?includeDeleted=true');
        const json = await res.json();
        if (isCancelled) return;
        if (!res.ok || !json.success) {
          setError(json.error || 'Failed to fetch consultants');
          setLoading(false);
          return;
        }
        const list: ConsultantItem[] = json.consultants || [];
        setConsultants(list);
        onCountChange?.(list.filter((c) => !c.isDeleted).length);
        setError(null);
        setLoading(false);
      } catch {
        if (!isCancelled) {
          setError('Network error loading consultants.');
          setLoading(false);
        }
      }
    }

    void loadConsultants();

    return () => {
      isCancelled = true;
    };
  }, [reloadTick, onCountChange]);

  const openAddModal = () => {
    setEditingConsultant(null);
    setIsAdding(true);
    setFormError(null);
    setForm(EMPTY_FORM);
  };

  const openEditModal = (c: ConsultantItem) => {
    setEditingConsultant(c);
    setIsAdding(false);
    setFormError(null);
    setForm({
      name: c.name || '',
      phone: c.phone || '',
      title: c.title || '',
      bio: c.bio || '',
      credentials: (c.credentials || []).join(', '),
      specialisations: (c.specialisations || []).join(', '),
      languages: (c.languages || []).join(', '),
      rating: String(c.rating ?? 5.0),
      isActive: c.isActive,
    });
  };

  const closeModal = () => {
    setEditingConsultant(null);
    setIsAdding(false);
    setFormError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim() || !form.title.trim()) {
      setFormError('Name, phone number, and title are required.');
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      const splitList = (raw: string) =>
        raw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

      const ratingNum = Number(form.rating);
      const payload = {
        id: editingConsultant ? editingConsultant.id : undefined,
        name: form.name.trim(),
        phone: form.phone.trim(),
        title: form.title.trim(),
        bio: form.bio.trim(),
        credentials: splitList(form.credentials),
        specialisations: splitList(form.specialisations),
        languages: splitList(form.languages),
        rating: Number.isFinite(ratingNum) ? Math.min(5, Math.max(1, ratingNum)) : 5.0,
        isActive: form.isActive,
      };

      const res = await fetch('/api/admin/consultants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setFormError(json.error || 'Failed to save consultant');
        return;
      }

      setFeedback(
        editingConsultant
          ? `Updated consultant "${form.name.trim()}".`
          : `Added consultant "${form.name.trim()}".`
      );
      closeModal();
      triggerReload();
      onConsultantsChanged();
    } catch {
      setFormError('Network error saving consultant.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (consultantId: string, currentActive: boolean) => {
    setActionBusyId(consultantId);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/consultants', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consultantId, isActive: !currentActive }),
      });
      if (res.ok) {
        setConsultants((prev) =>
          prev.map((c) => (c.id === consultantId ? { ...c, isActive: !currentActive } : c))
        );
        onConsultantsChanged();
      }
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSoftDelete = async (c: ConsultantItem) => {
    if (
      !confirm(
        `Soft delete consultant "${c.name || 'Consultant'}"? They will be hidden from active assignments while keeping historical session records.`
      )
    ) {
      return;
    }

    setActionBusyId(c.id);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/consultants', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consultantId: c.id }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setFeedback(`Consultant "${c.name || 'Consultant'}" has been soft-deleted.`);
        triggerReload();
        onConsultantsChanged();
      } else {
        alert(json.error || 'Failed to delete consultant');
      }
    } catch {
      alert('Network error deleting consultant.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRestore = async (c: ConsultantItem) => {
    setActionBusyId(c.id);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/consultants', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consultantId: c.id, action: 'restore' }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setFeedback(`Restored consultant "${c.name || 'Consultant'}".`);
        triggerReload();
        onConsultantsChanged();
      } else {
        alert(json.error || 'Failed to restore consultant');
      }
    } catch {
      alert('Network error restoring consultant.');
    } finally {
      setActionBusyId(null);
    }
  };

  const nonDeleted = consultants.filter((c) => !c.isDeleted);
  const softDeleted = consultants.filter((c) => c.isDeleted);

  const visibleList = (viewMode === 'active' ? nonDeleted : softDeleted).filter((c) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      (c.name || '').toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.title.toLowerCase().includes(q) ||
      c.specialisations.some((s) => s.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-950">
            Consultants Directory ({nonDeleted.length})
          </h2>
          <p className="text-xs text-zinc-500">
            Add, edit, activate, or soft-delete career consultants and manage specialisations.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Consultant</span>
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search consultants by name, phone, title, or specialisation..."
            className="w-full rounded-full border border-zinc-200 bg-white pl-10 pr-4 py-2 text-xs placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-hidden"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('active')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
              viewMode === 'active'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
            }`}
          >
            Directory ({nonDeleted.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('deleted')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
              viewMode === 'deleted'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
            }`}
          >
            Soft Deleted ({softDeleted.length})
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-2xl bg-indigo-50 border border-indigo-100 px-4 py-2.5 text-xs font-semibold text-indigo-800 flex items-center justify-between">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-indigo-500 hover:text-indigo-800 font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {error ? (
        <div className="rounded-3xl border border-red-200 bg-white p-8 text-center space-y-3">
          <AlertCircle className="h-7 w-7 text-red-600 mx-auto" />
          <p className="text-xs font-semibold text-zinc-800">{error}</p>
          <button
            type="button"
            onClick={triggerReload}
            className="rounded-full bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="rounded-3xl border border-zinc-200 bg-white py-14 text-center space-y-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent mx-auto" />
          <p className="text-xs font-semibold text-zinc-500">Loading consultants...</p>
        </div>
      ) : visibleList.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-300 bg-white p-12 text-center space-y-2">
          <UserCheck className="h-8 w-8 text-zinc-300 mx-auto" />
          <p className="text-sm font-bold text-zinc-800">
            {viewMode === 'deleted'
              ? 'No soft-deleted consultants'
              : 'No consultants match your search'}
          </p>
          <p className="text-xs text-zinc-500">
            {viewMode === 'deleted'
              ? 'Soft-deleted consultants appear here if you ever need to review or restore them.'
              : 'Add a new consultant or adjust your search query.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleList.map((c) => (
            <div
              key={c.id}
              className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-zinc-950">
                      {c.name || 'Consultant'}
                    </h3>
                    <p className="text-xs text-zinc-500">{c.title}</p>
                    <p className="text-[11px] font-mono text-zinc-500 mt-0.5">{c.phone}</p>
                  </div>

                  {c.isDeleted ? (
                    <span className="rounded-full bg-zinc-100 border border-zinc-200 px-3 py-1 text-[11px] font-bold text-zinc-600">
                      Soft Deleted
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={actionBusyId === c.id}
                      onClick={() => handleToggleActive(c.id, c.isActive)}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition-all disabled:opacity-50 ${
                        c.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-zinc-100 text-zinc-500 border border-zinc-200'
                      }`}
                    >
                      {c.isActive ? 'Active' : 'Inactive'}
                    </button>
                  )}
                </div>

                {c.bio && <p className="text-xs text-zinc-600 leading-relaxed">{c.bio}</p>}

                <div className="flex items-center gap-4 text-xs font-semibold text-zinc-700">
                  <div>
                    Rating:{' '}
                    <span className="font-mono text-amber-600 font-bold">{c.rating} ★</span>
                  </div>
                  <div>
                    Students: <span className="font-mono font-bold">{c.studentCount}</span>
                  </div>
                </div>

                {c.credentials.length > 0 && (
                  <div className="space-y-1 text-xs">
                    <div className="text-zinc-500">Credentials:</div>
                    <div className="flex flex-wrap gap-1.5">
                      {c.credentials.map((cred, i) => (
                        <span
                          key={i}
                          className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[10px] font-semibold text-zinc-700"
                        >
                          {cred}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1 text-xs">
                  <div className="text-zinc-500">Specialisations:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {c.specialisations.length === 0 ? (
                      <span className="text-[11px] text-zinc-400 italic">Not specified</span>
                    ) : (
                      c.specialisations.map((spec, i) => (
                        <span
                          key={i}
                          className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700"
                        >
                          {spec}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="text-zinc-500">Languages:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {c.languages.map((l, i) => (
                      <span
                        key={i}
                        className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-700"
                      >
                        {l}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Card Action Bar */}
              <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-2">
                {c.isDeleted ? (
                  <button
                    type="button"
                    disabled={actionBusyId === c.id}
                    onClick={() => handleRestore(c)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/70 px-3.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Restore Consultant</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditModal(c)}
                      className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50/70 px-3.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-colors"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionBusyId === c.id}
                      onClick={() => handleSoftDelete(c)}
                      className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50/60 px-3.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50 transition-colors"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Delete</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Consultant Modal */}
      {(editingConsultant || isAdding) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={editingConsultant ? 'Edit Consultant' : 'Add Consultant'}
        >
          <div className="w-full max-w-xl rounded-3xl border border-zinc-200 bg-white p-6 sm:p-7 shadow-xl space-y-5 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-zinc-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-zinc-950">
                  {editingConsultant ? `Edit: ${editingConsultant.name}` : 'Add New Consultant'}
                </h3>
                <p className="text-xs text-zinc-500">
                  {editingConsultant
                    ? `ID: ${editingConsultant.id} · Update consultant profile and login phone`
                    : 'Create a consultant account with OTP login phone and profile'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="text-zinc-400 hover:text-zinc-600 p-1"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-800">Full Name *</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Dr. Kavita Nair"
                    className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-hidden"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-800">Phone Number *</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="e.g. +919888888882"
                    className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs font-mono text-zinc-900 focus:border-indigo-500 focus:outline-hidden"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-800">Professional Title *</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Senior Engineering & Tech Careers Mentor"
                  className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-hidden"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-800">Bio</label>
                <textarea
                  rows={3}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  placeholder="Brief summary of mentoring experience and focus areas..."
                  className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-hidden"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-800">
                  Credentials (comma separated)
                </label>
                <input
                  type="text"
                  value={form.credentials}
                  onChange={(e) => setForm({ ...form, credentials: e.target.value })}
                  placeholder="e.g. IIT Bombay Alum, 10+ Years Counseling"
                  className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-800">
                    Specialisations (comma separated)
                  </label>
                  <input
                    type="text"
                    value={form.specialisations}
                    onChange={(e) => setForm({ ...form, specialisations: e.target.value })}
                    placeholder="e.g. Engineering, Technology, Design"
                    className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-hidden"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-800">
                    Languages (comma separated)
                  </label>
                  <input
                    type="text"
                    value={form.languages}
                    onChange={(e) => setForm({ ...form, languages: e.target.value })}
                    placeholder="e.g. English, Hindi, Malayalam"
                    className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-800">Rating (1.0 - 5.0)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="5"
                    value={form.rating}
                    onChange={(e) => setForm({ ...form, rating: e.target.value })}
                    className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-hidden"
                  />
                </div>

                <div className="pt-4">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-zinc-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                      className="h-4 w-4 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Active &amp; Available for Student Assignment</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-full border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-indigo-600 px-6 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving
                    ? 'Saving...'
                    : editingConsultant
                      ? 'Save Changes'
                      : 'Create Consultant'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
