import { PDFDocument, PDFFont, PDFPage, RGB, StandardFonts, rgb } from 'pdf-lib';
import { ReportPayload } from '@/server/scoring/service';
import {
  APTITUDE_SUBTYPES,
  PERSONALITY_SPECTRUMS,
  RIASEC_TYPES,
  RiasecLetter,
  SpectrumKey,
} from '@/config/scoring';
import { FEATURES } from '@/config/features';
import {
  MarklistMeta,
  TermMarkEntry,
  TermMarksType,
  formatEducationSummary,
  formatTermMarksSummary,
} from '@/lib/auth/signupSchema';

export interface PdfStudentInfo {
  name: string | null;
  phone: string;
  plan: string;
  level: string | null;
  dob: string | null;
  place: string | null;
  registeringAs: string | null;
  educationLevel: string | null;
  currentClass: number | null;
  course?: string | null;
  board?: string | null;
  stream?: string | null;
  marksPercent?: number | null;
  pgSpecialisation?: string | null;
  pgGradYear?: number | null;
  pgCgpaOrPercent?: string | null;
  termMarksType?: TermMarksType | null;
  termMarks?: TermMarkEntry[];
  marklists?: MarklistMeta[];
  interests?: string[];
  preferredCities?: string[];
}

import {
  POST_DEGREE_TRACK_LABELS,
  PostDegreeTrack,
  STUDY_GEOGRAPHY_LABELS,
  StudyGeography,
} from '@/lib/roadmaps/careerPlanSchema';

export interface PdfRoadmapMilestone {
  title: string;
  type: string;
  deadline: string;
  status: string;
  description?: string | null;
  yearNumber?: number | null;
  stageLabel?: string | null;
  expectedOutcome?: string | null;
  estimatedCostBand?: string | null;
}

export interface PdfCareerPlanStrategy {
  primaryTitle?: string | null;
  primaryVision?: string | null;
  backupTitle?: string | null;
  backupVision?: string | null;
  targetCareer?: string | null;
  backupCareer?: string | null;
  studyGeography?: string | null;
  postDegreeTrack?: string | null;
  targetExams?: string[];
  skillGaps?: string[];
  consultantSummary?: string | null;
}

export interface PdfNote {
  body: string;
  createdAt: string;
  visibility: string;
}

export interface BuildReportPdfInput {
  student: PdfStudentInfo;
  report: ReportPayload;
  primaryRoadmap?: PdfRoadmapMilestone[];
  backupRoadmap?: PdfRoadmapMilestone[];
  sharedNotes?: PdfNote[];
  careerPlanStrategy?: PdfCareerPlanStrategy | null;
}

const COLORS = {
  indigo: rgb(0.26, 0.22, 0.79), // #4338ca
  indigoLight: rgb(0.93, 0.95, 1.0),
  slate950: rgb(0.06, 0.09, 0.16),
  slate700: rgb(0.28, 0.33, 0.41),
  slate500: rgb(0.45, 0.50, 0.58),
  border: rgb(0.86, 0.88, 0.92),
  bgSoft: rgb(0.97, 0.98, 0.99),
  emerald: rgb(0.02, 0.59, 0.41),
  white: rgb(1, 1, 1),
  trackBg: rgb(0.91, 0.93, 0.96),
};

/**
 * Strips/transliterates characters unsupported by PDF WinAnsi StandardFonts
 * so PDF generation never fails on Rupee symbols, dashes, or non-ASCII glyphs.
 */
export function sanitizePdfText(input: string | null | undefined): string {
  if (!input) return '';
  return input
    .replace(/₹/g, 'Rs. ')
    .replace(/[•·]/g, '-')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (font.widthOfTextAtSize(word, fontSize) <= maxWidth) {
        current = word;
      } else {
        // Hard break very long tokens (e.g., URLs/IDs)
        let chunk = '';
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, fontSize) > maxWidth) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

class PdfCursor {
  doc: PDFDocument;
  page: PDFPage;
  y: number;
  width = 595.28; // A4 width pt
  height = 841.89; // A4 height pt
  margin = 42;
  regular: PDFFont;
  bold: PDFFont;

  constructor(doc: PDFDocument, regular: PDFFont, bold: PDFFont) {
    this.doc = doc;
    this.regular = regular;
    this.bold = bold;
    this.page = doc.addPage([this.width, this.height]);
    this.y = this.height - this.margin;
  }

  get contentWidth(): number {
    return this.width - this.margin * 2;
  }

  ensureSpace(requiredHeight: number) {
    if (this.y - requiredHeight < this.margin + 24) {
      this.page = this.doc.addPage([this.width, this.height]);
      this.y = this.height - this.margin;
    }
  }

