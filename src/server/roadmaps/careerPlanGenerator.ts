import {
  ConsultantPlanInputData,
  MilestoneTypeValue,
  POST_DEGREE_TRACK_LABELS,
  STUDY_GEOGRAPHY_LABELS,
} from '@/lib/roadmaps/careerPlanSchema';
import { inferEffectiveEducationLevel, resolveAssessmentLevel } from '@/lib/auth/signupSchema';
import { ReportPayload } from '@/server/scoring/service';

export interface GeneratorStudentContext {
  name?: string | null;
  educationLevel?: string | null;
  currentClass?: number | null;
  level?: string | null;
}

export interface GeneratorProfileContext {
  board?: string | null;
  stream?: string | null;
  marksPercent?: number | null;
  pgDegree?: string | null;
  pgSpecialisation?: string | null;
  preferredCities?: string[];
  relocate?: boolean;
  budgetBand?: string | null;
  budgetAmount?: number | null;
  loanOpenness?: boolean;
  interests?: string[];
}

export interface GeneratedMilestoneItem {
  yearNumber: number;
  stageLabel: string;
  type: MilestoneTypeValue;
  title: string;
  description: string;
  expectedOutcome: string;
  estimatedCostBand: string;
  deadline: string;
  status: 'pending';
}

export interface GeneratedCareerPlanDraft {
  planType: 'primary' | 'backup';
  horizonYears: 10;
  title: string;
  visionSummary: string;
  intakeSnapshot: Record<string, unknown>;
  milestones: GeneratedMilestoneItem[];
}

function yearDeadlineIso(baseYear: number, offsetYears: number, monthDay = '06-15'): string {
  return `${baseYear + Math.max(0, offsetYears - 1)}-${monthDay}`;
}

function pickWeakestAptitudeAdvice(scores?: { logical: number; verbal: number; spatial: number } | null): string | null {
  if (!scores) return null;
  const entries: Array<{ key: string; label: string; val: number }> = [
    { key: 'logical', label: 'Logical & Quantitative Reasoning', val: scores.logical },
    { key: 'verbal', label: 'Verbal & Communication Clarity', val: scores.verbal },
    { key: 'spatial', label: 'Spatial & Analytical Problem-Solving', val: scores.spatial },
  ];
  entries.sort((a, b) => a.val - b.val);
  const lowest = entries[0];
  if (!lowest || lowest.val >= 75) return null;
  return `Build weekly practice in ${lowest.label} (currently ${lowest.val}%)`;
}

