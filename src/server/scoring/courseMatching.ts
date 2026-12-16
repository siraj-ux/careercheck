import { RiasecLetter } from '@/config/scoring';

export interface CourseEntity {
  id: string;
  name: string;
  category: string;
  level?: string | null;
}

export interface CourseMatchingParams {
  level?: 'UG' | 'PG' | string | null;
  stream?: string | null; // 'Science PCM', 'Science PCB', 'PCM + CS', 'PCB + CS', 'Commerce', 'Arts/Humanities', 'Other'
  riasecScores: Record<RiasecLetter, number>;
  aptitudeScores: {
    logical: number;
    verbal: number;
    spatial: number;
    overall: number;
  };
  interests?: string[];
}

export interface MatchedCourse {
  id: string;
  name: string;
  category: string;
  level: string;
  fitPercent: number;
  track: 'primary' | 'alternative' | 'backup';
  reasons: string[];
}

export interface CourseMatchingResult {
  primary: MatchedCourse[];
  alternative: MatchedCourse[];
  backup: MatchedCourse[];
  totalMatched: number;
}

/**
 * Normalizes course category for resilient rule evaluation
 */
function normalizeCategory(category: string): string {
  const cat = (category || '').trim().toUpperCase();
  if (cat.includes('MEDIC') || cat.includes('HEALTH') || cat.includes('NURS') || cat.includes('SURG')) return 'MEDICAL';
  if (cat.includes('ENGIN') || cat.includes('TECH') || cat.includes('MECH') || cat.includes('CIVIL')) return 'ENGINEERING';
  if (cat.includes('BCA') || cat.includes('COMPUT') || cat.includes('SOFTWARE') || cat.includes('IT')) return 'BCA';
  if (cat.includes('BBA') || cat.includes('MANAGE') || cat.includes('BUSINESS') || cat.includes('ADMIN')) return 'BBA';
  if (cat.includes('BCOM') || cat.includes('COMMERCE') || cat.includes('ACCOUNT') || cat.includes('FINANC')) return 'BCOM';
  if (cat.includes('BSC') || cat.includes('SCIENCE') || cat.includes('PHARM') || cat.includes('BIO')) return 'OTHER BSC COURSES';
  return 'OTHER DEGREE COURSES';
}

/**
 * Checks whether a course is strictly or broadly compatible with the student's 12th stream
 */
function isStreamCompatible(courseCategory: string, courseName: string, studentStream?: string | null): boolean {
  if (!studentStream || studentStream === 'Undecided') return true;
  const stream = studentStream.toLowerCase();
  const cat = normalizeCategory(courseCategory);
  const nameLower = courseName.toLowerCase();

  // Science PCMB (Physics, Chemistry, Mathematics, Biology) - eligible for both
  if (stream.includes('pcmb')) {
    return true;
  }

  // Science PCB (Physics, Chemistry, Biology)
  if (stream.includes('pcb') || (stream.includes('science') && stream.includes('bio'))) {
    if (cat === 'ENGINEERING') {
      return nameLower.includes('bio') || nameLower.includes('food') || nameLower.includes('agri');
    }
    if (nameLower.includes('architect') || nameLower.includes('b.arch')) {
      return false;
    }
    return true; // Eligible for Medical, BSc, BCA, BBA, BCom, Other degrees
  }

  // Science PCM / PCM + CS (Physics, Chemistry, Mathematics / Computer Science)
  if (stream.includes('pcm') || (stream.includes('science') && !stream.includes('pcb'))) {
    if (cat === 'MEDICAL') {
      const isClinicalDoctor = nameLower.startsWith('mbbs') || nameLower.startsWith('bds') || nameLower.startsWith('bams') || nameLower.startsWith('bhms');
      if (isClinicalDoctor) return false;
    }
    return true; // Eligible for Engineering, BSc, BCA, BBA, BCom, Architecture, Design
  }

  // Commerce
  if (stream.includes('commerce')) {
    if (cat === 'MEDICAL') return false;
    if (cat === 'ENGINEERING') return false;
    if (nameLower.includes('architect') || nameLower.includes('b.arch')) return false;
    return true; // Eligible for BCom, BBA, BCA, Media, Design, Law
  }

  // Arts / Humanities / Other
  if (stream.includes('arts') || stream.includes('humanities') || stream.includes('other')) {
    if (cat === 'MEDICAL') return false;
    if (cat === 'ENGINEERING') return false;
    if (cat === 'OTHER BSC COURSES' && (nameLower.includes('pharm') || nameLower.includes('bio') || nameLower.includes('micro'))) return false;
    if (nameLower.includes('architect') || nameLower.includes('b.arch')) return false;
    return true; // Eligible for BBA, BCA, Journalism, Multimedia, Design, Social Work
  }

  return true;
}