  drawSectionTitle(title: string) {
    this.ensureSpace(34);
    this.y -= 8;
    this.page.drawText(sanitizePdfText(title), {
      x: this.margin,
      y: this.y,
      size: 12.5,
      font: this.bold,
      color: COLORS.indigo,
    });
    this.y -= 6;
    this.page.drawLine({
      start: { x: this.margin, y: this.y },
      end: { x: this.width - this.margin, y: this.y },
      thickness: 1,
      color: COLORS.border,
    });
    this.y -= 14;
  }

  drawParagraph(
    text: string,
    opts?: { size?: number; font?: PDFFont; color?: RGB; indent?: number; lineHeight?: number }
  ) {
    const size = opts?.size ?? 9.5;
    const font = opts?.font ?? this.regular;
    const color = opts?.color ?? COLORS.slate700;
    const indent = opts?.indent ?? 0;
    const lineHeight = opts?.lineHeight ?? size + 4;
    const lines = wrapText(text, font, size, this.contentWidth - indent);

    for (const line of lines) {
      this.ensureSpace(lineHeight + 4);
      this.page.drawText(line, {
        x: this.margin + indent,
        y: this.y,
        size,
        font,
        color,
      });
      this.y -= lineHeight;
    }
  }

  drawKeyValueRow(label: string, value: string) {
    this.ensureSpace(16);
    this.page.drawText(sanitizePdfText(label), {
      x: this.margin,
      y: this.y,
      size: 9,
      font: this.bold,
      color: COLORS.slate500,
    });
    const valueLines = wrapText(value, this.regular, 9.5, this.contentWidth - 135);
    let first = true;
    for (const line of valueLines) {
      if (!first) this.ensureSpace(14);
      this.page.drawText(line, {
        x: this.margin + 135,
        y: this.y,
        size: 9.5,
        font: this.regular,
        color: COLORS.slate950,
      });
      this.y -= 14;
      first = false;
    }
    if (valueLines.length === 0) this.y -= 14;
  }

  drawScoreBar(label: string, percent: number, rightText?: string, barColor: RGB = COLORS.indigo) {
    this.ensureSpace(22);
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    const labelText = sanitizePdfText(label);
    const scoreText = sanitizePdfText(rightText ?? `${clamped}%`);

    this.page.drawText(labelText, {
      x: this.margin,
      y: this.y,
      size: 9.5,
      font: this.bold,
      color: COLORS.slate950,
    });

    const rightW = this.bold.widthOfTextAtSize(scoreText, 9.5);
    this.page.drawText(scoreText, {
      x: this.width - this.margin - rightW,
      y: this.y,
      size: 9.5,
      font: this.bold,
      color: barColor,
    });

    this.y -= 9;
    const barW = this.contentWidth;
    this.page.drawRectangle({
      x: this.margin,
      y: this.y,
      width: barW,
      height: 5.5,
      color: COLORS.trackBg,
    });
    if (clamped > 0) {
      this.page.drawRectangle({
        x: this.margin,
        y: this.y,
        width: (barW * clamped) / 100,
        height: 5.5,
        color: barColor,
      });
    }
    this.y -= 13;
  }
}

