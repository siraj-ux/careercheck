'use client';

import React, { useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';

interface DownloadReportPdfButtonProps {
  studentId?: string;
  sessionId?: string;
  disabled?: boolean;
  label?: string;
  variant?: 'primary' | 'secondary' | 'compact';
  className?: string;
  onError?: (message: string) => void;
}

export function DownloadReportPdfButton({
  studentId,
  sessionId,
  disabled = false,
  label,
  variant = 'secondary',
  className = '',
  onError,
}: DownloadReportPdfButtonProps) {
  const [downloading, setDownloading] = useState(false);

  const defaultLabel =
    variant === 'compact' ? 'Report PDF' : 'Download Final Report (PDF)';

  const handleDownload = async () => {
    if (disabled || downloading) return;
    setDownloading(true);
    try {
      const params = new URLSearchParams();
      if (studentId) params.set('studentId', studentId);
      if (sessionId) params.set('sessionId', sessionId);
      const qs = params.toString();
      const url = qs ? `/api/reports/pdf?${qs}` : '/api/reports/pdf';

      const res = await fetch(url, { method: 'GET' });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const message = errData.error || 'Unable to download PDF report right now.';
        if (onError) {
          onError(message);
        } else if (typeof window !== 'undefined') {
          window.alert(message);
        }
        return;
      }

      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') || '';
      const match = /filename="([^"]+)"/.exec(disposition);
      const filename = match?.[1] || 'CareerChecks-Final-Report.pdf';

      const objectUrl = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(objectUrl);
    } catch {
      const msg = 'Network error while generating PDF report.';
      if (onError) {
        onError(msg);
      } else if (typeof window !== 'undefined') {
        window.alert(msg);
      }
    } finally {
      setDownloading(false);
    }
  };

  const baseStyles =
    variant === 'primary'
      ? 'inline-flex items-center justify-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed'
      : variant === 'compact'
        ? 'inline-flex items-center justify-center gap-1 rounded-full border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed'
        : 'inline-flex items-center justify-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed';

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={disabled || downloading}
      className={`${baseStyles} ${className}`.trim()}
    >
      {downloading ? (
        <>
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          <span>{variant === 'compact' ? 'PDF...' : 'Generating PDF...'}</span>
        </>
      ) : (
        <>
          <Download className="h-3.5 w-3.5" />
          <span>{label || defaultLabel}</span>
        </>
      )}
    </button>
  );
}