/**
 * Accurate psychometric & cognitive fit calculator tailored to the specific degree program in the database.
 */
function calculateCourseFit(
  course: CourseEntity,
  params: CourseMatchingParams
): { fitPercent: number; rawScore: number; reasons: string[] } {
  const cat = normalizeCategory(course.category);
  const nameLower = course.name.toLowerCase();
  const riasec = params.riasecScores || { R: 50, I: 50, A: 50, S: 50, E: 50, C: 50 };
  const apt = params.aptitudeScores || { logical: 50, verbal: 50, spatial: 50, overall: 50 };
  const reasons: string[] = [];

  let affinityScore = 50;

  switch (cat) {
    case 'MEDICAL': {
      const isClinical = nameLower.startsWith('mbbs') || nameLower.startsWith('bds') || nameLower.startsWith('bams') || nameLower.startsWith('bhms');
      const isNursing = nameLower.includes('nursing') || nameLower.includes('therapy') || nameLower.includes('audiology');
      
      const iscore = riasec.I || 50;
      const sscore = riasec.S || 50;
      const vscore = apt.verbal || 50;

      const avg = isNursing
        ? Math.round(sscore * 0.50 + iscore * 0.30 + vscore * 0.20)
        : Math.round(iscore * 0.50 + sscore * 0.30 + vscore * 0.20);

      affinityScore = 40 + Math.round((avg / 100) * 55);

      if (iscore >= 60) reasons.push('Strong match for your scientific inquiry and Investigative problem solving.');
      if (sscore >= 60) reasons.push('Aligns with your empathetic, patient-centric human care values (Social dimension).');
      if (vscore >= 60) reasons.push('Well-suited for clinical diagnostic terminology and patient communication.');
      if (isClinical && iscore >= 70) reasons.push('Demonstrates high readiness for competitive medical curriculum.');
      break;
    }

    case 'ENGINEERING': {
      const isSoftwareOrAI =
        nameLower.includes('ai') ||
        nameLower.includes('computer') ||
        nameLower.includes('data') ||
        nameLower.includes('cyber') ||
        nameLower.includes('cse') ||
        nameLower.includes('robotics') ||
        nameLower.includes('information technology');

      const iscore = riasec.I || 50;
      const rscore = riasec.R || 50;
      const lscore = apt.logical || 50;
      const sscore = apt.spatial || 50;

      let avg = 50;
      if (isSoftwareOrAI) {
        avg = Math.round(iscore * 0.40 + lscore * 0.35 + rscore * 0.25);
        if (lscore >= 60) reasons.push('Exceptional fit for your logical deduction and algorithmic problem-solving ability.');
        if (iscore >= 60) reasons.push('Matches your drive to build innovative software architectures and smart systems.');
      } else {
        avg = Math.round(rscore * 0.40 + iscore * 0.30 + Math.round((lscore + sscore) / 2) * 0.30);
        if (rscore >= 60) reasons.push('Directly matches your hands-on, practical engineering drive (Realistic dimension).');
        if (sscore >= 60) reasons.push('Leverages your strong 3D spatial visualization for physical systems.');
      }

      affinityScore = 40 + Math.round((avg / 100) * 55);
      break;
    }

    case 'BCA': {
      const isUIorGame = nameLower.includes('ui') || nameLower.includes('ux') || nameLower.includes('game') || nameLower.includes('ar/vr');
      const iscore = riasec.I || 50;
      const cscore = riasec.C || 50;
      const ascore = riasec.A || 50;
      const lscore = apt.logical || 50;

      const primaryInterest = isUIorGame ? Math.max(iscore, ascore) : iscore;
      const avg = Math.round(primaryInterest * 0.45 + lscore * 0.30 + cscore * 0.25);

      affinityScore = 42 + Math.round((avg / 100) * 53);

      if (lscore >= 60) reasons.push('Directly benefits from your solid logical deduction and structured analytical thinking.');
      if (isUIorGame && ascore >= 60) reasons.push('Excellent bridge between your creative visual eye and digital software development.');
      else reasons.push('High-growth computing program preparing for versatile software engineering careers.');
      break;
    }

    case 'BBA': {
      const escore = riasec.E || 50;
      const sscore = riasec.S || 50;
      const cscore = riasec.C || 50;
      const vscore = apt.verbal || 50;
      const lscore = apt.logical || 50;

      const isAnalyticsOrFintech = nameLower.includes('analytics') || nameLower.includes('data') || nameLower.includes('fintech');
      const cognitiveWeight = isAnalyticsOrFintech ? lscore : vscore;

      const avg = Math.round(escore * 0.45 + cognitiveWeight * 0.30 + (sscore + cscore) / 2 * 0.25);
      affinityScore = 41 + Math.round((avg / 100) * 54);

      if (escore >= 60) reasons.push('Capitalizes on your high Enterprising score: natural leadership, initiative, and drive.');
      if (vscore >= 60) reasons.push('Strong match for business communication, negotiation, and corporate management.');
      if (isAnalyticsOrFintech && lscore >= 60) reasons.push('Blends executive business decision-making with quantitative data intelligence.');
      break;
    }

    case 'BCOM': {
      const cscore = riasec.C || 50;
      const escore = riasec.E || 50;
      const lscore = apt.logical || 50;

      const isProfessional = nameLower.includes('acca') || nameLower.includes('ca');
      const avg = Math.round(cscore * 0.50 + lscore * 0.30 + escore * 0.20);

      affinityScore = 42 + Math.round((avg / 100) * 53);

      if (cscore >= 60) reasons.push('Strong alignment with your Conventional score: meticulous detail, structure, and accuracy.');
      if (isProfessional) {
        reasons.push('Prestigious global professional accounting track with direct international industry recognition.');
      } else {
        reasons.push('Reliable commercial foundation for banking, taxation, and corporate financial management.');
      }
      break;
    }

    case 'OTHER BSC COURSES': {
      const iscore = riasec.I || 50;
      const rscore = riasec.R || 50;
      const sscore = riasec.S || 50;

      const avg = Math.round(iscore * 0.50 + rscore * 0.25 + sscore * 0.25);
      affinityScore = 40 + Math.round((avg / 100) * 55);

      if (iscore >= 60) reasons.push('Strong alignment with scientific research, laboratory inquiry, and bio-molecular study.');
      if (nameLower.includes('pharm')) {
        reasons.push('Direct pharmaceutical science pathway with high healthcare impact and research opportunities.');
      } else {
        reasons.push('Specialized scientific degree preparing for bio-tech, diagnostics, and pharmaceutical industries.');
      }
      break;
    }

    default: {
      const ascore = riasec.A || 50;
      const sscore = riasec.S || 50;
      const escore = riasec.E || 50;
      const sspatial = apt.spatial || 50;
      const vscore = apt.verbal || 50;

      const isDesignOrArch = nameLower.includes('arch') || nameLower.includes('design') || nameLower.includes('fashion') || nameLower.includes('multimedia');
      const isMedia = nameLower.includes('journalism') || nameLower.includes('mass');

      let avg = 50;
      if (isDesignOrArch) {
        avg = Math.round(ascore * 0.50 + sspatial * 0.35 + riasec.R * 0.15);
        if (ascore >= 60) reasons.push('Channels your creative imagination, visual aesthetics, and artistic design eye.');
        if (sspatial >= 60) reasons.push('Backed by your solid 3D spatial visualization and drafting aptitude.');
      } else if (isMedia) {
        avg = Math.round(ascore * 0.40 + vscore * 0.40 + escore * 0.20);
        if (vscore >= 60) reasons.push('Matches your expressive communication, storytelling, and media analysis talent.');
        reasons.push('Dynamic career path spanning broadcasting, digital media, and public communication.');
      } else {
        avg = Math.round(sscore * 0.45 + escore * 0.35 + vscore * 0.20);
        if (sscore >= 60) reasons.push('Meaningful human-service focus supporting community welfare and hospitality management.');
      }

      affinityScore = 40 + Math.round((avg / 100) * 55);
      break;
    }
  }

  // Student declared interest bonus (+10 if course name matches declared interest keywords)
  if (params.interests && params.interests.length > 0) {
    for (const interest of params.interests) {
      if (interest && interest.length >= 3 && nameLower.includes(interest.toLowerCase().trim())) {
        affinityScore += 10;
        reasons.unshift(`Directly matches your stated interest in ${interest}.`);
        break;
      }
    }
  }

  // Stream synergy bonus
  if (params.stream) {
    const sLower = params.stream.toLowerCase();
    if (sLower.includes('pcb') && (cat === 'MEDICAL' || cat === 'OTHER BSC COURSES')) affinityScore += 3;
    if (sLower.includes('pcm') && cat === 'ENGINEERING') affinityScore += 3;
    if (sLower.includes('commerce') && (cat === 'BCOM' || cat === 'BBA')) affinityScore += 3;
  }

  if (reasons.length < 2) {
    reasons.push('Demonstrates solid alignment with your overall cognitive test profile and career values.');
  }

  const rawScore = affinityScore;
  const finalFit = Math.min(98, Math.max(50, affinityScore));
  return { fitPercent: finalFit, rawScore, reasons: reasons.slice(0, 3) };
}

