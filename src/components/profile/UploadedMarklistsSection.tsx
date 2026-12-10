'use client';

import React from 'react';
import { ExternalLink, Download, FileText } from 'lucide-react';
import { MarklistMeta, TermMarkEntry, TermMarksType } from '@/lib/auth/signupSchema';

interface LegacyMarklistLike {
  id?: string;
  marklistName?: string;
  fileName: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  uploadedAt?: string | null;
}

interface AcademicTermMarksSectionProps {
  termMarksType?: TermMarksType | string | null;
  termMarks?: TermMarkEntry[] | null;
  marklists?: MarklistMeta[] | null;
  legacyMarklist?: LegacyMarklistLike | null;
  studentId?: string;
  showEmptyMarklistNotice?: boolean;
}

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AcademicTermMarksSection({
  termMarksType,
  termMarks,
  marklists,
  legacyMarklist,
  studentId,
  showEmptyMarklistNotice = false,
}: AcademicTermMarksSectionProps) {
  const normalizedMarklists: LegacyMarklistLike[] =
    marklists && marklists.length > 0
      ? marklists
      : legacyMarklist
        ? [legacyMarklist]
        : [];

  const termHeading =
    termMarksType === 'year'
      ? 'Year-wise Marks'
      : termMarksType === 'semester'
        ? 'Semester-wise Marks'
        : 'Class-wise Marks';

  const buildUrl = (m: LegacyMarklistLike, download = false) => {
    const params = new URLSearchParams();
    if (studentId) params.set('studentId', studentId);
    if (m.id) params.set('marklistId', m.id);
    if (download) params.set('download', '1');
    const qs = params.toString();
    return qs ? `/api/profile/marklist?${qs}` : '/api/profile/marklist';
  };

  return (
    <>
      {termMarks && termMarks.length > 0 && (
        <div className="py-1.5 space-y-1.5">
          <span className="text-zinc-500 block">{termHeading}</span>
          <div className="flex flex-wrap gap-1.5">
            {termMarks.map((tm, idx) => (
              <span
                key={`${tm.label}-${idx}`}
                className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-800"
              >
                {tm.label}: {tm.percent}%
              </span>
            ))}
          </div>
        </div>
      )}

      {normalizedMarklists.length > 0 ? (
        <div className="py-1.5 space-y-1.5">
          <span className="text-zinc-500 block">
            Uploaded Marklists ({normalizedMarklists.length})
          </span>
          <div className="space-y-1.5">
            {normalizedMarklists.map((m, idx) => (
              <div
                key={m.id || `${m.fileName}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-2.5 py-1.5"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <FileText className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-semibold text-zinc-900 truncate">
                      {m.marklistName || m.fileName}
                    </div>
                    <div className="text-[10px] text-zinc-500 truncate">
                      {m.fileName}
                      {m.sizeBytes ? ` · ${formatFileSize(m.sizeBytes)}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={buildUrl(m, false)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 font-semibold text-indigo-600 hover:underline"
                    title="Open marklist"
                  >
                    <span>View</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                  <a
                    href={buildUrl(m, true)}
                    className="inline-flex items-center gap-0.5 font-semibold text-zinc-700 hover:text-indigo-600"
                    title="Download marklist file"
                  >
                    <Download className="h-3 w-3 shrink-0" />
                    <span className="sr-only sm:not-sr-only">Download</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : showEmptyMarklistNotice ? (
        <div className="flex justify-between py-1">
          <span className="text-zinc-500">Marklists</span>
          <span className="text-zinc-400">None uploaded</span>
        </div>
      ) : null}
    </>
  );
}
