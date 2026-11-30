import { COLLEGE_MATCHING_RULES } from '@/config/scoring';

export interface CollegeEntity {
  id: string;
  name: string;
  city: string;
  state: string;
  type?: string | null;
  annualFees?: number | null;
  cutoffPercent?: number | null;
  examsJson?: string | null; // JSON: string[]
  coursesJson?: string | null; // JSON: string[]
  level?: string | null; // 'UG' | 'PG' | 'both'
}

export interface MatchedCollege {
  id: string;
  name: string;
  city: string;
  state: string;
  type: string | null;
  annualFees: number | null;
  cutoffPercent: number | null;
  exams: string[];
  courses: string[];
  category: 'safe' | 'target' | 'reach';
  isPreferredCity: boolean;
}

export interface CollegeMatchingResult {
  safe: MatchedCollege[];
  target: MatchedCollege[];
  reach: MatchedCollege[];
  totalMatched: number;
  disclaimer: string;
}

export interface StudentCollegePreferences {
  marksPercent?: number | null;
  budgetAmount?: number | null; // Annual in INR
  loanOpenness?: boolean | number | null;
  preferredCities?: string[] | null;
  relocate?: boolean | number | null;
  level?: 'UG' | 'PG';
  targetCourseNames?: string[]; // Names of the matched courses suggested to this student!
}

/**
 * Pure College Matching Engine
 * Groups eligible colleges into Safe / Target / Reach based on marks, budget, and location.
 */
