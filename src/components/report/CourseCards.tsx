'use client';

import React, { useState } from 'react';
import { CourseMatchingResult, MatchedCourse } from '@/server/scoring/courseMatching';
import {
  GraduationCap,
  Sparkles,
  CheckCircle,
  Layers,
  Table as TableIcon,
  LayoutGrid,
  ShieldCheck,
  Compass,
} from 'lucide-react';

interface CourseCardsProps {
  courses: CourseMatchingResult;
}

export function CourseCards({ courses }: CourseCardsProps) {
  const [activeTrack, setActiveTrack] = useState<'all' | 'primary' | 'alternative' | 'backup'>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const primaryList = courses?.primary || [];
  const alternativeList = courses?.alternative || [];
  const backupList = courses?.backup || [];
  const allList = [...primaryList, ...alternativeList, ...backupList];

  const tracks = [
    {
      key: 'all' as const,
      label: 'All Matching Courses',
      count: allList.length,
      desc: 'Top high-fit degree and professional programs recommended strictly from the courses directory',
    },
    {
      key: 'primary' as const,
      label: 'Primary Track',
      count: primaryList.length > 0 ? primaryList.length : allList.length,
      desc: 'Highest psychological & aptitude alignment (Best Fit: 88–98%)',
    },
    {
      key: 'alternative' as const,
      label: 'Alternative Track',
      count: alternativeList.length > 0 ? alternativeList.length : allList.length,
      desc: 'Complementary career pathways aligned with your cognitive strengths (80–87%)',
    },
    {
      key: 'backup' as const,
      label: 'Backup Track',
      count: backupList.length > 0 ? backupList.length : allList.length,
      desc: 'Solid, practical foundation programs offering reliable admissions & stability (75–79%)',
    },
  ];

  const getFilteredCourses = (): MatchedCourse[] => {
    if (activeTrack === 'primary') return primaryList.length > 0 ? primaryList : allList;
    if (activeTrack === 'alternative') return alternativeList.length > 0 ? alternativeList : allList;
    if (activeTrack === 'backup') return backupList.length > 0 ? backupList : allList;
    return allList;
  };

  const displayedCourses = getFilteredCourses();

  const getTrackBadge = (track: 'primary' | 'alternative' | 'backup') => {
    switch (track) {
      case 'primary':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200/80 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
            <Sparkles className="h-3 w-3 text-indigo-600" />
            <span>Primary Track</span>
          </span>
        );
      case 'alternative':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200/80 px-2.5 py-0.5 text-[11px] font-bold text-teal-700">
            <Compass className="h-3 w-3 text-teal-600" />
            <span>Alternative Track</span>
          </span>
        );
      case 'backup':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 border border-zinc-200 px-2.5 py-0.5 text-[11px] font-bold text-zinc-700">
            <ShieldCheck className="h-3 w-3 text-zinc-600" />
            <span>Backup Track</span>
          </span>
        );
    }
  };

  return (
    <div className="rounded-3xl border border-zinc-200/90 bg-white p-6 sm:p-7 shadow-xs space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600">
            <GraduationCap className="h-4 w-4 text-indigo-600" />
            <span>Academic Alignment</span>
          </div>
          <h3 className="text-lg font-bold text-zinc-950 mt-0.5">Suggested Courses & Programs</h3>
          <p className="text-xs text-zinc-600 mt-1">
            Curated degree pathways matching your 12th stream, Holland RIASEC interests, and aptitude profile.
          </p>
        </div>

        {/* View toggle (Card vs Table) */}
        <div className="flex items-center gap-1 self-start sm:self-auto bg-zinc-100 p-1 rounded-full border border-zinc-200/70">
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all ${viewMode === 'cards'
              ? 'bg-white text-zinc-900 shadow-xs'
              : 'text-zinc-600 hover:text-zinc-900'
              }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Cards</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all ${viewMode === 'table'
              ? 'bg-white text-zinc-900 shadow-xs'
              : 'text-zinc-600 hover:text-zinc-900'
              }`}
          >
            <TableIcon className="h-3.5 w-3.5" />
            <span>Table</span>
          </button>
        </div>
      </div>

      {/* Track Filter Pills */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-100 pb-3">
        {tracks.map((track) => {
          const isActive = activeTrack === track.key;
          return (
            <button
              key={track.key}
              type="button"
              onClick={() => setActiveTrack(track.key)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition-all ${isActive
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200/70'
                }`}
            >
              <span>{track.label}</span>
              <span
                className={`ml-1.5 rounded-full px-1.5 py-0.2 text-[10px] ${isActive ? 'bg-indigo-700 text-indigo-100' : 'bg-zinc-200 text-zinc-600'
                  }`}
              >
                {track.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Track Description */}
      <div className="text-xs text-zinc-600 italic">
        {tracks.find((t) => t.key === activeTrack)?.desc}
      </div>

      {/* Content Rendering: Card View vs Table View */}
      {displayedCourses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-200 p-8 text-center text-xs text-zinc-600 space-y-2">
          <Sparkles className="h-5 w-5 text-indigo-500 mx-auto animate-pulse" />
          <p className="font-semibold text-zinc-800">Calibrating Approximate Course Recommendations</p>
          <p className="text-zinc-500 max-w-md mx-auto">
            Our recommendation engine is identifying the closest academic degree programs matching your aptitude and interest profile.
          </p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayedCourses.map((course, idx) => (
            <div
              key={course.id || idx}
              className="group relative rounded-2xl border border-zinc-200/80 bg-zinc-50/40 p-5 hover:bg-white hover:border-indigo-200 hover:shadow-xs transition-all space-y-3.5"
            >
              {/* Header Badges */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  {getTrackBadge(course.track)}
                  <span className="rounded-full bg-zinc-100 border border-zinc-200 px-2 py-0.5 text-[10px] font-semibold text-zinc-700 uppercase tracking-wider">
                    {course.category}
                  </span>
                </div>

                <div className="flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                  <Sparkles className="h-3 w-3" />
                  <span>{course.fitPercent}% Fit</span>
                </div>
              </div>

              {/* Course Title */}
              <div>
                <h4 className="text-base font-bold text-zinc-950 group-hover:text-indigo-600 transition-colors">
                  {course.name}
                </h4>
                <div className="flex items-center gap-2 mt-1 text-[11px] text-zinc-500 font-medium">
                  <span>Level: {course.level || 'Undergraduate'}</span>
                  <span>•</span>
                  <span>Category: {course.category}</span>
                </div>
              </div>

              {/* Match Reasons */}
              <div className="space-y-1.5 pt-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-600">
                  Why this course fits you
                </div>
                <div className="space-y-1">
                  {course.reasons.map((reason, rIdx) => (
                    <div key={rIdx} className="flex items-start gap-1.5 text-xs text-zinc-700">
                      <CheckCircle className="h-3.5 w-3.5 text-indigo-600 shrink-0 mt-0.5" />
                      <span className="leading-tight">{reason}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between pt-2 border-t border-zinc-100 text-[11px] text-zinc-500">
                <span className="font-mono">Recommendation #{idx + 1}</span>
                <span className="inline-flex items-center gap-1 text-indigo-600 font-semibold group-hover:underline">
                  <Layers className="h-3.5 w-3.5" />
                  <span>Curriculum Match</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Accessible Table View */
        <div className="overflow-x-auto rounded-2xl border border-zinc-200">
          <table className="w-full text-left text-xs text-zinc-700">
            <thead className="bg-zinc-50 border-b border-zinc-200 font-semibold text-zinc-900">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Course / Degree</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Track</th>
                <th className="px-4 py-3">Fit %</th>
                <th className="px-4 py-3">Key Match Insight</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/60 bg-white">
              {displayedCourses.map((c, i) => (
                <tr key={c.id || i} className="hover:bg-zinc-50/70 transition-colors">
                  <td className="px-4 py-3 font-mono text-zinc-500">{i + 1}</td>
                  <td className="px-4 py-3 font-bold text-zinc-950">{c.name}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-700">
                      {c.category}
                    </span>
                  </td>
                  <td className="px-4 py-3 capitalize">{c.track}</td>
                  <td className="px-4 py-3 font-bold text-emerald-700">{c.fitPercent}%</td>
                  <td className="px-4 py-3 text-zinc-600 leading-snug">{c.reasons[0] || 'High aptitude & interest match'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