function buildPlanMilestonesForCareer(params: {
  planType: 'primary' | 'backup';
  careerName: string;
  courseName: string;
  collegeNames: string[];
  student: GeneratorStudentContext;
  profile: GeneratorProfileContext;
  report: ReportPayload | null;
  consultantInput: ConsultantPlanInputData;
  baseYear: number;
}): GeneratedCareerPlanDraft {
  const {
    planType,
    careerName,
    courseName,
    collegeNames,
    student,
    profile,
    report,
    consultantInput,
    baseYear,
  } = params;

  const track = resolveAssessmentLevel({
    educationLevel: student.educationLevel,
    level: student.level,
  });
  const effectiveEdu = inferEffectiveEducationLevel({
    educationLevel: student.educationLevel,
    level: track,
    currentClass: student.currentClass,
  });
  const cls = student.currentClass ?? (track === 'UG' ? 12 : 2);

  const citiesText =
    profile.preferredCities && profile.preferredCities.length > 0
      ? profile.preferredCities.slice(0, 3).join(', ')
      : profile.relocate
        ? 'Pan-India Tier-1 Hubs'
        : 'Local Metro Colleges';

  const budgetBand =
    profile.budgetBand ||
    (profile.budgetAmount ? `₹${(profile.budgetAmount / 100000).toFixed(1)}L/yr` : 'Balanced Fee');
  const loanNote = profile.loanOpenness
    ? 'Education loan & merit scholarship options can extend Tier-1 choices.'
    : 'Strictly prioritize scholarships & public institutions within budget cap.';

  const examsList =
    consultantInput.targetExams.length > 0
      ? consultantInput.targetExams.join(', ')
      : track === 'UG'
        ? 'CUET / State & Institutional Entrances'
        : consultantInput.postDegreeTrack === 'pg'
          ? 'GATE / CAT / GRE'
          : 'Campus & Portfolio Assessments';

  const skillGapText =
    consultantInput.skillGaps.length > 0
      ? consultantInput.skillGaps.join(', ')
      : pickWeakestAptitudeAdvice(report?.aptitudeScores) ||
        'Core analytical problem-solving, communication, and real-world project execution';

  const collegePreview =
    collegeNames.length > 0 ? collegeNames.slice(0, 3).join(', ') : `Top ${citiesText} institutions`;

  const geoLabel = STUDY_GEOGRAPHY_LABELS[consultantInput.studyGeography];
  const postGradLabel = POST_DEGREE_TRACK_LABELS[consultantInput.postDegreeTrack];

  const milestones: GeneratedMilestoneItem[] = [];

  if (effectiveEdu === 'School' || track === 'UG') {
    const isPre11th = cls <= 10;
    const yearsTo12thEnd = Math.max(1, 12 - cls + 1);
    const ugStartYear = Math.min(6, yearsTo12thEnd + 1);
    const ugMidYear = Math.min(8, ugStartYear + 1);
    const ugGradYear = Math.min(9, ugStartYear + 3);
    const postGradYear1 = Math.min(9, ugGradYear + 1);

    // Phase 1: School & Exam Readiness
    milestones.push({
      yearNumber: 1,
      stageLabel: isPre11th
        ? `Years 1–${yearsTo12thEnd}: School Foundation & Stream Alignment`
        : 'Years 1–2: Board Mastery & Entrance Prep',
      type: 'prep',
      title: isPre11th
        ? `Excel in Class ${cls}–10 & Lock ${profile.stream && profile.stream !== 'Undecided' ? profile.stream : 'Target'} Stream`
        : `Board Exam Excellence (${profile.board || 'Board'} ${profile.stream || 'Stream'})`,
      description: `Maintain strong conceptual scores (${profile.marksPercent != null ? `current baseline ${profile.marksPercent}%` : 'target 80%+'}). Skill focus: ${skillGapText}.`,
      expectedOutcome: 'Academic eligibility secured with verified class marklists.',
      estimatedCostBand: 'School Tuition',
      deadline: yearDeadlineIso(baseYear, 1, '09-30'),
      status: 'pending',
    });

    milestones.push({
      yearNumber: Math.min(3, yearsTo12thEnd),
      stageLabel: `Year ${Math.min(3, yearsTo12thEnd)}: Entrance Exams & Shortlisting`,
      type: 'exam',
      title: `Appear for ${examsList}`,
      description: `Complete mock tests, document verification (marklists & ID), and shortlist ${collegePreview} (${citiesText}). ${loanNote}`,
      expectedOutcome: `Competitive score in ${examsList} & applications submitted.`,
      estimatedCostBand: '₹5k–₹25k Prep & Forms',
      deadline: yearDeadlineIso(baseYear, Math.min(3, yearsTo12thEnd), '04-15'),
      status: 'pending',
    });

    // Phase 2: Undergraduate Degree
    milestones.push({
      yearNumber: ugStartYear,
      stageLabel: `Years ${ugStartYear}–${ugGradYear}: Undergraduate Program`,
      type: 'degree',
      title: `Enroll in ${courseName} (${geoLabel})`,
      description: `Finalize Safe/Target/Reach admit in ${citiesText} within ${budgetBand}. Keep uploaded semester marklists clean with 7.5+ CGPA.`,
      expectedOutcome: `Admitted to ${courseName} aligned with ${careerName}.`,
      estimatedCostBand: budgetBand,
      deadline: yearDeadlineIso(baseYear, ugStartYear, '07-15'),
      status: 'pending',
    });

    milestones.push({
      yearNumber: ugMidYear,
      stageLabel: `Years ${ugMidYear}–${ugGradYear}: Applied Skills & Internships`,
      type: 'internship',
      title: `Complete 2+ Projects & Industry Internships for ${careerName}`,
      description: `Build domain portfolio addressing: ${skillGapText}. Network with mentors and target summer internships in ${citiesText}.`,
      expectedOutcome: 'Verified internship certificates & capstone portfolio.',
      estimatedCostBand: '₹0–₹30k Certifications',
      deadline: yearDeadlineIso(baseYear, ugMidYear, '12-15'),
      status: 'pending',
    });

    // Phase 3: Transition after Graduation
    milestones.push({
      yearNumber: Math.max(postGradYear1, 6),
      stageLabel: `Years ${Math.max(postGradYear1, 6)}–8: Early Career / Specialization`,
      type: consultantInput.postDegreeTrack === 'pg' || consultantInput.postDegreeTrack === 'research' ? 'pg_prep' : 'job',
      title:
        consultantInput.postDegreeTrack === 'pg'
          ? `Secure Postgraduate Admit / Specialization (${geoLabel})`
          : `Launch ${careerName} Role (${postGradLabel})`,
      description:
        consultantInput.postDegreeTrack === 'pg'
          ? `Leverage UG CGPA & entrance prep for M.Tech/MS/MBA specialization linked to ${careerName}.`
          : `Convert final-year placement or off-campus portfolio into full-time role in ${careerName}.`,
      expectedOutcome: `Established first career milestone toward ${careerName}.`,
      estimatedCostBand: consultantInput.postDegreeTrack === 'pg' ? 'PG Budget / Scholarship' : 'Income Generating',
      deadline: yearDeadlineIso(baseYear, Math.max(postGradYear1, 6), '06-30'),
      status: 'pending',
    });

    // Phase 4: Years 8-10 Growth & Mastery
    milestones.push({
      yearNumber: 9,
      stageLabel: 'Years 8–10: Career Acceleration & Senior Trajectory',
      type: 'job',
      title: `Advance to Specialist / Lead Level in ${careerName}`,
      description: `Combine 2–4 years of execution experience, leadership, and domain authority${
        consultantInput.familyConstraints ? ` while respecting: ${consultantInput.familyConstraints}` : ''
      }.`,
      expectedOutcome: `Sustainable, values-aligned mid-career position in ${careerName}.`,
      estimatedCostBand: 'Career Growth / Self-Funded',
      deadline: yearDeadlineIso(baseYear, 9, '10-01'),
      status: 'pending',
    });
  } else {
    // UG Student (Years 1-4 in College) -> PG / Career Horizon
    const ugYearsLeft = Math.max(1, 4 - cls + 1);
    const transitionYear = Math.min(5, ugYearsLeft + 1);
    const midCareerStart = Math.min(7, transitionYear + 2);

    milestones.push({
      yearNumber: 1,
      stageLabel: `Years 1–${ugYearsLeft}: Complete ${student.educationLevel === 'UG' ? `${profile.pgDegree || 'UG'} Year ${cls}` : 'Current Degree'} Strongly`,
      type: 'degree',
      title: `Strengthen ${profile.pgDegree || courseName} CGPA & Address Skill Gaps`,
      description: `Track semester-wise/year-wise marks cleanly${profile.pgSpecialisation ? ` (${profile.pgSpecialisation})` : ''}. Priority focus: ${skillGapText}.`,
      expectedOutcome: 'Zero backlogs, strong CGPA, and updated marklist dossier.',
      estimatedCostBand: budgetBand,
      deadline: yearDeadlineIso(baseYear, 1, '11-15'),
      status: 'pending',
    });

    milestones.push({
      yearNumber: Math.min(2, ugYearsLeft),
      stageLabel: `Years 1–${ugYearsLeft}: Applied Projects & Internships`,
      type: 'internship',
      title: `Industry Internship & Capstone Portfolio for ${careerName}`,
      description: `Secure structured internship in ${citiesText} and validate fit with RIASEC (${report?.riasecCode || 'Profile'}) and career values.`,
      expectedOutcome: 'Practical proof-of-work and pre-placement / LOR readiness.',
      estimatedCostBand: '₹0–₹25k Prep',
      deadline: yearDeadlineIso(baseYear, Math.min(2, ugYearsLeft), '05-30'),
      status: 'pending',
    });

    milestones.push({
      yearNumber: transitionYear,
      stageLabel: `Years ${transitionYear}–${transitionYear + 1}: Graduation Transition (${postGradLabel})`,
      type: consultantInput.postDegreeTrack === 'job' ? 'job' : 'pg_prep',
      title:
        consultantInput.postDegreeTrack === 'job'
          ? `Campus & Off-Campus Placement as ${careerName}`
          : `Crack ${examsList} & Finalize ${postGradLabel}`,
      description: `Apply across shortlisted Tier-1 options (${geoLabel}). ${loanNote}`,
      expectedOutcome: `Post-UG path locked (${postGradLabel}) for ${careerName}.`,
      estimatedCostBand:
        consultantInput.postDegreeTrack === 'job' ? 'Income Generating' : budgetBand,
      deadline: yearDeadlineIso(baseYear, transitionYear, '04-30'),
      status: 'pending',
    });

    milestones.push({
      yearNumber: midCareerStart,
      stageLabel: `Years ${midCareerStart}–8: Domain Deepening & Cross-Functional Impact`,
      type: 'skill',
      title: `Specialize in High-Growth Track within ${careerName}`,
      description: `Move from execution to system/strategy ownership, earn recognized industry credentials, and build professional network.`,
      expectedOutcome: `Recognized specialist delivering measurable outcomes in ${careerName}.`,
      estimatedCostBand: 'Self-Funded / Employer Sponsored',
      deadline: yearDeadlineIso(baseYear, midCareerStart, '08-15'),
      status: 'pending',
    });

    milestones.push({
      yearNumber: 10,
      stageLabel: 'Years 9–10: Long-Term Leadership & Autonomy',
      type: 'job',
      title: `Reach Senior / Lead / Venture Role in ${careerName}`,
      description: `${
        consultantInput.consultantSummary
          ? `Aligned with counselor guidance: ${consultantInput.consultantSummary}`
          : `Lead teams, mentor early-career peers, and achieve 10-year career vision in ${careerName}.`
      }`,
      expectedOutcome: `10-year milestone achieved: independent leadership in ${careerName}.`,
      estimatedCostBand: 'Senior Compensation',
      deadline: yearDeadlineIso(baseYear, 10, '06-30'),
      status: 'pending',
    });
  }

  const normalizedName = student.name?.trim() || 'Student';
  const titlePrefix = planType === 'primary' ? '10-Year Primary Career Plan' : '10-Year Backup Career Plan';

  return {
    planType,
    horizonYears: 10,
    title: `${titlePrefix}: ${careerName}`,
    visionSummary:
      consultantInput.consultantSummary?.trim() ||
      `10-year roadmap guiding ${normalizedName} from ${
        effectiveEdu === 'School'
          ? `Class ${cls}`
          : `${profile.pgDegree || 'UG'} Year ${cls}`
      } toward ${careerName} via ${courseName} (${geoLabel} · ${postGradLabel}).`,
    intakeSnapshot: {
      educationLevel: effectiveEdu,
      currentClass: cls,
      track,
      marksPercent: profile.marksPercent ?? null,
      budgetBand,
      preferredCities: profile.preferredCities ?? [],
      riasecCode: report?.riasecCode ?? null,
      consultantInput,
    },
    milestones,
  };
}