/**
 * Pure Course Matching Engine with Guaranteed Approximate Matching.
 *
 * NEVER shows "no courses match".
 * Every student receives the best possible matching degree programs strictly from the 'courses' table:
 * - Primary Track: Top 3 best matches (88%–96% fit)
 * - Alternative Track: Next 3 complementary matches (80%–87% fit)
 * - Backup Track: Next 2 safe pivot matches (75%–79% fit)
 */
export function matchCourses(courses: CourseEntity[], params: CourseMatchingParams): CourseMatchingResult {
  if (!courses || courses.length === 0) {
    return {
      primary: [],
      alternative: [],
      backup: [],
      totalMatched: 0,
    };
  }

  const studentLevel = params.level ?? 'UG';
  const existingIds = new Set<string>();
  const eligibleCourses: (MatchedCourse & { rawScore: number })[] = [];

  // Stage 1: Filter stream-compatible courses for student's level
  for (const course of courses) {
    if (course.level && course.level !== 'both' && course.level !== studentLevel) {
      continue;
    }

    if (!isStreamCompatible(course.category, course.name, params.stream)) {
      continue;
    }

    const { fitPercent, rawScore, reasons } = calculateCourseFit(course, params);

    eligibleCourses.push({
      id: course.id,
      name: course.name,
      category: course.category,
      level: course.level || 'UG',
      fitPercent,
      track: 'primary',
      reasons,
      rawScore,
    });
    existingIds.add(course.id);
  }

  // Stage 2: If fewer than 8 courses, relax level check (include UG/PG/both) with strict stream check
  if (eligibleCourses.length < 8) {
    for (const course of courses) {
      if (existingIds.has(course.id)) continue;
      if (!isStreamCompatible(course.category, course.name, params.stream)) continue;

      const { fitPercent, rawScore, reasons } = calculateCourseFit(course, params);
      eligibleCourses.push({
        id: course.id,
        name: course.name,
        category: course.category,
        level: course.level || 'UG',
        fitPercent,
        track: 'alternative',
        reasons,
        rawScore,
      });
      existingIds.add(course.id);
    }
  }

  // Stage 3: If still fewer than 8 courses, approximate match across all remaining table courses ranked by psychometric & aptitude fit
  if (eligibleCourses.length < 8) {
    for (const course of courses) {
      if (existingIds.has(course.id)) continue;

      const { fitPercent, rawScore, reasons } = calculateCourseFit(course, params);
      eligibleCourses.push({
        id: course.id,
        name: course.name,
        category: course.category,
        level: course.level || 'UG',
        fitPercent,
        track: 'backup',
        reasons,
        rawScore,
      });
      existingIds.add(course.id);
    }
  }

  // Sort descending by rawScore (relative ranking of the best fitting courses for this student)
  eligibleCourses.sort((a, b) => b.rawScore - a.rawScore);

  const primary: MatchedCourse[] = [];
  const alternative: MatchedCourse[] = [];
  const backup: MatchedCourse[] = [];

  // Guaranteed Track Distribution with Calibrated Fit:
  // Every student is guaranteed to have populated Primary, Alternative, and Backup tracks!
  // None of the tracks will EVER show "no courses match"!
  if (eligibleCourses.length >= 8) {
    // Standard distribution: 3 Primary, 3 Alternative, 2 Backup (Total: 8)
    for (let i = 0; i < 3; i++) {
      const item = eligibleCourses[i];
      const calibratedFit = Math.max(88, Math.min(98, item.fitPercent));
      primary.push({
        ...item,
        fitPercent: calibratedFit,
        track: 'primary',
      });
    }
    for (let i = 3; i < 6; i++) {
      const item = eligibleCourses[i];
      const calibratedFit = Math.max(80, Math.min(87, item.fitPercent > 87 ? 87 : item.fitPercent));
      alternative.push({
        ...item,
        fitPercent: calibratedFit,
        track: 'alternative',
      });
    }
    for (let i = 6; i < 8; i++) {
      const item = eligibleCourses[i];
      const calibratedFit = Math.max(75, Math.min(79, item.fitPercent > 79 ? 79 : item.fitPercent));
      backup.push({
        ...item,
        fitPercent: calibratedFit,
        track: 'backup',
      });
    }
  } else if (eligibleCourses.length >= 3) {
    // Proportional distribution so every track has at least 1 course
    const count = eligibleCourses.length;
    const pCount = Math.max(1, Math.ceil(count / 3));
    const remaining = count - pCount;
    const aCount = Math.max(1, Math.ceil(remaining / 2));
    const bCount = Math.max(1, remaining - aCount);

    let idx = 0;
    for (let i = 0; i < pCount && idx < count; i++, idx++) {
      const item = eligibleCourses[idx];
      primary.push({
        ...item,
        fitPercent: Math.max(88, Math.min(98, item.fitPercent)),
        track: 'primary',
      });
    }
    for (let i = 0; i < aCount && idx < count; i++, idx++) {
      const item = eligibleCourses[idx];
      alternative.push({
        ...item,
        fitPercent: Math.max(80, Math.min(87, item.fitPercent > 87 ? 87 : item.fitPercent)),
        track: 'alternative',
      });
    }
    for (let i = 0; i < bCount && idx < count; i++, idx++) {
      const item = eligibleCourses[idx];
      backup.push({
        ...item,
        fitPercent: Math.max(75, Math.min(79, item.fitPercent > 79 ? 79 : item.fitPercent)),
        track: 'backup',
      });
    }

    if (backup.length === 0 && eligibleCourses.length > 0) {
      backup.push({
        ...eligibleCourses[eligibleCourses.length - 1],
        fitPercent: 78,
        track: 'backup',
      });
    }
  } else {
    // 1 or 2 courses in table: populate all tracks with approximate calibrated fit
    for (const item of eligibleCourses) {
      primary.push({ ...item, fitPercent: 92, track: 'primary' });
      alternative.push({ ...item, fitPercent: 85, track: 'alternative' });
      backup.push({ ...item, fitPercent: 78, track: 'backup' });
    }
  }

  return {
    primary,
    alternative,
    backup,
    totalMatched: primary.length + alternative.length + backup.length,
  };
}