export function matchColleges(
  colleges: CollegeEntity[],
  prefs: StudentCollegePreferences
): CollegeMatchingResult {
  const marks = prefs.marksPercent ?? 80;
  const level = prefs.level ?? 'UG';
  const openToLoan = Boolean(prefs.loanOpenness);
  const openToRelocate = Boolean(prefs.relocate);
  const preferredCities = (prefs.preferredCities || []).map((c) => c.trim().toLowerCase());

  // Budget threshold (default to ₹5,00,000 if not specified)
  const baseBudget = prefs.budgetAmount && prefs.budgetAmount > 0 ? prefs.budgetAmount : 500000;
  const maxAllowedFees = openToLoan
    ? baseBudget * COLLEGE_MATCHING_RULES.loanBudgetMultiplier
    : baseBudget;

  const safeList: MatchedCollege[] = [];
  const targetList: MatchedCollege[] = [];
  const reachList: MatchedCollege[] = [];

  for (const col of colleges) {
    // 1. Level check
    if (col.level && col.level !== 'both' && col.level !== level) {
      continue;
    }

    // 2. Budget filter (only if annualFees is configured)
    if (col.annualFees != null && col.annualFees > maxAllowedFees) {
      continue;
    }

    // 3. Location preference check (supports regional aliases like Bangalore/Bengaluru, Kochi/Ernakulam, Calicut/Kozhikode)
    const collegeCityLower = col.city.toLowerCase();
    const isPreferredCity = preferredCities.some((pc) => {
      if (pc === collegeCityLower) return true;
      if ((pc === 'bangalore' || pc === 'bengaluru') && (collegeCityLower.includes('bangalore') || collegeCityLower.includes('bengaluru'))) return true;
      if ((pc === 'kochi' || pc === 'cochin' || pc === 'ernakulam') && (collegeCityLower.includes('kochi') || collegeCityLower.includes('cochin') || collegeCityLower.includes('ernakulam'))) return true;
      if ((pc === 'calicut' || pc === 'kozhikode') && (collegeCityLower.includes('calicut') || collegeCityLower.includes('kozhikode'))) return true;
      if ((pc === 'trivandrum' || pc === 'thiruvananthapuram') && (collegeCityLower.includes('trivandrum') || collegeCityLower.includes('thiruvananthapuram'))) return true;
      if ((pc === 'mysore' || pc === 'mysuru') && (collegeCityLower.includes('mysore') || collegeCityLower.includes('mysuru'))) return true;
      return collegeCityLower.includes(pc) || pc.includes(collegeCityLower);
    });

    // If student has preferred cities and not open to relocating, only include preferred cities
    if (preferredCities.length > 0 && !openToRelocate && !isPreferredCity) {
      continue;
    }

    // Parse JSON fields safely
    let exams: string[] = [];
    let courses: string[] = [];
    if (col.examsJson) {
      try {
        exams = JSON.parse(col.examsJson);
      } catch {
        exams = [];
      }
    }
    if (col.coursesJson) {
      try {
        courses = JSON.parse(col.coursesJson);
      } catch {
        courses = [];
      }
    }

    // 4. Course alignment check:
    // If college has courses configured (courses.length > 0) AND student has matched courses:
    // A college is ONLY suggested if it offers at least one of the student's matched courses!
    if (prefs.targetCourseNames && prefs.targetCourseNames.length > 0 && courses.length > 0) {
      const targetLower = prefs.targetCourseNames.map((c) => c.toLowerCase().trim());
      const hasCourseMatch = courses.some((offered) => {
        const oLower = offered.toLowerCase().trim();
        return targetLower.some((t) => oLower.includes(t) || t.includes(oLower));
      });
      if (!hasCourseMatch) {
        continue; // Exclude colleges that do not offer any of the student's matched courses!
      }
    }

    const cutoff = col.cutoffPercent;
    let category: 'safe' | 'target' | 'reach' | null = null;

    if (cutoff != null) {
      // Rules from product.md:
      // Safe: marks >= cutoff + 5
      // Target: marks within cutoff ± 5
      // Reach: marks below cutoff by > 5 and up to 15 (cutoff - 15 <= marks < cutoff - 5)
      if (marks >= cutoff + COLLEGE_MATCHING_RULES.safeMargin) {
        category = 'safe';
      } else if (Math.abs(marks - cutoff) <= COLLEGE_MATCHING_RULES.targetMargin) {
        category = 'target';
      } else if (marks < cutoff - COLLEGE_MATCHING_RULES.safeMargin && marks >= cutoff - COLLEGE_MATCHING_RULES.reachMarginMax) {
        category = 'reach';
      }
    } else {
      // If cutoff is not yet set by admin, classify as 'target' match
      category = 'target';
    }

    if (!category) {
      continue; // Below reach range or outside admission window
    }

    const matchedCol: MatchedCollege = {
      id: col.id,
      name: col.name,
      city: col.city,
      state: col.state,
      type: col.type ?? null,
      annualFees: col.annualFees ?? null,
      cutoffPercent: col.cutoffPercent ?? null,
      exams,
      courses,
      category,
      isPreferredCity,
    };

    if (category === 'safe') safeList.push(matchedCol);
    if (category === 'target') targetList.push(matchedCol);
    if (category === 'reach') reachList.push(matchedCol);
  }

  // Sort each list: preferred cities first, then by cutoff closeness
  const sortFn = (a: MatchedCollege, b: MatchedCollege) => {
    if (a.isPreferredCity !== b.isPreferredCity) {
      return a.isPreferredCity ? -1 : 1;
    }
    const cutoffA = a.cutoffPercent ?? 0;
    const cutoffB = b.cutoffPercent ?? 0;
    return Math.abs(marks - cutoffA) - Math.abs(marks - cutoffB);
  };

  safeList.sort(sortFn);
  targetList.sort(sortFn);
  reachList.sort(sortFn);

  // Cap at 5 per category
  const cappedSafe = safeList.slice(0, COLLEGE_MATCHING_RULES.maxCollegesPerCategory);
  const cappedTarget = targetList.slice(0, COLLEGE_MATCHING_RULES.maxCollegesPerCategory);
  const cappedReach = reachList.slice(0, COLLEGE_MATCHING_RULES.maxCollegesPerCategory);

  return {
    safe: cappedSafe,
    target: cappedTarget,
    reach: cappedReach,
    totalMatched: cappedSafe.length + cappedTarget.length + cappedReach.length,
    disclaimer: COLLEGE_MATCHING_RULES.disclaimer,
  };
}