/**
 * Builds deterministic Primary + Backup 10-Year Career Plan drafts combining:
 * 1) Student Profile Intake
 * 2) Psychometric Report & Matched Courses/Colleges
 * 3) Consultant Discovery Additional Details
 */
export function generateTenYearCareerPlanDrafts(params: {
  student: GeneratorStudentContext;
  profile: GeneratorProfileContext;
  report: ReportPayload | null;
  consultantInput: ConsultantPlanInputData;
  baseYear?: number;
}): {
  primary: GeneratedCareerPlanDraft;
  backup: GeneratedCareerPlanDraft;
} {
  const { student, profile, report, consultantInput } = params;
  const baseYear = params.baseYear ?? new Date().getFullYear();

  const primaryCourse =
    report?.courses?.primary?.[0]?.name ||
    profile.pgDegree ||
    (resolveAssessmentLevel(student) === 'UG' ? 'B.Tech / B.Sc Honors' : 'M.Tech / MBA / MS');
  const backupCourse =
    report?.courses?.alternative?.[0]?.name ||
    report?.courses?.backup?.[0]?.name ||
    'Interdisciplinary Honors / Management Track';

  const collegePool = [
    ...(report?.colleges?.target || []),
    ...(report?.colleges?.safe || []),
  ].map((c) => `${c.name} (${c.city})`);

  const backupCareer =
    consultantInput.backupCareer?.trim() ||
    report?.careers?.[1]?.title ||
    `${consultantInput.targetCareer} (Applied Analytics & Operations Track)`;

  const primary = buildPlanMilestonesForCareer({
    planType: 'primary',
    careerName: consultantInput.targetCareer,
    courseName: primaryCourse,
    collegeNames: collegePool,
    student,
    profile,
    report,
    consultantInput,
    baseYear,
  });

  const backup = buildPlanMilestonesForCareer({
    planType: 'backup',
    careerName: backupCareer,
    courseName: backupCourse,
    collegeNames: collegePool.slice().reverse(),
    student,
    profile,
    report,
    consultantInput,
    baseYear,
  });

  return { primary, backup };
}