function formatIsoDate(iso: string | null | undefined): string {
  if (!iso) return 'N/A';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

/**
 * Builds a multi-page A4 CareerChecks Final Assessment Report PDF.
 * Respects server-side gating: locked sections (`null` in ReportPayload) are omitted automatically.
 */
export async function generateFinalReportPdf(input: BuildReportPdfInput): Promise<Uint8Array> {
  const {
    student,
    report,
    primaryRoadmap = [],
    backupRoadmap = [],
    sharedNotes = [],
    careerPlanStrategy = null,
  } = input;

  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const cursor = new PdfCursor(doc, regular, bold);
  const page = cursor.page;

  // Top Header Banner
  const bannerHeight = 84;
  page.drawRectangle({
    x: 0,
    y: cursor.height - bannerHeight,
    width: cursor.width,
    height: bannerHeight,
    color: COLORS.indigo,
  });

  page.drawText('CAREERCHECKS - FINAL ASSESSMENT REPORT', {
    x: cursor.margin,
    y: cursor.height - 30,
    size: 15,
    font: bold,
    color: COLORS.white,
  });

  const planLabel = report.plan === 'paid' ? 'Career Plan (Full Report)' : 'Free Discovery Summary';
  const subtitle = `${sanitizePdfText(student.name || 'Student')}  |  ${planLabel}  |  Generated ${formatIsoDate(report.createdAt)}`;
  page.drawText(subtitle, {
    x: cursor.margin,
    y: cursor.height - 50,
    size: 9.5,
    font: regular,
    color: COLORS.indigoLight,
  });

  const codePill = `Holland Code: ${sanitizePdfText(report.riasecCode)}`;
  page.drawText(codePill, {
    x: cursor.margin,
    y: cursor.height - 67,
    size: 10,
    font: bold,
    color: COLORS.white,
  });

  cursor.y = cursor.height - bannerHeight - 22;

  // 1. Student Profile Summary
  cursor.drawSectionTitle('1. Student Profile');
  cursor.drawKeyValueRow('Student Name', student.name || 'Student');
  cursor.drawKeyValueRow('Mobile Number', student.phone);
  if (student.registeringAs) {
    cursor.drawKeyValueRow(
      'Registered As',
      student.registeringAs === 'parent' ? 'Parent' : 'Student'
    );
  }
  const eduSummary = formatEducationSummary({
    educationLevel: student.educationLevel,
    currentClass: student.currentClass,
    course: student.course,
    level: student.level,
  });
  cursor.drawKeyValueRow('Education Stage', eduSummary || student.level || 'UG');
  if (student.place) cursor.drawKeyValueRow('Place', student.place);
  if (student.dob) cursor.drawKeyValueRow('Date of Birth', student.dob);
  if (student.board || student.stream) {
    cursor.drawKeyValueRow(
      'Academic Stream',
      `${student.board || ''}${student.board && student.stream ? ' - ' : ''}${student.stream || ''}${student.marksPercent != null ? ` (${student.marksPercent}%)` : ''}`
    );
  } else if (student.course || student.pgSpecialisation || student.pgCgpaOrPercent) {
    const ugDetail = [
      student.course || null,
      student.pgSpecialisation || null,
      student.pgGradYear ? `Batch ${student.pgGradYear}` : null,
      student.pgCgpaOrPercent || (student.marksPercent != null ? `${student.marksPercent}%` : null),
    ]
      .filter(Boolean)
      .join(' · ');
    if (ugDetail) {
      cursor.drawKeyValueRow('UG Academics', ugDetail);
    }
  } else if (student.marksPercent != null) {
    cursor.drawKeyValueRow('Marks %', `${student.marksPercent}%`);
  }
  const termMarksSummary = formatTermMarksSummary(student.termMarks);
  if (termMarksSummary) {
    const termHeading =
      student.termMarksType === 'year'
        ? 'Year-wise Marks'
        : student.termMarksType === 'semester'
          ? 'Semester-wise Marks'
          : 'Class-wise Marks';
    cursor.drawKeyValueRow(termHeading, termMarksSummary);
  }
  if (student.marklists && student.marklists.length > 0) {
    const marklistNames = student.marklists
      .map((m) =>
        m.marklistName && m.fileName && m.marklistName !== m.fileName
          ? `${m.marklistName} (${m.fileName})`
          : m.marklistName || m.fileName
      )
      .join(', ');
    cursor.drawKeyValueRow('Marklist Files', marklistNames);
  }
  if (student.interests && student.interests.length > 0) {
    cursor.drawKeyValueRow('Stated Interests', student.interests.join(', '));
  }
  if (student.preferredCities && student.preferredCities.length > 0) {
    cursor.drawKeyValueRow('Preferred Cities', student.preferredCities.join(', '));
  }

  // 2. Interests Profile (RIASEC)
  cursor.drawSectionTitle(`2. Interests Profile (Holland Code: ${report.riasecCode})`);
  cursor.drawParagraph(report.headlineInsight, {
    size: 10,
    color: COLORS.slate950,
  });
  cursor.y -= 6;

  const letters: RiasecLetter[] = ['R', 'I', 'A', 'S', 'E', 'C'];
  for (const letter of letters) {
    const meta = RIASEC_TYPES[letter];
    const score = report.radarScores?.[letter] ?? 0;
    cursor.drawScoreBar(`${meta.name} (${letter})`, score, `${Math.round(score)} / 100`);
  }

  // 3. Aptitude Sub-Scores
  cursor.drawSectionTitle('3. Aptitude Profile');
  cursor.drawScoreBar('Overall Aptitude Score', report.aptitudeScores.overall);
  const aptKeys = ['logical', 'verbal', 'spatial'] as const;
  for (const key of aptKeys) {
    const meta = APTITUDE_SUBTYPES[key];
    cursor.drawScoreBar(meta.name, report.aptitudeScores[key]);
  }

  // 4. Personality Spectrums & Career Values (Unlocked only)
  if (report.personalitySpectrums) {
    cursor.drawSectionTitle('4. Personality Spectrums & Career Values');
    cursor.drawParagraph(
      'Personality styles are balanced preferences rather than good or bad traits.',
      { size: 8.5, color: COLORS.slate500 }
    );
    cursor.y -= 4;

    const specKeys = Object.keys(PERSONALITY_SPECTRUMS) as SpectrumKey[];
    for (const key of specKeys) {
      const meta = PERSONALITY_SPECTRUMS[key];
      const val = report.personalitySpectrums[key] ?? 50;
      cursor.drawScoreBar(
        `${meta.leftLabel}  <-->  ${meta.rightLabel}`,
        val,
        `${Math.round(val)} / 100`,
        COLORS.slate700
      );
    }

    if (report.topValues && report.topValues.length > 0) {
      cursor.y -= 2;
      cursor.drawParagraph(`Top Work Values: ${report.topValues.join(', ')}`, {
        size: 9.5,
        font: bold,
        color: COLORS.slate950,
      });
    }
  }

  // 5. Recommended Career Matches (Unlocked only)
  if (report.careers && report.careers.length > 0) {
    cursor.drawSectionTitle('5. Recommended Career Pathways');
    for (let i = 0; i < report.careers.length; i++) {
      const c = report.careers[i];
      cursor.ensureSpace(44);
      cursor.drawParagraph(`${i + 1}. ${c.title} (${c.cluster}) - ${Math.round(c.fitPercent)}% Fit`, {
        size: 10,
        font: bold,
        color: COLORS.slate950,
      });
      if (c.reasons && c.reasons.length > 0) {
        cursor.drawParagraph(`Why it fits: ${c.reasons.join(' ')}`, {
          size: 8.8,
          color: COLORS.slate700,
          indent: 12,
        });
      }
      cursor.y -= 4;
    }
  }

  // 6. Suggested Degree Courses (Unlocked only)
  if (report.courses) {
    const tracks = [
      { label: 'Primary Fit Courses', items: report.courses.primary },
      { label: 'Strong Alternative Courses', items: report.courses.alternative },
      { label: 'Safe Backup Courses', items: report.courses.backup },
    ].filter((t) => t.items && t.items.length > 0);

    if (tracks.length > 0) {
      cursor.drawSectionTitle('6. Suggested Degree Programs');
      for (const track of tracks) {
        cursor.drawParagraph(track.label, { size: 9.5, font: bold, color: COLORS.indigo });
        for (const item of track.items) {
          cursor.drawParagraph(
            `- ${item.name} (${item.category}) - ${Math.round(item.fitPercent)}% Fit${item.reasons?.length ? `: ${item.reasons.join(' ')}` : ''}`,
            { size: 8.8, color: COLORS.slate700, indent: 10 }
          );
        }
        cursor.y -= 4;
      }
    }
  }

  // 7. Colleges (when enabled and present)
  if (FEATURES.SHOW_COLLEGES_ON_REPORT && report.colleges) {
    const groups = [
      { label: 'Safe Colleges', items: report.colleges.safe },
      { label: 'Target Colleges', items: report.colleges.target },
      { label: 'Reach Colleges', items: report.colleges.reach },
    ].filter((g) => g.items && g.items.length > 0);

    if (groups.length > 0) {
      cursor.drawSectionTitle('7. Curated College Shortlist');
      for (const group of groups) {
        cursor.drawParagraph(group.label, { size: 9.5, font: bold, color: COLORS.indigo });
        for (const col of group.items) {
          cursor.drawParagraph(
            `- ${col.name} (${col.city}, ${col.type}${col.cutoffPercent != null ? `, Cutoff ${col.cutoffPercent}%` : ''})`,
            { size: 8.8, color: COLORS.slate700, indent: 10 }
          );
        }
        cursor.y -= 4;
      }
    }
  }

  // 8. 10-Year Career Plan & Counselor Guidance
  const renderMilestoneGroup = (
    heading: string,
    vision: string | null | undefined,
    items: PdfRoadmapMilestone[]
  ) => {
    cursor.drawParagraph(heading, { size: 9.8, font: bold, color: COLORS.indigo });
    if (vision) {
      cursor.drawParagraph(vision, { size: 8.8, color: COLORS.slate700, indent: 8 });
    }
    items.forEach((m, idx) => {
      const yearPrefix = m.yearNumber ? `Year ${m.yearNumber}` : `#${idx + 1}`;
      const stagePart = m.stageLabel ? ` (${m.stageLabel})` : '';
      cursor.drawParagraph(
        `${yearPrefix}${stagePart}: ${m.title} [${m.type.toUpperCase()} - ${m.status}] (Due: ${formatIsoDate(m.deadline)})`,
        { size: 9, font: bold, color: COLORS.slate950, indent: 8 }
      );
      if (m.description) {
        cursor.drawParagraph(m.description, { size: 8.5, color: COLORS.slate700, indent: 16 });
      }
      if (m.expectedOutcome || m.estimatedCostBand) {
        const metaLine = [
          m.expectedOutcome ? `Outcome: ${m.expectedOutcome}` : null,
          m.estimatedCostBand ? `Est. Cost: ${m.estimatedCostBand}` : null,
        ]
          .filter(Boolean)
          .join(' | ');
        cursor.drawParagraph(metaLine, { size: 8.3, color: COLORS.slate500, indent: 16 });
      }
    });
    cursor.y -= 4;
  };

  if (
    careerPlanStrategy ||
    primaryRoadmap.length > 0 ||
    backupRoadmap.length > 0 ||
    sharedNotes.length > 0
  ) {
    cursor.drawSectionTitle('8. 10-Year Career Plan & Counselor Guidance');

    if (careerPlanStrategy) {
      if (careerPlanStrategy.targetCareer) {
        cursor.drawKeyValueRow('Target Career', careerPlanStrategy.targetCareer);
      }
      if (careerPlanStrategy.backupCareer) {
        cursor.drawKeyValueRow('Backup Career', careerPlanStrategy.backupCareer);
      }
      if (careerPlanStrategy.studyGeography) {
        const geoLabel =
          STUDY_GEOGRAPHY_LABELS[careerPlanStrategy.studyGeography as StudyGeography] ||
          careerPlanStrategy.studyGeography;
        cursor.drawKeyValueRow('Study Geography', geoLabel);
      }
      if (careerPlanStrategy.postDegreeTrack) {
        const trackLabel =
          POST_DEGREE_TRACK_LABELS[careerPlanStrategy.postDegreeTrack as PostDegreeTrack] ||
          careerPlanStrategy.postDegreeTrack;
        cursor.drawKeyValueRow('Post-Degree Track', trackLabel);
      }
      if (careerPlanStrategy.targetExams && careerPlanStrategy.targetExams.length > 0) {
        cursor.drawKeyValueRow('Target Exams', careerPlanStrategy.targetExams.join(', '));
      }
      if (careerPlanStrategy.skillGaps && careerPlanStrategy.skillGaps.length > 0) {
        cursor.drawKeyValueRow('Focus Skill Areas', careerPlanStrategy.skillGaps.join(', '));
      }
      if (careerPlanStrategy.consultantSummary) {
        cursor.drawKeyValueRow('Mentor Strategy', careerPlanStrategy.consultantSummary);
      }
      cursor.y -= 4;
    }

    if (primaryRoadmap.length > 0) {
      renderMilestoneGroup(
        careerPlanStrategy?.primaryTitle || 'Primary 10-Year Career Plan Milestones',
        careerPlanStrategy?.primaryVision,
        primaryRoadmap
      );
    }

    if (backupRoadmap.length > 0) {
      renderMilestoneGroup(
        careerPlanStrategy?.backupTitle || 'Backup 10-Year Career Plan Milestones',
        careerPlanStrategy?.backupVision,
        backupRoadmap
      );
    }

    if (sharedNotes.length > 0) {
      cursor.drawParagraph('Counselor Notes', { size: 9.5, font: bold, color: COLORS.indigo });
      for (const note of sharedNotes) {
        cursor.drawParagraph(`- (${formatIsoDate(note.createdAt)}) ${note.body}`, {
          size: 8.8,
          color: COLORS.slate700,
          indent: 8,
        });
      }
    }
  }

  if (report.isLocked) {
    cursor.drawSectionTitle('Unlock Full Report');
    cursor.drawParagraph(
      'You are viewing the Free Discovery summary. Upgrade to Career Plan to unlock full personality spectrums, matched careers, suggested degree programs, 1-on-1 counselor review, and your personalized action roadmap.',
      { size: 9, color: COLORS.slate700 }
    );
  }

  // Page footer numbers
  const pages = doc.getPages();
  pages.forEach((p, idx) => {
    const footerText = `CareerChecks  |  Confidential Student Report  |  Page ${idx + 1} of ${pages.length}`;
    p.drawText(footerText, {
      x: cursor.margin,
      y: 22,
      size: 8,
      font: regular,
      color: COLORS.slate500,
    });
  });

  return doc.save();
}
