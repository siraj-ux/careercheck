'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Phone, MessageCircle, UserPlus, Check, ExternalLink } from 'lucide-react';
import { buildStudentVCard, buildWhatsAppUrl } from '@/lib/setter/contactUtils';

interface PhoneActionMenuProps {
  phone: string;
  studentName: string;
  classLabel?: string | null;
  compact?: boolean;
}

export function PhoneActionMenu({
  phone,
  studentName,
  classLabel,
  compact = false,
}: PhoneActionMenuProps) {
  const [open, setOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const updatePosition = React.useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const menuWidth = 256;
    const estimatedHeight = 148;
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    const left = Math.min(Math.max(8, rect.left), Math.max(8, viewportW - menuWidth - 8));
    const showAbove = rect.bottom + estimatedHeight + 12 > viewportH && rect.top > estimatedHeight;
    const top = showAbove ? rect.top - estimatedHeight - 6 : rect.bottom + 6;

    setMenuPos({ top, left });
  }, []);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        buttonRef.current &&
        !buttonRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    const handleScrollOrResize = () => setOpen(false);

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open]);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!open) {
      updatePosition();
      setOpen(true);
    } else {
      setOpen(false);
    }
  };

  const handleSaveContact = (e: React.MouseEvent) => {
    e.stopPropagation();
    const vcard = buildStudentVCard({
      studentName,
      phone,
      classLabel,
    });
    const blob = new Blob([vcard.content], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = vcard.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setSavedNotice(true);
    setTimeout(() => {
      setSavedNotice(false);
      setOpen(false);
    }, 900);
  };

  const whatsappUrl = buildWhatsAppUrl(phone);
  const vcardPreview = classLabel ? `${studentName} - ${classLabel}` : studentName;

  return (
    <span className="relative inline-flex items-center">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-haspopup="menu"
        title="Click for WhatsApp or Save Contact"
        className={`inline-flex items-center gap-1 rounded-full border border-indigo-200/80 bg-indigo-50/50 text-indigo-700 hover:bg-indigo-100 hover:border-indigo-300 font-semibold transition-colors ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'
        }`}
      >
        <Phone className="h-3 w-3 shrink-0 text-indigo-600" />
        <span>{phone}</span>
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          style={{ top: menuPos.top, left: menuPos.left }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-[100] w-64 rounded-2xl border border-zinc-200 bg-white p-2 shadow-xl space-y-1 animate-in fade-in zoom-in-95 duration-100"
        >
          <div className="px-2.5 py-1.5 border-b border-zinc-100">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Contact Options
            </div>
            <div className="text-xs font-bold text-zinc-900 truncate">{vcardPreview}</div>
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>Go to WhatsApp</span>
            </span>
            <ExternalLink className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
          </a>

          <button
            type="button"
            role="menuitem"
            onClick={handleSaveContact}
            className="w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 transition-colors text-left"
          >
            <span className="inline-flex items-center gap-2">
              {savedNotice ? (
                <Check className="h-4 w-4 text-emerald-600 shrink-0" />
              ) : (
                <UserPlus className="h-4 w-4 text-indigo-600 shrink-0" />
              )}
              <span>
                {savedNotice ? 'Contact Saved (.vcf)' : 'Save Contact (Name & Class)'}
              </span>
            </span>
          </button>
        </div>
      )}
    </span>
  );
}
