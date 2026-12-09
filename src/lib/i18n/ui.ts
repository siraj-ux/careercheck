import { RiasecLetter, SpectrumKey, AptitudeSubType } from '@/config/scoring';
import { SupportedLanguage } from './types';

export interface UiDictionary {
  testIntro: {
    profileIntake: string;
    answersPrivateAutosaved: string;
    ugBadge: string;
    pgBadge: string;
    heroTitle: (parts: number, mins: number) => string;
    heroDesc: string;
    pauseTitle: string;
    pauseDesc: string;
    noTrapTitle: string;
    noTrapDesc: string;
    privateTitle: string;
    privateDesc: string;
    sectionsOverview: string;
    timedBadge: string;
    keyboardTitle: string;
    keyboardRating: string;
    keyboardAptitude: string;
    keyboardNext: string;
    guidelinesNote: string;
    loadingBtn: string;
    resumeBtn: string;
    startBtn: string;
    sections: {
      interests: { title: string; desc: string; timing: string; items: string };
      aptitude: { title: string; desc: string; timing: string; items: string };
      personality: { title: string; desc: string; timing: string; items: string };
      values: { title: string; desc: string; timing: string; items: string };
      domain: { title: string; desc: string; timing: string; items: string };
    };
  };
  testEngine: {
    restoringSession: string;
    offlineBanner: string;
    questionOf: (current: number, total: number) => string;
    saving: string;
    saved: string;
    saveAndExit: string;
    interestsLabel: string;
    categoryLabel: (subType: string) => string;
    questionLabel: string;
    rate1to5: string;
    multipleChoice: string;
    likertLabels: [string, string, string, string, string];
    mobileDisagree: string;
    mobileAgree: string;
    previous: string;
    pressEnterPrefix: string;
    pressEnterSuffix: string;
    completeSection: string;
    skipQuestion: string;
    nextQuestion: string;
    noQuestions: string;
    footerNote: string;
    subTypes: Record<string, string>;
    sectionNames: Record<string, string>;
  };
  testBreak: {
    loadingProgress: string;
    sectionBreakLabel: string;
    savedBadge: string;
    allCompletedBadge: string;
    sectionDoneBadge: (done: number, remaining: number) => string;
    completedTitle: string;
    savedTitle: string;
    expiredNotice: (sectionName: string) => string;
    firstGlimpse: string;
    overallProgress: string;
    partLabel: (num: number) => string;
    upNext: (num: number) => string;
    minutesUnit: (mins: number) => string;
    questionsUnit: (count: number) => string;
    timedSection: string;
    untimedSection: string;
    viewReportBtn: string;
    continueBtn: string;
    saveExitBtn: string;
    teasers: Record<string, string>;
  };
  report: {
    loadingReport: string;
    notAvailableTitle: string;
    notAvailableDesc: string;
    retry: string;
    goToDashboard: string;
    assessmentReportBadge: string;
    careerPlanBadge: string;
    freeDiscoveryBadge: string;
    shareWithParent: string;
    shareShort: string;
    dashboard: string;
    assessmentSummary: string;
    profileTitle: (name: string) => string;
    dominantHollandCode: string;
    unlockCta: string;
    meetConsultant: string;
    share7DayLink: string;
    downloadPdf: string;
    downloadPdfShort: string;
    jumpToSection: string;
    unlockChip: string;
    lockedBanner: string;
    anchors: {
      interests: string;
      aptitude: string;
      personality: string;
      courses: string;
      collegesCurated: string;
      collegesFull: string;
    };
    shared: {
      loading: string;
      expiredTitle: string;
      unavailableTitle: string;
      unavailableDesc: string;
      goHome: string;
      readOnlyBanner: (name: string) => string;
      studentResults: string;
      verifiedLink: string;
      interestHollandCode: (code: string) => string;
      discoveryTitle: (name: string) => string;
    };
  };
  riasec: {
    badge: string;
    title: string;
    viewAsChart: string;
    viewAsTable: string;
    colLetter: string;
    colDimension: string;
    colScore: string;
    colStrengths: string;
    ariaLabel: string;
    topDimensions: string;
    types: Record<RiasecLetter, { name: string; description: string }>;
  };
  aptitude: {
    badge: string;
    title: string;
    viewAsBars: string;
    viewAsTable: string;
    colSubType: string;
    colScore: string;
    colBand: string;
    colSkills: string;
    compositeTitle: string;
    compositeSub: string;
    compositeDesc: string;
    bands: {
      exceptional: string;
      proficient: string;
      developing: string;
      exploratory: string;
    };
    subTypes: Record<AptitudeSubType, { name: string; description: string }>;
  };
  personality: {
    badge: string;
    title: string;
    subtitle: string;
    viewAsSpectrums: string;
    viewAsTable: string;
    colLeft: string;
    colScore: string;
    colRight: string;
    colInsight: string;
    balancedDesc: string;
    leaningLabel: (score: number) => string;
    spectrums: Record<
      SpectrumKey,
      { leftLabel: string; rightLabel: string; leftDesc: string; rightDesc: string }
    >;
  };
  courses: {
    badge: string;
    title: string;
    subtitle: string;
    cardsBtn: string;
    tableBtn: string;
    tracks: {
      all: { label: string; desc: string };
      primary: { label: string; desc: string };
      alternative: { label: string; desc: string };
      backup: { label: string; desc: string };
    };
    fitBadge: (pct: number) => string;
    levelLabel: string;
    categoryLabel: string;
    whyFits: string;
    recommendationNum: (num: number) => string;
    curriculumMatch: string;
    calibratingTitle: string;
    calibratingDesc: string;
    colCourse: string;
    colCategory: string;
    colTrack: string;
    colFit: string;
    colInsight: string;
    fallbackInsight: string;
  };
  colleges: {
    badge: string;
    title: string;
    subtitle: string;
    safeLabel: string;
    safeDesc: string;
    targetLabel: string;
    targetDesc: string;
    reachLabel: string;
    reachDesc: string;
    emptyState: string;
    institutionSuffix: string;
    perYear: string;
    feeNotSet: string;
    examsLabel: string;
    cutoffLabel: string;
    tbd: string;
    disclaimerTitle: string;
    disclaimerTail: string;
  };
  consultantNotice: {
    badge: string;
    title: string;
    desc: string;
    pillar1Title: string;
    pillar1Desc: string;
    pillar2Title: string;
    pillar2Desc: string;
    pillar3Title: string;
    pillar3Desc: string;
    footerText: string;
    meetBtn: string;
    sharedBadge: string;
  };
  unlockCard: {
    badge: string;
    title: string;
    oneTimeGst: string;
    desc: string;
    features: string[];
    guarantee: string;
    cta: (price: string) => string;
  };
  shareModal: {
    title: string;
    subtitle: string;
    desc: string;
    generating: string;
    copy: string;
    copied: string;
    valid7Days: string;
    privacyNote: string;
    done: string;
  };
}

export const UI_TRANSLATIONS: Record<SupportedLanguage, UiDictionary> = {
  en: {
    testIntro: {
      profileIntake: 'Profile Intake',
      answersPrivateAutosaved: 'Answers Private & Autosaved',
      ugBadge: 'Undergraduate Assessment',
      pgBadge: 'Postgraduate Assessment',
      heroTitle: (parts, mins) => `Your test, in ${parts} parts, about ${mins} minutes.`,
      heroDesc:
        'Take your time and answer naturally. There are no right or wrong answers in the psychometric sections — only honest reflections of how you think and work.',
      pauseTitle: 'Pause Anytime',
      pauseDesc: 'Answers save after every click. Resume right where you left off.',
      noTrapTitle: 'No Trap Questions',
      noTrapDesc: 'Neutral scoring. We celebrate both analytical and creative strengths.',
      privateTitle: '100% Private',
      privateDesc: 'Never shared with coaching institutes or telemarketing call centers.',
      sectionsOverview: 'Test Sections Overview',
      timedBadge: 'Timed',
      keyboardTitle: 'Desktop Shortcuts:',
      keyboardRating: 'for rating,',
      keyboardAptitude: 'for aptitude options, and',
      keyboardNext: 'for next.',
      guidelinesNote: 'By starting, you agree to our calm testing guidelines.',
      loadingBtn: 'Loading Session...',
      resumeBtn: 'Resume Assessment',
      startBtn: 'Start Assessment',
      sections: {
        interests: {
          title: 'Interests & Activities',
          desc: 'Discover what kind of tasks, hobbies, and activities you naturally enjoy doing.',
          timing: '~10 min',
          items: '60 questions',
        },
        aptitude: {
          title: 'Aptitude & Reasoning',
          desc: 'Objective evaluation of logical deduction, verbal comprehension, and spatial problem solving.',
          timing: '12 min',
          items: '20 questions · Timed',
        },
        personality: {
          title: 'Workstyle & Personality',
          desc: 'Understand your innate interpersonal and problem-solving rhythm across 5 neutral spectrums.',
          timing: '~8 min',
          items: '40 questions',
        },
        values: {
          title: 'Core Career Values',
          desc: 'Prioritize what truly matters to you: stability, financial growth, independence, or social impact.',
          timing: '~5 min',
          items: '20 questions',
        },
        domain: {
          title: 'Domain & Analytical Knowledge',
          desc: 'Benchmark your diagnostic reasoning and applied concepts for postgraduate specialization.',
          timing: '10 min',
          items: '30 questions · Timed',
        },
      },
    },
    testEngine: {
      restoringSession: 'Restoring your test session...',
      offlineBanner:
        "You're offline. Answers are safely saved on this device and will sync automatically.",
      questionOf: (current, total) => `Question ${current} of ${total}`,
      saving: 'Saving...',
      saved: 'Saved ✓',
      saveAndExit: 'Save & Exit',
      interestsLabel: 'Interests & Activities',
      categoryLabel: (subType) => `Category: ${subType}`,
      questionLabel: 'Question',
      rate1to5: 'Rate 1 to 5',
      multipleChoice: 'Multiple Choice (A-D)',
      likertLabels: ['Strongly Disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly Agree'],
      mobileDisagree: '1: Disagree',
      mobileAgree: '5: Agree',
      previous: 'Previous',
      pressEnterPrefix: 'Press',
      pressEnterSuffix: 'for next',
      completeSection: 'Complete Section',
      skipQuestion: 'Skip Question',
      nextQuestion: 'Next Question',
      noQuestions: 'No questions available for this section.',
      footerNote:
        'Autosaved to your private student session · You can close the tab anytime and resume',
      subTypes: {
        logical: 'Logical Reasoning',
        verbal: 'Verbal Reasoning',
        spatial: 'Spatial Reasoning',
      },
      sectionNames: {
        interests: 'Interests (RIASEC)',
        aptitude: 'Aptitude & Reasoning',
        personality: 'Workstyle & Personality',
        values: 'Core Career Values',
        domain: 'Analytical & Domain Knowledge',
      },
    },
    testBreak: {
      loadingProgress: 'Loading section progress...',
      sectionBreakLabel: '· Section Break',
      savedBadge: 'Saved ✓',
      allCompletedBadge: 'All Sections Completed!',
      sectionDoneBadge: (done, remaining) => `Section ${done} done. ${remaining} to go.`,
      completedTitle: 'Spectacular work! Your test is complete.',
      savedTitle: 'Nice work. All answers saved.',
      expiredNotice: (sectionName) =>
        `The timed ${sectionName} section reached its duration limit and was automatically submitted. Unanswered items were recorded as skipped.`,
      firstGlimpse: 'A first glimpse:',
      overallProgress: 'Overall Test Progress',
      partLabel: (num) => `Part ${num}`,
      upNext: (num) => `Up Next: Section ${num}`,
      minutesUnit: (mins) => `${mins} minutes`,
      questionsUnit: (count) => `${count} questions`,
      timedSection: 'Timed section',
      untimedSection: 'Untimed · answer naturally',
      viewReportBtn: 'View My Career Report',
      continueBtn: 'Continue to Next Section',
      saveExitBtn: 'Save & Exit for Now',
      teasers: {
        aptitude: 'You seem to enjoy solving problems with structured logic.',
        personality: 'Your approach leans toward imaginative collaboration.',
        values: 'Impact and intellectual independence rank strongly for you.',
        domain: 'You demonstrate strong systematic diagnostic thinking.',
      },
    },
    report: {
      loadingReport: 'Generating your assessment report...',
      notAvailableTitle: 'Report Not Available',
      notAvailableDesc:
        'No assessment results were found for this account. You may need to complete the test first.',
      retry: 'Retry',
      goToDashboard: 'Go to Dashboard',
      assessmentReportBadge: 'Assessment Report',
      careerPlanBadge: 'Career Plan ✓',
      freeDiscoveryBadge: 'Free Discovery',
      shareWithParent: 'Share with parent',
      shareShort: 'Share',
      dashboard: 'Dashboard',
      assessmentSummary: 'Assessment Summary',
      profileTitle: (name) => `${name}'s Profile`,
      dominantHollandCode: 'Dominant Holland Code',
      unlockCta: 'Unlock Full Career Plan (₹1,499)',
      meetConsultant: 'Meet your consultant',
      share7DayLink: 'Share with parent (7-day link)',
      downloadPdf: 'Download Final Report (PDF)',
      downloadPdfShort: 'Download PDF',
      jumpToSection: 'Jump to Section',
      unlockChip: 'Unlock',
      lockedBanner: 'Personality, Careers & Colleges are locked on the Free plan',
      anchors: {
        interests: 'Interests (RIASEC)',
        aptitude: 'Aptitude Sub-Scores',
        personality: 'Personality Spectrums',
        courses: 'Suggested Courses',
        collegesCurated: 'Colleges (Consultant Curated)',
        collegesFull: 'Colleges (Safe/Target/Reach)',
      },
      shared: {
        loading: 'Loading shared report...',
        expiredTitle: 'Link Expired',
        unavailableTitle: 'Report Unavailable',
        unavailableDesc: 'This report link is no longer accessible.',
        goHome: 'Go to CareerChecks Home',
        readOnlyBanner: (name) =>
          `Viewing ${name}'s CareerChecks Report · Read-Only Access (Parent / Guardian)`,
        studentResults: '· Student Results',
        verifiedLink: 'Verified student link',
        interestHollandCode: (code) => `Interest Holland Code: ${code}`,
        discoveryTitle: (name) => `${name}'s Career Discovery Report`,
      },
    },
    riasec: {
      badge: 'Holland Code Assessment',
      title: 'RIASEC Interest Profile',
      viewAsChart: 'View as Radar Chart',
      viewAsTable: 'View as Table',
      colLetter: 'Letter',
      colDimension: 'Dimension',
      colScore: 'Score',
      colStrengths: 'Focus Strengths',
      ariaLabel: 'RIASEC hexagonal radar chart',
      topDimensions: 'Top Dimensions:',
      types: {
        R: {
          name: 'Realistic',
          description:
            'Hands-on, practical problem solvers who like tangible tools, building, and physical systems.',
        },
        I: {
          name: 'Investigative',
          description:
            'Analytical thinkers who excel at deep inquiry, mathematical puzzles, and data-driven insights.',
        },
        A: {
          name: 'Artistic',
          description:
            'Creative, intuitive minds driven by self-expression, modern aesthetics, and open-ended design.',
        },
        S: {
          name: 'Social',
          description:
            'Empathetic mentors and helpers dedicated to teaching, team harmony, and human growth.',
        },
        E: {
          name: 'Enterprising',
          description:
            'Persuasive catalysts and leaders motivated by venture growth, public influence, and milestones.',
        },
        C: {
          name: 'Conventional',
          description:
            'Methodical organizers focused on precision, structured workflows, and data accuracy.',
        },
      },
    },
    aptitude: {
      badge: 'Cognitive Aptitude Profile',
      title: 'Reasoning Sub-Scores',
      viewAsBars: 'View as Bars',
      viewAsTable: 'View as Table',
      colSubType: 'Sub-Type',
      colScore: 'Score',
      colBand: 'Performance Band',
      colSkills: 'Skills Tested',
      compositeTitle: 'Overall Composite Aptitude',
      compositeSub: 'Equally weighted across all reasoning types',
      compositeDesc: 'Arithmetic average of reasoning domains',
      bands: {
        exceptional: 'Exceptional strength',
        proficient: 'Proficient',
        developing: 'Developing',
        exploratory: 'Exploratory',
      },
      subTypes: {
        logical: {
          name: 'Logical Reasoning',
          description: 'Pattern recognition, deduplication of rules, and algorithmic deduction.',
        },
        verbal: {
          name: 'Verbal Reasoning',
          description: 'Textual comprehension, vocabulary nuances, and deductive reading.',
        },
        spatial: {
          name: 'Spatial & Visual',
          description: 'Mental rotation, 3D structure interpretation, and geometric awareness.',
        },
      },
    },
    personality: {
      badge: 'Workstyle & Temperament',
      title: 'Five Neutral Personality Spectrums',
      subtitle: "Every trait is a distinct strength. Neither end is judged as 'good' or 'bad'.",
      viewAsSpectrums: 'View as Spectrums',
      viewAsTable: 'View as Table',
      colLeft: 'Left Anchor',
      colScore: 'Score (0-100)',
      colRight: 'Right Anchor',
      colInsight: 'Your Leaning Insight',
      balancedDesc: 'Balanced versatility across both complementary traits.',
      leaningLabel: (score) => `${score}% Leaning`,
      spectrums: {
        reserved_outgoing: {
          leftLabel: 'Reserved',
          rightLabel: 'Outgoing',
          leftDesc:
            'Values deep quiet focus, independent reflection, and thoughtful 1-on-1 dialogue.',
          rightDesc:
            'Draws high energy from lively teams, group brainstorming, and frequent communication.',
        },
        spontaneous_organised: {
          leftLabel: 'Spontaneous',
          rightLabel: 'Organised',
          leftDesc:
            'Thrives in fluid, fast-changing setups; adapts quickly without needing fixed plans.',
          rightDesc:
            'Excels with methodical workflows, structured checklists, and planned timelines.',
        },
        practical_imaginative: {
          leftLabel: 'Practical',
          rightLabel: 'Imaginative',
          leftDesc:
            'Grounded in concrete reality, proven techniques, and pragmatic real-world solutions.',
          rightDesc:
            'Fascinated by bold possibilities, experimental theories, and unconventional horizons.',
        },
        competitive_collaborative: {
          leftLabel: 'Competitive',
          rightLabel: 'Collaborative',
          leftDesc:
            'Driven by individual achievement, personal benchmarks, and high-performance stakes.',
          rightDesc:
            'Energised by collective consensus, mutual encouragement, and shared team wins.',
        },
        calm_sensitive: {
          leftLabel: 'Calm',
          rightLabel: 'Sensitive',
          leftDesc:
            'Steadfast under immediate pressure; remains emotionally composed in uncertain conditions.',
          rightDesc:
            'Attuned to subtle emotional undercurrents, team climate, and empathetic nuances.',
        },
      },
    },
    courses: {
      badge: 'Academic Alignment',
      title: 'Suggested Courses & Programs',
      subtitle:
        'Curated degree pathways matching your 12th stream, Holland RIASEC interests, and aptitude profile.',
      cardsBtn: 'Cards',
      tableBtn: 'Table',
      tracks: {
        all: {
          label: 'All Matching Courses',
          desc: 'Top high-fit degree and professional programs recommended strictly from the courses directory',
        },
        primary: {
          label: 'Primary Track',
          desc: 'Highest psychological & aptitude alignment (Best Fit: 88–98%)',
        },
        alternative: {
          label: 'Alternative Track',
          desc: 'Complementary career pathways aligned with your cognitive strengths (80–87%)',
        },
        backup: {
          label: 'Backup Track',
          desc: 'Solid, practical foundation programs offering reliable admissions & stability (75–79%)',
        },
      },
      fitBadge: (pct) => `${pct}% Fit`,
      levelLabel: 'Level:',
      categoryLabel: 'Category:',
      whyFits: 'Why this course fits you',
      recommendationNum: (num) => `Recommendation #${num}`,
      curriculumMatch: 'Curriculum Match',
      calibratingTitle: 'Calibrating Approximate Course Recommendations',
      calibratingDesc:
        'Our recommendation engine is identifying the closest academic degree programs matching your aptitude and interest profile.',
      colCourse: 'Course / Degree',
      colCategory: 'Category',
      colTrack: 'Track',
      colFit: 'Fit %',
      colInsight: 'Key Match Insight',
      fallbackInsight: 'High aptitude & interest match',
    },
    colleges: {
      badge: 'Institutional Match',
      title: 'Safe, Target & Reach Colleges',
      subtitle:
        'Calculated using your academic percentage, budget boundaries, and city preferences.',
      safeLabel: 'Safe Colleges',
      safeDesc: 'High admission likelihood (Marks ≥ Cutoff + 5)',
      targetLabel: 'Target Colleges',
      targetDesc: 'Balanced competitive match (Marks within Cutoff ± 5)',
      reachLabel: 'Reach Colleges',
      reachDesc: 'Ambitious aspirations (Marks within 5-15 of Cutoff)',
      emptyState:
        'No colleges found matching the current criteria in this category. You can widen your budget or toggle relocation in your profile.',
      institutionSuffix: 'Institution',
      perYear: '/ yr',
      feeNotSet: 'Annual fee not set',
      examsLabel: 'Exams:',
      cutoffLabel: 'Estimated admission cutoff:',
      tbd: 'TBD',
      disclaimerTitle: 'Guidance, not a verdict. Cutoffs and admission criteria change annually.',
      disclaimerTail:
        'Seat matrices, reservation quotas, and individual university cutoffs change every academic cycle.',
    },
    consultantNotice: {
      badge: 'Consultant Curated Selection',
      title: 'Institutional & College Recommendations',
      desc: 'Your tailored Safe, Target, and Reach colleges will be shared directly by your assigned career consultant. During your 1-on-1 session, your consultant will review your verified marks, fee budget, and location preferences to handpick the best institutions for your profile.',
      pillar1Title: 'Personalized Cutoff Review',
      pillar1Desc:
        'Evaluates official past cutoffs, reservation categories, and admission matrices tailored to you.',
      pillar2Title: 'Verified Campuses',
      pillar2Desc:
        'Shortlisted based on your preferred cities, campus infrastructure, and relocation comfort.',
      pillar3Title: 'Unbiased Guidance',
      pillar3Desc:
        'Zero commercial college tie-ups or sponsored ads. Purely focused on the right student fit.',
      footerText:
        'Your consultant will share and discuss your full college list during your scheduled session.',
      meetBtn: 'Meet Your Consultant',
      sharedBadge: 'Available in Student Session',
    },
    unlockCard: {
      badge: 'Unlock Careers, Colleges & Mentorship',
      title: 'Ready for the complete picture?',
      oneTimeGst: 'one-time · inclusive of GST',
      desc: 'Your interest and aptitude scores are ready. Unlock your personalized career recommendations, Safe/Target/Reach college shortlists, plus a dedicated 45-minute 1-on-1 strategy call with an expert mentor.',
      features: [
        'Top 6 Ranked Career Pathways with fit %',
        'Safe / Target / Reach Colleges with cutoffs',
        '1-on-1 Video Consultation (45 min)',
        'Custom Published Roadmap (Primary & Backup)',
        '5 Neutral Personality Temperament Spectrums',
        '30 Days Direct Chat Support with your mentor',
      ],
      guarantee: '14-day full refund guarantee if no session is held',
      cta: (price) => `Unlock Career Plan · ${price}`,
    },
    shareModal: {
      title: 'Share with Parent',
      subtitle: 'Expiring read-only view of your report',
      desc: 'Parents or guardians can view your assessment report directly from their browser without needing to sign up or create an account.',
      generating: 'Generating secure expiring link...',
      copy: 'Copy',
      copied: 'Copied!',
      valid7Days: 'Valid for 7 days',
      privacyNote: 'Strictly read-only. Test answers and personal login are protected.',
      done: 'Done',
    },
  },

  ml: {
    testIntro: {
      profileIntake: 'പ്രൊഫൈൽ വിവരങ്ങൾ',
      answersPrivateAutosaved: 'ഉത്തരങ്ങൾ സ്വകാര്യവും ഓട്ടോ-സേവ് ചെയ്തതുമാണ്',
      ugBadge: 'അണ്ടർഗ്രാജ്വേറ്റ് (UG) വിലയിരുത്തൽ',
      pgBadge: 'പോസ്റ്റ്ഗ്രാജ്വേറ്റ് (PG) വിലയിരുത്തൽ',
      heroTitle: (parts, mins) => `നിങ്ങളുടെ ടെസ്റ്റ്: ${parts} ഭാഗങ്ങൾ, ഏകദേശം ${mins} മിനിറ്റ്.`,
      heroDesc:
        'സമയമെടുത്ത് സ്വാഭാവികമായി ഉത്തരം നൽകുക. സൈക്കോമെട്രിക് ഭാഗങ്ങളിൽ ശരിയോ തെറ്റോ ഉത്തരങ്ങളില്ല — നിങ്ങൾ ചിന്തിക്കുകയും പ്രവർത്തിക്കുകയും ചെയ്യുന്ന രീതിയുടെ സത്യസന്ധമായ പ്രതിഫലനമാണിത്.',
      pauseTitle: 'എപ്പോൾ വേണമെങ്കിലും നിർത്താം',
      pauseDesc: 'ഓരോ ക്ലിക്കിനു ശേഷവും ഉത്തരങ്ങൾ സേവ് ആകും. നിർത്തിയിടത്തു നിന്ന് തുടരാം.',
      noTrapTitle: 'കുഴപ്പിക്കുന്ന ചോദ്യങ്ങളില്ല',
      noTrapDesc: 'നിഷ്പക്ഷ സ്കോറിംഗ്. വിശകലനപരവും സർഗ്ഗാത്മകവുമായ കഴിവുകളെ ഞങ്ങൾ ഒരുപോലെ വിലമതിക്കുന്നു.',
      privateTitle: '100% സ്വകാര്യം',
      privateDesc: 'കോച്ചിംഗ് സ്ഥാപനങ്ങളുമായോ ടെലിമാർക്കറ്റിംഗുമായോ ഒരിക്കലും പങ്കിടില്ല.',
      sectionsOverview: 'ടെസ്റ്റ് വിഭാഗങ്ങളുടെ അവലോകനം',
      timedBadge: 'സമയബന്ധിതം',
      keyboardTitle: 'കീബോർഡ് ഷോർട്ട്‌കട്ടുകൾ:',
      keyboardRating: 'റേറ്റിംഗിനായി,',
      keyboardAptitude: 'ആപ്റ്റിറ്റ്യൂഡ് ഓപ്ഷനുകൾക്കായി,',
      keyboardNext: 'അടുത്ത ചോദ്യത്തിനായി.',
      guidelinesNote: 'ആരംഭിക്കുന്നതിലൂടെ, ശാന്തമായ ടെസ്റ്റിംഗ് മാർഗ്ഗനിർദ്ദേശങ്ങൾ നിങ്ങൾ അംഗീകരിക്കുന്നു.',
      loadingBtn: 'സെഷൻ ലോഡ് ചെയ്യുന്നു...',
      resumeBtn: 'ടെസ്റ്റ് തുടരുക',
      startBtn: 'ടെസ്റ്റ് ആരംഭിക്കുക',
      sections: {
        interests: {
          title: 'താൽപ്പര്യങ്ങളും പ്രവർത്തനങ്ങളും',
          desc: 'നിങ്ങൾ സ്വാഭാവികമായി ആസ്വദിക്കുന്ന ജോലികളും ഹോബികളും പ്രവർത്തനങ്ങളും കണ്ടെത്തുക.',
          timing: '~10 മിനിറ്റ്',
          items: '60 ചോദ്യങ്ങൾ',
        },
        aptitude: {
          title: 'ആപ്റ്റിറ്റ്യൂഡും യുക്തിചിന്തയും',
          desc: 'ലോജിക്കൽ, വെർബൽ, സ്പേഷ്യൽ പ്രശ്നപരിഹാര കഴിവുകളുടെ വിലയിരുത്തൽ.',
          timing: '12 മിനിറ്റ്',
          items: '20 ചോദ്യങ്ങൾ · സമയബന്ധിതം',
        },
        personality: {
          title: 'പ്രവർത്തനശൈലിയും വ്യക്തിത്വവും',
          desc: '5 നിഷ്പക്ഷ മാനദണ്ഡങ്ങളിലൂടെ നിങ്ങളുടെ സ്വാഭാവിക പ്രവർത്തന രീതി മനസ്സിലാക്കുക.',
          timing: '~8 മിനിറ്റ്',
          items: '40 ചോദ്യങ്ങൾ',
        },
        values: {
          title: 'പ്രധാന കരിയർ മൂല്യങ്ങൾ',
          desc: 'നിങ്ങൾക്ക് ശരിക്കും പ്രധാനപ്പെട്ടത് എന്താണെന്ന് കണ്ടെത്തുക: സ്ഥിരത, സാമ്പത്തിക വളർച്ച, സ്വാതന്ത്ര്യം അല്ലെങ്കിൽ സാമൂഹിക സ്വാധീനം.',
          timing: '~5 മിനിറ്റ്',
          items: '20 ചോദ്യങ്ങൾ',
        },
        domain: {
          title: 'ഡൊമെയ്‌നും വിശകലന പരിജ്ഞാനവും',
          desc: 'പോസ്റ്റ്ഗ്രാജ്വേറ്റ് സ്പെഷ്യലൈസേഷനായി നിങ്ങളുടെ വിശകലന ചിന്ത വിലയിരുത്തുക.',
          timing: '10 മിനിറ്റ്',
          items: '30 ചോദ്യങ്ങൾ · സമയബന്ധിതം',
        },
      },
    },
    testEngine: {
      restoringSession: 'നിങ്ങളുടെ ടെസ്റ്റ് സെഷൻ പുനഃസ്ഥാപിക്കുന്നു...',
      offlineBanner:
        'നിങ്ങൾ ഓഫ്‌ലൈൻ ആണ്. ഉത്തരങ്ങൾ ഈ ഉപകരണത്തിൽ സുരക്ഷിതമായി സേവ് ചെയ്തിട്ടുണ്ട്, ഓൺലൈൻ ആകുമ്പോൾ താനേ സിങ്ക് ആകും.',
      questionOf: (current, total) => `ചോദ്യം ${current} / ${total}`,
      saving: 'സേവ് ചെയ്യുന്നു...',
      saved: 'സേവ് ചെയ്തു ✓',
      saveAndExit: 'സേവ് ചെയ്ത് പുറത്തുകടക്കുക',
      interestsLabel: 'താൽപ്പര്യങ്ങളും പ്രവർത്തനങ്ങളും',
      categoryLabel: (subType) => `വിഭാഗം: ${subType}`,
      questionLabel: 'ചോദ്യം',
      rate1to5: '1 മുതൽ 5 വരെ റേറ്റ് ചെയ്യുക',
      multipleChoice: 'മൾട്ടിപ്പിൾ ചോയ്‌സ് (A-D)',
      likertLabels: [
        'പൂർണ്ണമായും വിയോജിക്കുന്നു',
        'വിയോജിക്കുന്നു',
        'നിഷ്പക്ഷം',
        'യോജിക്കുന്നു',
        'പൂർണ്ണമായും യോജിക്കുന്നു',
      ],
      mobileDisagree: '1: വിയോജിക്കുന്നു',
      mobileAgree: '5: യോജിക്കുന്നു',
      previous: 'മുമ്പത്തേത്',
      pressEnterPrefix: 'അടുത്തതിനായി',
      pressEnterSuffix: 'അമർത്തുക',
      completeSection: 'വിഭാഗം പൂർത്തിയാക്കുക',
      skipQuestion: 'ഒഴിവാക്കുക',
      nextQuestion: 'അടുത്ത ചോദ്യം',
      noQuestions: 'ഈ വിഭാഗത്തിൽ ചോദ്യങ്ങളൊന്നും ലഭ്യമല്ല.',
      footerNote:
        'നിങ്ങളുടെ സ്വകാര്യ സെഷനിൽ ഓട്ടോ-സേവ് ചെയ്യുന്നു · എപ്പോൾ വേണമെങ്കിലും ടാബ് അടച്ച് പിന്നീട് തുടരാം',
      subTypes: {
        logical: 'ലോജിക്കൽ റീസണിംഗ്',
        verbal: 'വെർബൽ റീസണിംഗ്',
        spatial: 'സ്പേഷ്യൽ റീസണിംഗ്',
      },
      sectionNames: {
        interests: 'താൽപ്പര്യങ്ങൾ (RIASEC)',
        aptitude: 'ആപ്റ്റിറ്റ്യൂഡും യുക്തിചിന്തയും',
        personality: 'പ്രവർത്തനശൈലിയും വ്യക്തിത്വവും',
        values: 'പ്രധാന കരിയർ മൂല്യങ്ങൾ',
        domain: 'ഡൊമെയ്‌നും വിശകലന പരിജ്ഞാനവും',
      },
    },
    testBreak: {
      loadingProgress: 'സെക്ഷൻ പുരോഗതി ലോഡ് ചെയ്യുന്നു...',
      sectionBreakLabel: '· വിഭാഗം ഇടവേള',
      savedBadge: 'സേവ് ചെയ്തു ✓',
      allCompletedBadge: 'എല്ലാ വിഭാഗങ്ങളും പൂർത്തിയായി!',
      sectionDoneBadge: (done, remaining) => `${done}-ാം വിഭാഗം കഴിഞ്ഞു. ഇനി ${remaining} ബാക്കി.`,
      completedTitle: 'മികച്ച പ്രകടനം! നിങ്ങളുടെ ടെസ്റ്റ് പൂർത്തിയായി.',
      savedTitle: 'നന്നായി ചെയ്തു. എല്ലാ ഉത്തരങ്ങളും സേവ് ചെയ്തു.',
      expiredNotice: (sectionName) =>
        `സമയബന്ധിതമായ ${sectionName} വിഭാഗത്തിന്റെ സമയം അവസാനിച്ചതിനാൽ സ്വയമേവ സമർപ്പിച്ചു. ഉത്തരം നൽകാത്തവ ഒഴിവാക്കിയതായി രേഖപ്പെടുത്തി.`,
      firstGlimpse: 'ഒരു പ്രാഥമിക നിരീക്ഷണം:',
      overallProgress: 'മൊത്തത്തിലുള്ള ടെസ്റ്റ് പുരോഗതി',
      partLabel: (num) => `ഭാഗം ${num}`,
      upNext: (num) => `അടുത്തത്: വിഭാഗം ${num}`,
      minutesUnit: (mins) => `${mins} മിനിറ്റ്`,
      questionsUnit: (count) => `${count} ചോദ്യങ്ങൾ`,
      timedSection: 'സമയബന്ധിത വിഭാഗം',
      untimedSection: 'സമയപരിധിയില്ല · സ്വാഭാവികമായി ഉത്തരം നൽകുക',
      viewReportBtn: 'എന്റെ കരിയർ റിപ്പോർട്ട് കാണുക',
      continueBtn: 'അടുത്ത വിഭാഗത്തിലേക്ക് തുടരുക',
      saveExitBtn: 'സേവ് ചെയ്ത് പുറത്തുകടക്കുക',
      teasers: {
        aptitude: 'വ്യവസ്ഥാപിതമായ യുക്തി ഉപയോഗിച്ച് പ്രശ്നങ്ങൾ പരിഹരിക്കാൻ നിങ്ങൾ ഇഷ്ടപ്പെടുന്നു.',
        personality: 'ഭാവനാപൂർണ്ണവും സഹകരണപരവുമായ പ്രവർത്തന രീതിയാണ് നിങ്ങളുടേത്.',
        values: 'സാമൂഹിക സ്വാധീനവും സ്വതന്ത്ര ചിന്തയും നിങ്ങൾക്ക് വളരെ പ്രധാനമാണ്.',
        domain: 'നിങ്ങൾ മികച്ച വിശകലനപരമായ ചിന്താശേഷി പ്രകടിപ്പിക്കുന്നു.',
      },
    },
    report: {
      loadingReport: 'നിങ്ങളുടെ വിലയിരുത്തൽ റിപ്പോർട്ട് തയ്യാറാക്കുന്നു...',
      notAvailableTitle: 'റിപ്പോർട്ട് ലഭ്യമല്ല',
      notAvailableDesc:
        'ഈ അക്കൗണ്ടിനായി വിലയിരുത്തൽ ഫലങ്ങളൊന്നും കണ്ടെത്തിയില്ല. ആദ്യം ടെസ്റ്റ് പൂർത്തിയാക്കേണ്ടതുണ്ട്.',
      retry: 'വീണ്ടും ശ്രമിക്കുക',
      goToDashboard: 'ഡാഷ്‌ബോർഡിലേക്ക് പോകുക',
      assessmentReportBadge: 'വിലയിരുത്തൽ റിപ്പോർട്ട്',
      careerPlanBadge: 'കരിയർ പ്ലാൻ ✓',
      freeDiscoveryBadge: 'സൗജന്യ ഡിസ്കവറി',
      shareWithParent: 'മാതാപിതാക്കളുമായി പങ്കിടുക',
      shareShort: 'പങ്കിടുക',
      dashboard: 'ഡാഷ്‌ബോർഡ്',
      assessmentSummary: 'വിലയിരുത്തൽ സംഗ്രഹം',
      profileTitle: (name) => `${name}-ന്റെ പ്രൊഫൈൽ`,
      dominantHollandCode: 'പ്രധാന ഹോളണ്ട് കോഡ്',
      unlockCta: 'പൂർണ്ണ കരിയർ പ്ലാൻ അൺലോക്ക് ചെയ്യുക (₹1,499)',
      meetConsultant: 'കൺസൾട്ടന്റിനെ കാണുക',
      share7DayLink: 'മാതാപിതാക്കളുമായി പങ്കിടുക (7 ദിവസത്തെ ലിങ്ക്)',
      downloadPdf: 'അന്തിമ റിപ്പോർട്ട് ഡൗൺലോഡ് ചെയ്യുക (PDF)',
      downloadPdfShort: 'PDF ഡൗൺലോഡ്',
      jumpToSection: 'വിഭാഗത്തിലേക്ക് പോകുക',
      unlockChip: 'അൺലോക്ക്',
      lockedBanner: 'സൗജന്യ പ്ലാനിൽ വ്യക്തിത്വം, കരിയറുകൾ, കോളേജുകൾ എന്നിവ ലോക്ക് ചെയ്തിരിക്കുന്നു',
      anchors: {
        interests: 'താൽപ്പര്യങ്ങൾ (RIASEC)',
        aptitude: 'ആപ്റ്റിറ്റ്യൂഡ് സ്കോറുകൾ',
        personality: 'വ്യക്തിത്വ സ്പെക്ട്രം',
        courses: 'നിർദ്ദേശിച്ച കോഴ്സുകൾ',
        collegesCurated: 'കോളേജുകൾ (കൺസൾട്ടന്റ് നിർദ്ദേശിച്ചത്)',
        collegesFull: 'കോളേജുകൾ (Safe/Target/Reach)',
      },
      shared: {
        loading: 'പങ്കിട്ട റിപ്പോർട്ട് ലോഡ് ചെയ്യുന്നു...',
        expiredTitle: 'ലിങ്ക് കാലഹരണപ്പെട്ടു',
        unavailableTitle: 'റിപ്പോർട്ട് ലഭ്യമല്ല',
        unavailableDesc: 'ഈ റിപ്പോർട്ട് ലിങ്ക് ഇപ്പോൾ ലഭ്യമല്ല.',
        goHome: 'CareerChecks ഹോം പേജിലേക്ക് പോകുക',
        readOnlyBanner: (name) =>
          `${name}-ന്റെ CareerChecks റിപ്പോർട്ട് · റീഡ്-ഓൺലി ആക്‌സസ് (മാതാപിതാക്കൾക്ക്)`,
        studentResults: '· വിദ്യാർത്ഥിയുടെ ഫലം',
        verifiedLink: 'പരിശോധിച്ച വിദ്യാർത്ഥി ലിങ്ക്',
        interestHollandCode: (code) => `താൽപ്പര്യ ഹോളണ്ട് കോഡ്: ${code}`,
        discoveryTitle: (name) => `${name}-ന്റെ കരിയർ ഡിസ്കവറി റിപ്പോർട്ട്`,
      },
    },
    riasec: {
      badge: 'ഹോളണ്ട് കോഡ് വിലയിരുത്തൽ',
      title: 'RIASEC താൽപ്പര്യ പ്രൊഫൈൽ',
      viewAsChart: 'റഡാർ ചാർട്ടായി കാണുക',
      viewAsTable: 'പട്ടികയായി കാണുക',
      colLetter: 'അക്ഷരം',
      colDimension: 'വിഭാഗം',
      colScore: 'സ്കോർ',
      colStrengths: 'പ്രധാന ശക്തികൾ',
      ariaLabel: 'RIASEC റഡാർ ചാർട്ട്',
      topDimensions: 'പ്രധാന വിഭാഗങ്ങൾ:',
      types: {
        R: {
          name: 'റിയലിസ്റ്റിക് (R)',
          description:
            'ഉപകരണങ്ങൾ, നിർമ്മാണം, പ്രായോഗികമായ ഭൗതിക സംവിധാനങ്ങൾ എന്നിവയുമായി പ്രവർത്തിക്കാൻ ഇഷ്ടപ്പെടുന്നവർ.',
        },
        I: {
          name: 'ഇൻവെസ്റ്റിഗേറ്റീവ് (I)',
          description:
            'ഗവേഷണം, ഗണിതശാസ്ത്ര പ്രശ്നങ്ങൾ, ഡാറ്റ അടിസ്ഥാനമാക്കിയുള്ള വിശകലനം എന്നിവയിൽ മികവ് പുലർത്തുന്നവർ.',
        },
        A: {
          name: 'ആർട്ടിസ്റ്റിക് (A)',
          description:
            'സർഗ്ഗാത്മകത, കലാപരമായ ആവിഷ്കാരം, ആധുനിക ഡിസൈൻ എന്നിവയിൽ താൽപ്പര്യമുള്ളവർ.',
        },
        S: {
          name: 'സോഷ്യൽ (S)',
          description:
            'പഠിപ്പിക്കൽ, മറ്റുള്ളവരെ സഹായിക്കൽ, സാമൂഹിക ക്ഷേമം എന്നിവയിൽ താൽപ്പര്യമുള്ള സഹാനുഭൂതിയുള്ളവർ.',
        },
        E: {
          name: 'എന്റർപ്രൈസിംഗ് (E)',
          description:
            'നേതൃത്വം, സംരംഭകത്വം, ആശയവിനിമയം, ലക്ഷ്യങ്ങൾ കൈവരിക്കൽ എന്നിവയിൽ മുന്നിൽ നിൽക്കുന്നവർ.',
        },
        C: {
          name: 'കൺവെൻഷണൽ (C)',
          description:
            'കൃത്യത, ചിട്ടയായ പ്രവർത്തനം, രേഖകളും ഡാറ്റയും ക്രമീകരിക്കൽ എന്നിവയിൽ ശ്രദ്ധിക്കുന്നവർ.',
        },
      },
    },
    aptitude: {
      badge: 'ബൗദ്ധിക അഭിരുചി പ്രൊഫൈൽ',
      title: 'യുക്തിചിന്താ ഉപ-സ്കോറുകൾ',
      viewAsBars: 'ബാറുകളായി കാണുക',
      viewAsTable: 'പട്ടികയായി കാണുക',
      colSubType: 'വിഭാഗം',
      colScore: 'സ്കോർ',
      colBand: 'പ്രകടന നിലവാരം',
      colSkills: 'പരിശോധിച്ച കഴിവുകൾ',
      compositeTitle: 'മൊത്തം സംയോജിത ആപ്റ്റിറ്റ്യൂഡ്',
      compositeSub: 'എല്ലാ യുക്തിചിന്താ വിഭാഗങ്ങൾക്കും തുല്യ പ്രാധാന്യം',
      compositeDesc: 'യുക്തിചിന്താ വിഭാഗങ്ങളുടെ ശരാശരി',
      bands: {
        exceptional: 'അസാധാരണ മികവ്',
        proficient: 'മികച്ച പ്രാവീണ്യം',
        developing: 'വളരുന്ന ഘട്ടം',
        exploratory: 'പ്രാഥമിക ഘട്ടം',
      },
      subTypes: {
        logical: {
          name: 'ലോജിക്കൽ റീസണിംഗ്',
          description: 'പാറ്റേണുകൾ തിരിച്ചറിയൽ, നിയമങ്ങളുടെ വിശകലനം, യുക്തിപരമായ നിഗമനം.',
        },
        verbal: {
          name: 'വെർബൽ റീസണിംഗ്',
          description: 'വാചക ഗ്രഹണം, പദസമ്പത്ത്, വിശകലനപരമായ വായന.',
        },
        spatial: {
          name: 'സ്പേഷ്യൽ & വിഷ്വൽ',
          description: 'മാനസിക ഭ്രമണം, 3D രൂപങ്ങളുടെ ധാരണ, ജ്യാമിതീയ അവബോധം.',
        },
      },
    },
    personality: {
      badge: 'പ്രവർത്തനശൈലിയും സ്വഭാവവും',
      title: 'അഞ്ച് നിഷ്പക്ഷ വ്യക്തിത്വ സ്പെക്ട്രങ്ങൾ',
      subtitle: "ഓരോ സ്വഭാവവും ഒരു പ്രത്യേക ശക്തിയാണ്. ഒന്നിനെയും 'നല്ലത്' എന്നോ 'മോശം' എന്നോ വിലയിരുത്തുന്നില്ല.",
      viewAsSpectrums: 'സ്പെക്ട്രമായി കാണുക',
      viewAsTable: 'പട്ടികയായി കാണുക',
      colLeft: 'ഇടത് വശം',
      colScore: 'സ്കോർ (0-100)',
      colRight: 'വലത് വശം',
      colInsight: 'നിങ്ങളുടെ ചായ്‌വ്',
      balancedDesc: 'രണ്ട് ഗുണങ്ങളിലും സന്തുലിതമായ കഴിവ്.',
      leaningLabel: (score) => `${score}% ചായ്‌വ്`,
      spectrums: {
        reserved_outgoing: {
          leftLabel: 'ശാന്തൻ / ഉൾവലിഞ്ഞ',
          rightLabel: 'ബഹിർമുഖൻ / സൗഹൃദപരമായ',
          leftDesc: 'ശാന്തമായ ഏകാഗ്രത, സ്വതന്ത്ര ചിന്ത, ആഴത്തിലുള്ള 1-ഓൺ-1 സംഭാഷണം എന്നിവ ഇഷ്ടപ്പെടുന്നു.',
          rightDesc: 'ഊർജ്ജസ്വലമായ ടീമുകൾ, ഗ്രൂപ്പ് ചർച്ചകൾ, ആശയവിനിമയം എന്നിവയിൽ നിന്ന് ഊർജ്ജം നേടുന്നു.',
        },
        spontaneous_organised: {
          leftLabel: 'സ്വാഭാവിക / വഴക്കമുള്ള',
          rightLabel: 'ചിട്ടയായ / ക്രമീകൃതമായ',
          leftDesc: 'മാറിക്കൊണ്ടിരിക്കുന്ന സാഹചര്യങ്ങളുമായി വേഗത്തിൽ പൊരുത്തപ്പെടുന്നു.',
          rightDesc: 'കൃത്യമായ വർക്ക്‌ഫ്ലോ, ചെക്ക്‌ലിസ്റ്റുകൾ, ടൈംലൈനുകൾ എന്നിവയിൽ മികവ് പുലർത്തുന്നു.',
        },
        practical_imaginative: {
          leftLabel: 'പ്രായോഗികം',
          rightLabel: 'ഭാവനാപൂർണ്ണം',
          leftDesc: 'തെളിയിക്കപ്പെട്ട വസ്തുതകളിലും പ്രായോഗിക പരിഹാരങ്ങളിലും ശ്രദ്ധ കേന്ദ്രീകരിക്കുന്നു.',
          rightDesc: 'പുതിയ സാധ്യതകളിലും പരീക്ഷണാത്മക ആശയങ്ങളിലും ആകൃഷ്ടനാകുന്നു.',
        },
        competitive_collaborative: {
          leftLabel: 'മത്സരക്ഷമത',
          rightLabel: 'സഹകരണ മനോഭാവം',
          leftDesc: 'വ്യക്തിഗത നേട്ടങ്ങളിലും മികച്ച റാങ്കുകളിലും ശ്രദ്ധ കേന്ദ്രീകരിക്കുന്നു.',
          rightDesc: 'ടീം വിജയത്തിലും പരസ്പര പ്രോത്സാഹനത്തിലും സന്തോഷം കണ്ടെത്തുന്നു.',
        },
        calm_sensitive: {
          leftLabel: 'ശാന്തതയുള്ള',
          rightLabel: 'സൂക്ഷ്മസംവേദിയായ',
          leftDesc: 'സമ്മർദ്ദഘട്ടങ്ങളിലും മനസ്സാന്നിധ്യം കൈവിടാതെ ശാന്തമായി തുടരുന്നു.',
          rightDesc: 'മറ്റുള്ളവരുടെ വികാരങ്ങളും സാഹചര്യങ്ങളുടെ സൂക്ഷ്മതകളും വേഗത്തിൽ മനസ്സിലാക്കുന്നു.',
        },
      },
    },
    courses: {
      badge: 'അക്കാദമിക് പൊരുത്തം',
      title: 'നിർദ്ദേശിച്ച കോഴ്സുകളും പ്രോഗ്രാമുകളും',
      subtitle:
        'നിങ്ങളുടെ സ്ട്രീം, RIASEC താൽപ്പര്യങ്ങൾ, ആപ്റ്റിറ്റ്യൂഡ് എന്നിവയ്ക്ക് അനുയോജ്യമായ ഡിഗ്രി പാതകൾ.',
      cardsBtn: 'കാർഡുകൾ',
      tableBtn: 'പട്ടിക',
      tracks: {
        all: {
          label: 'അനുയോജ്യമായ എല്ലാ കോഴ്സുകളും',
          desc: 'കോഴ്സ് ഡയറക്ടറിയിൽ നിന്ന് തിരഞ്ഞെടുത്ത ഏറ്റവും അനുയോജ്യമായ പ്രോഗ്രാമുകൾ',
        },
        primary: {
          label: 'പ്രൈമറി ട്രാക്ക്',
          desc: 'ഏറ്റവും ഉയർന്ന അഭിരുചി & താൽപ്പര്യ പൊരുത്തം (88–98%)',
        },
        alternative: {
          label: 'ബദൽ ട്രാക്ക്',
          desc: 'നിങ്ങളുടെ കഴിവുകൾക്ക് അനുയോജ്യമായ അനുബന്ധ കരിയർ പാതകൾ (80–87%)',
        },
        backup: {
          label: 'ബാക്കപ്പ് ട്രാക്ക്',
          desc: 'സുരക്ഷിതമായ അഡ്മിഷനും സ്ഥിരതയും നൽകുന്ന പ്രായോഗിക പ്രോഗ്രാമുകൾ (75–79%)',
        },
      },
      fitBadge: (pct) => `${pct}% പൊരുത്തം`,
      levelLabel: 'തലം:',
      categoryLabel: 'വിഭാഗം:',
      whyFits: 'ഈ കോഴ്സ് നിങ്ങൾക്ക് അനുയോജ്യമാകുന്നതെന്തുകൊണ്ട്',
      recommendationNum: (num) => `നിർദ്ദേശം #${num}`,
      curriculumMatch: 'കരിക്കുലം പൊരുത്തം',
      calibratingTitle: 'കോഴ്സ് നിർദ്ദേശങ്ങൾ ക്രമീകരിക്കുന്നു',
      calibratingDesc:
        'നിങ്ങളുടെ താൽപ്പര്യത്തിനും ആപ്റ്റിറ്റ്യൂഡിനും അനുയോജ്യമായ ഡിഗ്രി പ്രോഗ്രാമുകൾ കണ്ടെത്തുകയാണ്.',
      colCourse: 'കോഴ്സ് / ഡിഗ്രി',
      colCategory: 'വിഭാഗം',
      colTrack: 'ട്രാക്ക്',
      colFit: 'പൊരുത്തം %',
      colInsight: 'പ്രധാന ഉൾക്കാഴ്ച',
      fallbackInsight: 'ഉയർന്ന ആപ്റ്റിറ്റ്യൂഡും താൽപ്പര്യ പൊരുത്തവും',
    },
    colleges: {
      badge: 'സ്ഥാപനങ്ങളുടെ പൊരുത്തം',
      title: 'Safe, Target & Reach കോളേജുകൾ',
      subtitle: 'നിങ്ങളുടെ മാർക്ക്, ബജറ്റ്, നഗര താൽപ്പര്യങ്ങൾ എന്നിവ അടിസ്ഥാനമാക്കി തയ്യാറാക്കിയത്.',
      safeLabel: 'Safe കോളേജുകൾ',
      safeDesc: 'ഉയർന്ന പ്രവേശന സാധ്യത (മാർക്ക് ≥ കട്ട്‌ഓഫ് + 5)',
      targetLabel: 'Target കോളേജുകൾ',
      targetDesc: 'സന്തുലിതമായ മത്സര സാധ്യത (മാർക്ക് കട്ട്‌ഓഫ് ± 5 പരിധിയിൽ)',
      reachLabel: 'Reach കോളേജുകൾ',
      reachDesc: 'ഉയർന്ന ലക്ഷ്യങ്ങൾ (കട്ട്‌ഓഫിനേക്കാൾ 5-15 മാർക്ക് താഴെ)',
      emptyState: 'ഈ വിഭാഗത്തിൽ നിലവിലെ മാനദണ്ഡങ്ങൾക്ക് അനുയോജ്യമായ കോളേജുകൾ കണ്ടെത്തിയില്ല.',
      institutionSuffix: 'സ്ഥാപനം',
      perYear: '/ വർഷം',
      feeNotSet: 'വാർഷിക ഫീസ് നൽകിയിട്ടില്ല',
      examsLabel: 'പരീക്ഷകൾ:',
      cutoffLabel: 'ഏകദേശ അഡ്മിഷൻ കട്ട്‌ഓഫ്:',
      tbd: 'നിശ്ചയിക്കപ്പെടും',
      disclaimerTitle: 'ഇതൊരു മാർഗ്ഗനിർദ്ദേശം മാത്രമാണ്; അന്തിമ വിധിയല്ല. കട്ട്‌ഓഫുകൾ വർഷം തോറും മാറാം.',
      disclaimerTail: 'സീറ്റുകളുടെ എണ്ണവും സംവരണവും ഓരോ അക്കാദമിക് വർഷവും മാറാവുന്നതാണ്.',
    },
    consultantNotice: {
      badge: 'കൺസൾട്ടന്റ് തിരഞ്ഞെടുത്തവ',
      title: 'സ്ഥാപനങ്ങളുടെയും കോളേജുകളുടെയും നിർദ്ദേശങ്ങൾ',
      desc: 'നിങ്ങൾക്ക് അനുയോജ്യമായ Safe, Target, Reach കോളേജുകളുടെ പട്ടിക നിങ്ങളുടെ കരിയർ കൺസൾട്ടന്റ് 1-ഓൺ-1 സെഷനിൽ നേരിട്ട് പങ്കിടുന്നതാണ്. നിങ്ങളുടെ മാർക്കും ബജറ്റും നഗര താൽപ്പര്യവും പരിശോധിച്ചാണ് മികച്ച സ്ഥാപനങ്ങൾ തിരഞ്ഞെടുക്കുന്നത്.',
      pillar1Title: 'വ്യക്തിഗത കട്ട്‌ഓഫ് അവലോകനം',
      pillar1Desc: 'മുൻവർഷത്തെ ഔദ്യോഗിക കട്ട്‌ഓഫുകളും പ്രവേശന മാനദണ്ഡങ്ങളും വിലയിരുത്തുന്നു.',
      pillar2Title: 'പരിശോധിച്ച ക്യാമ്പസുകൾ',
      pillar2Desc: 'നിങ്ങൾ തിരഞ്ഞെടുത്ത നഗരങ്ങളും സൗകര്യങ്ങളും അടിസ്ഥാനമാക്കി തിരഞ്ഞെടുക്കുന്നു.',
      pillar3Title: 'നിഷ്പക്ഷ മാർഗ്ഗനിർദ്ദേശം',
      pillar3Desc: 'പരസ്യങ്ങളോ വാണിജ്യ താൽപ്പര്യങ്ങളോ ഇല്ലാതെ വിദ്യാർത്ഥിയുടെ ഭാവിക്ക് മാത്രം പ്രാധാന്യം.',
      footerText: 'നിങ്ങളുടെ സെഷനിൽ കൺസൾട്ടന്റ് പൂർണ്ണ കോളേജ് പട്ടിക ചർച്ച ചെയ്യുന്നതാണ്.',
      meetBtn: 'കൺസൾട്ടന്റിനെ കാണുക',
      sharedBadge: 'വിദ്യാർത്ഥി സെഷനിൽ ലഭ്യമാണ്',
    },
    unlockCard: {
      badge: 'കരിയറുകൾ, കോളേജുകൾ & മെന്റർഷിപ്പ് അൺലോക്ക് ചെയ്യുക',
      title: 'പൂർണ്ണമായ ചിത്രം കാണാൻ തയ്യാറാണോ?',
      oneTimeGst: 'ഒറ്റത്തവണ പേയ്‌മെന്റ് · GST ഉൾപ്പെടെ',
      desc: 'നിങ്ങളുടെ താൽപ്പര്യവും ആപ്റ്റിറ്റ്യൂഡ് സ്കോറുകളും തയ്യാറാണ്. വ്യക്തിഗത കരിയർ നിർദ്ദേശങ്ങളും കോളേജ് പട്ടികയും 45 മിനിറ്റ് 1-ഓൺ-1 മെന്റർ സെഷനും അൺലോക്ക് ചെയ്യുക.',
      features: [
        'അനുയോജ്യമായ മികച്ച 6 കരിയർ പാതകൾ',
        'കട്ട്‌ഓഫ് സഹിതം Safe / Target / Reach കോളേജുകൾ',
        'വിദഗ്ധ മെന്ററുമായി 45 മിനിറ്റ് വീഡിയോ കൺസൾട്ടേഷൻ',
        'പ്രത്യേക കരിയർ റോഡ്‌മാപ്പ് (Primary & Backup)',
        '5 നിഷ്പക്ഷ വ്യക്തിത്വ സ്വഭാവ സ്പെക്ട്രങ്ങൾ',
        'മെന്ററുമായി 30 ദിവസത്തെ നേരിട്ടുള്ള ചാറ്റ് പിന്തുണ',
      ],
      guarantee: 'സെഷൻ നടന്നില്ലെങ്കിൽ 14 ദിവസത്തിനുള്ളിൽ പൂർണ്ണ റീഫണ്ട് ഗ്യാരണ്ടി',
      cta: (price) => `കരിയർ പ്ലാൻ അൺലോക്ക് ചെയ്യുക · ${price}`,
    },
    shareModal: {
      title: 'മാതാപിതാക്കളുമായി പങ്കിടുക',
      subtitle: 'നിങ്ങളുടെ റിപ്പോർട്ടിന്റെ റീഡ്-ഓൺലി ലിങ്ക്',
      desc: 'സൈൻ അപ്പ് ചെയ്യാതെ തന്നെ മാതാപിതാക്കൾക്ക് ബ്രൗസറിലൂടെ നിങ്ങളുടെ റിപ്പോർട്ട് നേരിട്ട് കാണാൻ സാധിക്കും.',
      generating: 'സുരക്ഷിത ലിങ്ക് തയ്യാറാക്കുന്നു...',
      copy: 'കോപ്പി',
      copied: 'കോപ്പി ചെയ്തു!',
      valid7Days: '7 ദിവസത്തേക്ക് സാധുതയുണ്ട്',
      privacyNote: 'വായിക്കാൻ മാത്രം അനുമതി. ടെസ്റ്റ് ഉത്തരങ്ങളും ലോഗിനും സുരക്ഷിതമാണ്.',
      done: 'പൂർത്തിയായി',
    },
  },

  hi: {
    testIntro: {
      profileIntake: 'प्रोफ़ाइल विवरण',
      answersPrivateAutosaved: 'उत्तर निजी और स्वतः सहेजे जाते हैं',
      ugBadge: 'अंडरग्रेजुएट (UG) मूल्यांकन',
      pgBadge: 'पोस्टग्रेजुएट (PG) मूल्यांकन',
      heroTitle: (parts, mins) => `आपका टेस्ट: ${parts} भाग, लगभग ${mins} मिनट।`,
      heroDesc:
        'अपना समय लें और स्वाभाविक रूप से उत्तर दें। साइकोमेट्रिक अनुभागों में कोई सही या गलत उत्तर नहीं है — यह केवल आपके सोचने और काम करने के तरीके का ईमानदार प्रतिबिंब है।',
      pauseTitle: 'कभी भी रोकें',
      pauseDesc: 'हर क्लिक के बाद उत्तर सेव हो जाते हैं। जहाँ छोड़ा था वहीं से फिर शुरू करें।',
      noTrapTitle: 'कोई उलझाने वाले प्रश्न नहीं',
      noTrapDesc: 'निष्पक्ष स्कोरिंग। हम विश्लेषणात्मक और रचनात्मक दोनों क्षमताओं को महत्व देते हैं।',
      privateTitle: '100% निजी',
      privateDesc: 'कोचिंग संस्थानों या टेलीमार्केटिंग कॉल सेंटरों के साथ कभी साझा नहीं किया जाता।',
      sectionsOverview: 'टेस्ट अनुभागों का विवरण',
      timedBadge: 'समयबद्ध',
      keyboardTitle: 'डेस्कटॉप शॉर्टकट:',
      keyboardRating: 'रेटिंग के लिए,',
      keyboardAptitude: 'एप्टीट्यूड विकल्पों के लिए, और',
      keyboardNext: 'अगले प्रश्न के लिए।',
      guidelinesNote: 'शुरू करके, आप हमारे शांत परीक्षण दिशानिर्देशों से सहमत होते हैं।',
      loadingBtn: 'सत्र लोड हो रहा है...',
      resumeBtn: 'टेस्ट फिर से शुरू करें',
      startBtn: 'टेस्ट शुरू करें',
      sections: {
        interests: {
          title: 'रुचियाँ और गतिविधियाँ',
          desc: 'जानें कि आप स्वाभाविक रूप से किस तरह के काम, शौक और गतिविधियाँ पसंद करते हैं।',
          timing: '~10 मिनट',
          items: '60 प्रश्न',
        },
        aptitude: {
          title: 'योग्यता और तर्कशक्ति (Aptitude)',
          desc: 'तार्किक, मौखिक समझ और स्थानिक समस्या-समाधान क्षमताओं का वस्तुनिष्ठ मूल्यांकन।',
          timing: '12 मिनट',
          items: '20 प्रश्न · समयबद्ध',
        },
        personality: {
          title: 'कार्यशैली और व्यक्तित्व',
          desc: '5 निष्पक्ष स्पेक्ट्रम के माध्यम से अपनी स्वाभाविक कार्यशैली और व्यवहार को समझें।',
          timing: '~8 मिनट',
          items: '40 प्रश्न',
        },
        values: {
          title: 'मुख्य करियर मूल्य',
          desc: 'जानें कि आपके लिए वास्तव में क्या मायने रखता है: स्थिरता, आय वृद्धि, स्वतंत्रता या सामाजिक प्रभाव।',
          timing: '~5 मिनट',
          items: '20 प्रश्न',
        },
        domain: {
          title: 'डोमेन और विश्लेषणात्मक ज्ञान',
          desc: 'पोस्टग्रेजुएट विशेषज्ञता के लिए अपनी नैदानिक तर्कशक्ति और अवधारणाओं का मूल्यांकन करें।',
          timing: '10 मिनट',
          items: '30 प्रश्न · समयबद्ध',
        },
      },
    },
    testEngine: {
      restoringSession: 'आपका टेस्ट सत्र लोड हो रहा है...',
      offlineBanner:
        'आप ऑफ़लाइन हैं। उत्तर इस डिवाइस पर सुरक्षित सहेजे गए हैं और ऑनलाइन होते ही अपने आप सिंक हो जाएंगे।',
      questionOf: (current, total) => `प्रश्न ${current} / ${total}`,
      saving: 'सेव हो रहा है...',
      saved: 'सेव हो गया ✓',
      saveAndExit: 'सेव करें और बाहर निकलें',
      interestsLabel: 'रुचियाँ और गतिविधियाँ',
      categoryLabel: (subType) => `श्रेणी: ${subType}`,
      questionLabel: 'प्रश्न',
      rate1to5: '1 से 5 तक रेट करें',
      multipleChoice: 'बहुविकल्पीय (A-D)',
      likertLabels: [
        'पूर्णतः असहमत',
        'असहमत',
        'तटस्थ',
        'सहमत',
        'पूर्णतः सहमत',
      ],
      mobileDisagree: '1: असहमत',
      mobileAgree: '5: सहमत',
      previous: 'पिछला',
      pressEnterPrefix: 'आगे बढ़ने के लिए',
      pressEnterSuffix: 'दबाएं',
      completeSection: 'अनुभाग पूरा करें',
      skipQuestion: 'प्रश्न छोड़ें',
      nextQuestion: 'अगला प्रश्न',
      noQuestions: 'इस अनुभाग के लिए कोई प्रश्न उपलब्ध नहीं है।',
      footerNote:
        'आपके निजी छात्र सत्र में स्वतः सहेजा जा रहा है · आप कभी भी टैब बंद करके बाद में जारी रख सकते हैं',
      subTypes: {
        logical: 'तार्किक तर्कशक्ति',
        verbal: 'शाब्दिक तर्कशक्ति',
        spatial: 'स्थानिक तर्कशक्ति',
      },
      sectionNames: {
        interests: 'रुचियाँ (RIASEC)',
        aptitude: 'योग्यता और तर्कशक्ति',
        personality: 'कार्यशैली और व्यक्तित्व',
        values: 'मुख्य करियर मूल्य',
        domain: 'डोमेन और विश्लेषणात्मक ज्ञान',
      },
    },
    testBreak: {
      loadingProgress: 'अनुभाग प्रगति लोड हो रही है...',
      sectionBreakLabel: '· अनुभाग विराम',
      savedBadge: 'सेव हो गया ✓',
      allCompletedBadge: 'सभी अनुभाग पूरे हो गए!',
      sectionDoneBadge: (done, remaining) => `अनुभाग ${done} पूरा हुआ। ${remaining} शेष हैं।`,
      completedTitle: 'शानदार काम! आपका टेस्ट पूरा हो गया है।',
      savedTitle: 'बहुत बढ़िया। सभी उत्तर सहेजे गए हैं।',
      expiredNotice: (sectionName) =>
        `समयबद्ध ${sectionName} अनुभाग की समय सीमा समाप्त हो गई और इसे स्वतः सबमिट कर दिया गया। बिना उत्तर दिए गए प्रश्नों को स्किप के रूप में दर्ज किया गया।`,
      firstGlimpse: 'पहली झलक:',
      overallProgress: 'कुल टेस्ट प्रगति',
      partLabel: (num) => `भाग ${num}`,
      upNext: (num) => `आगे: अनुभाग ${num}`,
      minutesUnit: (mins) => `${mins} मिनट`,
      questionsUnit: (count) => `${count} प्रश्न`,
      timedSection: 'समयबद्ध अनुभाग',
      untimedSection: 'असीमित समय · स्वाभाविक रूप से उत्तर दें',
      viewReportBtn: 'मेरी करियर रिपोर्ट देखें',
      continueBtn: 'अगले अनुभाग पर जाएं',
      saveExitBtn: 'अभी सेव करें और बाहर निकलें',
      teasers: {
        aptitude: 'आप व्यवस्थित तर्क के साथ समस्याओं को हल करना पसंद करते हैं।',
        personality: 'आपका दृष्टिकोण कल्पनाशील और सहयोगी कार्यशैली की ओर झुकता है।',
        values: 'सामाजिक प्रभाव और बौद्धिक स्वतंत्रता आपके लिए बहुत महत्वपूर्ण हैं।',
        domain: 'आप मजबूत व्यवस्थित विश्लेषणात्मक सोच प्रदर्शित करते हैं।',
      },
    },
    report: {
      loadingReport: 'आपकी मूल्यांकन रिपोर्ट तैयार हो रही है...',
      notAvailableTitle: 'रिपोर्ट उपलब्ध नहीं है',
      notAvailableDesc:
        'इस खाते के लिए कोई मूल्यांकन परिणाम नहीं मिला। कृपया पहले टेस्ट पूरा करें।',
      retry: 'पुनः प्रयास करें',
      goToDashboard: 'डैशबोर्ड पर जाएं',
      assessmentReportBadge: 'मूल्यांकन रिपोर्ट',
      careerPlanBadge: 'करियर प्लान ✓',
      freeDiscoveryBadge: 'निःशुल्क डिस्कवरी',
      shareWithParent: 'माता-पिता के साथ साझा करें',
      shareShort: 'साझा करें',
      dashboard: 'डैशबोर्ड',
      assessmentSummary: 'मूल्यांकन सारांश',
      profileTitle: (name) => `${name} की प्रोफ़ाइल`,
      dominantHollandCode: 'प्रमुख हॉलैंड कोड',
      unlockCta: 'पूर्ण करियर प्लान अनलॉक करें (₹1,499)',
      meetConsultant: 'अपने काउंसलर से मिलें',
      share7DayLink: 'माता-पिता के साथ साझा करें (7-दिन लिंक)',
      downloadPdf: 'अंतिम रिपोर्ट डाउनलोड करें (PDF)',
      downloadPdfShort: 'PDF डाउनलोड',
      jumpToSection: 'अनुभाग पर जाएं',
      unlockChip: 'अनलॉक',
      lockedBanner: 'निःशुल्क प्लान में व्यक्तित्व, करियर और कॉलेज लॉक हैं',
      anchors: {
        interests: 'रुचियाँ (RIASEC)',
        aptitude: 'एप्टीट्यूड स्कोर',
        personality: 'व्यक्तित्व स्पेक्ट्रम',
        courses: 'सुझाए गए कोर्स',
        collegesCurated: 'कॉलेज (काउंसलर द्वारा चयनित)',
        collegesFull: 'कॉलेज (Safe/Target/Reach)',
      },
      shared: {
        loading: 'साझा की गई रिपोर्ट लोड हो रही है...',
        expiredTitle: 'लिंक समाप्त हो गया',
        unavailableTitle: 'रिपोर्ट उपलब्ध नहीं है',
        unavailableDesc: 'यह रिपोर्ट लिंक अब उपलब्ध नहीं है।',
        goHome: 'CareerChecks होम पर जाएं',
        readOnlyBanner: (name) =>
          `${name} की CareerChecks रिपोर्ट · केवल पढ़ने योग्य (माता-पिता / अभिभावक)`,
        studentResults: '· छात्र परिणाम',
        verifiedLink: 'सत्यापित छात्र लिंक',
        interestHollandCode: (code) => `रुचि हॉलैंड कोड: ${code}`,
        discoveryTitle: (name) => `${name} की करियर डिस्कवरी रिपोर्ट`,
      },
    },
    riasec: {
      badge: 'हॉलैंड कोड मूल्यांकन',
      title: 'RIASEC रुचि प्रोफ़ाइल',
      viewAsChart: 'रडार चार्ट के रूप में देखें',
      viewAsTable: 'तालिका के रूप में देखें',
      colLetter: 'अक्षर',
      colDimension: 'आयाम',
      colScore: 'स्कोर',
      colStrengths: 'प्रमुख क्षमताएं',
      ariaLabel: 'RIASEC हेक्सागोनल रडार चार्ट',
      topDimensions: 'शीर्ष आयाम:',
      types: {
        R: {
          name: 'रियलिस्टिक (R)',
          description:
            'व्यावहारिक समस्या-समाधानकर्ता जो उपकरणों, निर्माण और वास्तविक प्रणालियों के साथ काम करना पसंद करते हैं।',
        },
        I: {
          name: 'इन्वेस्टिगेटिव (I)',
          description:
            'विश्लेषणात्मक विचारक जो गहन खोज, गणितीय पहेलियों और डेटा-आधारित अंतर्दृष्टि में उत्कृष्ट हैं।',
        },
        A: {
          name: 'आर्टिस्टिक (A)',
          description:
            'रचनात्मक और सहज मन जो आत्म-अभिव्यक्ति, सौंदर्यशास्त्र और खुले डिज़ाइन से प्रेरित होते हैं।',
        },
        S: {
          name: 'सोशल (S)',
          description:
            'सहानुभूतिपूर्ण मार्गदर्शक जो शिक्षण, टीम सामंजस्य और मानव कल्याण के लिए समर्पित हैं।',
        },
        E: {
          name: 'एंटरप्राइज़िंग (E)',
          description:
            'प्रेरक नेतृत्वकर्ता जो व्यवसाय वृद्धि, प्रभाव और बड़े लक्ष्यों को प्राप्त करने से प्रेरित होते हैं।',
        },
        C: {
          name: 'कन्वेंशनल (C)',
          description:
            'व्यवस्थित योजनाकार जो सटीकता, संरचित कार्यप्रणाली और डेटा की शुद्धता पर ध्यान देते हैं।',
        },
      },
    },
    aptitude: {
      badge: 'संज्ञानात्मक योग्यता प्रोफ़ाइल',
      title: 'तर्कशक्ति उप-स्कोर',
      viewAsBars: 'बार चार्ट देखें',
      viewAsTable: 'तालिका देखें',
      colSubType: 'उप-प्रकार',
      colScore: 'स्कोर',
      colBand: 'प्रदर्शन स्तर',
      colSkills: 'परीक्षित कौशल',
      compositeTitle: 'समग्र संयुक्त योग्यता (Aptitude)',
      compositeSub: 'सभी तर्कशक्ति क्षेत्रों का समान भारित औसत',
      compositeDesc: 'तर्कशक्ति क्षेत्रों का अंकगणितीय औसत',
      bands: {
        exceptional: 'असाधारण क्षमता',
        proficient: 'दक्ष / प्रवीण',
        developing: 'विकासशील',
        exploratory: 'प्रारंभिक स्तर',
      },
      subTypes: {
        logical: {
          name: 'तार्किक तर्कशक्ति (Logical)',
          description: 'पैटर्न पहचान, नियमों का विश्लेषण और एल्गोरिदमिक निष्कर्ष।',
        },
        verbal: {
          name: 'शाब्दिक तर्कशक्ति (Verbal)',
          description: 'पाठ्य समझ, शब्दावली की बारीकियां और विश्लेषणात्मक पठन।',
        },
        spatial: {
          name: 'स्थानिक और दृश्य (Spatial)',
          description: 'मानसिक घूर्णन, 3D संरचना की समझ और ज्यामितीय जागरूकता।',
        },
      },
    },
    personality: {
      badge: 'कार्यशैली और स्वभाव',
      title: 'पांच निष्पक्ष व्यक्तित्व स्पेक्ट्रम',
      subtitle: "हर गुण एक अलग ताकत है। किसी भी छोर को 'अच्छा' या 'बुरा' नहीं आंका जाता।",
      viewAsSpectrums: 'स्पेक्ट्रम देखें',
      viewAsTable: 'तालिका देखें',
      colLeft: 'बायां छोर',
      colScore: 'स्कोर (0-100)',
      colRight: 'दायां छोर',
      colInsight: 'आपका झुकाव',
      balancedDesc: 'दोनों पूरक गुणों में संतुलित बहुमुखी प्रतिभा।',
      leaningLabel: (score) => `${score}% झुकाव`,
      spectrums: {
        reserved_outgoing: {
          leftLabel: 'अंतर्मुखी / शांत',
          rightLabel: 'बहिर्मुखी / मिलनसार',
          leftDesc: 'गहन शांत एकाग्रता, स्वतंत्र चिंतन और सार्थक एक-से-एक संवाद को महत्व देते हैं।',
          rightDesc: 'जीवंत टीमों, समूह चर्चा और नियमित संवाद से उच्च ऊर्जा प्राप्त करते हैं।',
        },
        spontaneous_organised: {
          leftLabel: 'लचीला / सहज',
          rightLabel: 'व्यवस्थित / संगठित',
          leftDesc: 'तेजी से बदलते माहौल में कामयाब होते हैं और बिना तय योजना के जल्दी ढल जाते हैं।',
          rightDesc: 'सुनियोजित कार्यप्रणाली, चेकलिस्ट और समयबद्ध योजनाओं में उत्कृष्ट रहते हैं।',
        },
        practical_imaginative: {
          leftLabel: 'व्यावहारिक',
          rightLabel: 'कल्पनाशील',
          leftDesc: 'ठोस वास्तविकता, प्रमाणित तरीकों और व्यावहारिक समाधानों पर ध्यान देते हैं।',
          rightDesc: 'नई संभावनाओं, प्रयोगात्मक सिद्धांतों और अनूठे विचारों से आकर्षित होते हैं।',
        },
        competitive_collaborative: {
          leftLabel: 'प्रतिस्पर्धी',
          rightLabel: 'सहयोगी',
          leftDesc: 'व्यक्तिगत उपलब्धियों, मानदंडों और उच्च प्रदर्शन लक्ष्यों से प्रेरित होते हैं।',
          rightDesc: 'सामूहिक सहमति, आपसी प्रोत्साहन और टीम की साझा जीत से ऊर्जा पाते हैं।',
        },
        calm_sensitive: {
          leftLabel: 'शांत',
          rightLabel: 'संवेदनशील',
          leftDesc: 'तत्काल दबाव में भी स्थिर रहते हैं और अनिश्चित स्थितियों में संयमित बने रहते हैं।',
          rightDesc: 'सूक्ष्म भावनात्मक संकेतों, टीम के माहौल और सहानुभूति के प्रति सजग रहते हैं।',
        },
      },
    },
    courses: {
      badge: 'शैक्षणिक संरेखण',
      title: 'सुझाए गए कोर्स और कार्यक्रम',
      subtitle:
        'आपकी 12वीं की स्ट्रीम, हॉलैंड RIASEC रुचियों और एप्टीट्यूड के अनुरूप चयनित डिग्री मार्ग।',
      cardsBtn: 'कार्ड्स',
      tableBtn: 'तालिका',
      tracks: {
        all: {
          label: 'सभी उपयुक्त कोर्स',
          desc: 'कोर्स निर्देशिका से अनुशंसित शीर्ष उपयुक्त डिग्री और व्यावसायिक कार्यक्रम',
        },
        primary: {
          label: 'प्राथमिक ट्रैक (Primary)',
          desc: 'उच्चतम मनोवैज्ञानिक और योग्यता संरेखण (सर्वोत्तम फिट: 88–98%)',
        },
        alternative: {
          label: 'वैकल्पिक ट्रैक (Alternative)',
          desc: 'आपकी संज्ञानात्मक क्षमताओं के अनुरूप पूरक करियर मार्ग (80–87%)',
        },
        backup: {
          label: 'बैकअप ट्रैक (Backup)',
          desc: 'विश्वसनीय प्रवेश और स्थिरता देने वाले व्यावहारिक आधार कार्यक्रम (75–79%)',
        },
      },
      fitBadge: (pct) => `${pct}% फिट`,
      levelLabel: 'स्तर:',
      categoryLabel: 'श्रेणी:',
      whyFits: 'यह कोर्स आपके लिए क्यों उपयुक्त है',
      recommendationNum: (num) => `सुझाव #${num}`,
      curriculumMatch: 'पाठ्यक्रम मिलान',
      calibratingTitle: 'अनुमानित कोर्स सुझाव तैयार किए जा रहे हैं',
      calibratingDesc:
        'हमारा इंजन आपकी योग्यता और रुचि के अनुरूप निकटतम डिग्री कार्यक्रमों की पहचान कर रहा है।',
      colCourse: 'कोर्स / डिग्री',
      colCategory: 'श्रेणी',
      colTrack: 'ट्रैक',
      colFit: 'फिट %',
      colInsight: 'मुख्य मिलान अंतर्दृष्टि',
      fallbackInsight: 'उच्च योग्यता और रुचि मिलान',
    },
    colleges: {
      badge: 'संस्थान मिलान',
      title: 'Safe, Target और Reach कॉलेज',
      subtitle: 'आपके शैक्षणिक प्रतिशत, बजट सीमा और पसंदीदा शहरों के आधार पर गणना की गई।',
      safeLabel: 'Safe कॉलेज',
      safeDesc: 'प्रवेश की उच्च संभावना (अंक ≥ कटऑफ + 5)',
      targetLabel: 'Target कॉलेज',
      targetDesc: 'संतुलित प्रतिस्पर्धी मिलान (अंक कटऑफ ± 5 के भीतर)',
      reachLabel: 'Reach कॉलेज',
      reachDesc: 'महत्वाकांक्षी लक्ष्य (अंक कटऑफ से 5-15 कम)',
      emptyState: 'इस श्रेणी में वर्तमान मानदंडों से मेल खाने वाला कोई कॉलेज नहीं मिला।',
      institutionSuffix: 'संस्थान',
      perYear: '/ वर्ष',
      feeNotSet: 'वार्षिक शुल्क दर्ज नहीं है',
      examsLabel: 'परीक्षाएं:',
      cutoffLabel: 'अनुमानित प्रवेश कटऑफ:',
      tbd: 'निर्धारित होना बाकी',
      disclaimerTitle: 'यह केवल मार्गदर्शन है, अंतिम निर्णय नहीं। कटऑफ और प्रवेश मानदंड हर वर्ष बदलते हैं।',
      disclaimerTail: 'सीट मैट्रिक्स और आरक्षण मानदंड प्रत्येक शैक्षणिक चक्र में बदल सकते हैं।',
    },
    consultantNotice: {
      badge: 'काउंसलर द्वारा चयनित',
      title: 'संस्थान और कॉलेज सुझाव',
      desc: 'आपके अनुकूल Safe, Target और Reach कॉलेजों की सूची आपके निर्धारित करियर काउंसलर द्वारा सीधे साझा की जाएगी। 1-ऑन-1 सत्र के दौरान आपके अंक, शुल्क बजट और शहर की प्राथमिकताओं के अनुसार सर्वोत्तम संस्थान चुने जाएंगे।',
      pillar1Title: 'व्यक्तिगत कटऑफ समीक्षा',
      pillar1Desc: 'पिछले आधिकारिक कटऑफ, आरक्षण श्रेणियों और प्रवेश मानदंडों का मूल्यांकन।',
      pillar2Title: 'सत्यापित कैंपस',
      pillar2Desc: 'आपके पसंदीदा शहरों और सुविधाओं के आधार पर चयनित।',
      pillar3Title: 'निष्पक्ष मार्गदर्शन',
      pillar3Desc: 'कोई व्यावसायिक प्रचार नहीं — केवल छात्र के सही फिट पर ध्यान केंद्रित।',
      footerText: 'आपके निर्धारित सत्र के दौरान आपका काउंसलर पूरी कॉलेज सूची साझा करेगा।',
      meetBtn: 'अपने काउंसलर से मिलें',
      sharedBadge: 'छात्र सत्र में उपलब्ध',
    },
    unlockCard: {
      badge: 'करियर, कॉलेज और मेंटरशिप अनलॉक करें',
      title: 'पूरी तस्वीर देखने के लिए तैयार हैं?',
      oneTimeGst: 'एकमुश्त भुगतान · GST सहित',
      desc: 'आपकी रुचि और योग्यता स्कोर तैयार हैं। व्यक्तिगत करियर सुझाव, कॉलेज सूची और विशेषज्ञ मेंटर के साथ 45 मिनट की 1-ऑन-1 रणनीति कॉल अनलॉक करें।',
      features: [
        'फिट % के साथ शीर्ष 6 करियर मार्ग',
        'कटऑफ के साथ Safe / Target / Reach कॉलेज',
        'विशेषज्ञ के साथ 1-ऑन-1 वीडियो परामर्श (45 मिनट)',
        'कस्टम करियर रोडमैप (Primary & Backup)',
        '5 निष्पक्ष व्यक्तित्व स्वभाव स्पेक्ट्रम',
        'मेंटर के साथ 30 दिनों का सीधा चैट सपोर्ट',
      ],
      guarantee: 'सत्र न होने पर 14-दिन की पूर्ण रिफंड गारंटी',
      cta: (price) => `करियर प्लान अनलॉक करें · ${price}`,
    },
    shareModal: {
      title: 'माता-पिता के साथ साझा करें',
      subtitle: 'आपकी रिपोर्ट का रीड-ओनली लिंक',
      desc: 'माता-पिता या अभिभावक बिना साइन अप किए सीधे अपने ब्राउज़र से आपकी मूल्यांकन रिपोर्ट देख सकते हैं।',
      generating: 'सुरक्षित लिंक तैयार हो रहा है...',
      copy: 'कॉपी करें',
      copied: 'कॉपी हो गया!',
      valid7Days: '7 दिनों के लिए मान्य',
      privacyNote: 'केवल पढ़ने योग्य। टेस्ट के उत्तर और व्यक्तिगत लॉगिन सुरक्षित हैं।',
      done: 'पूर्ण',
    },
  },
};

export function getLocalizedHeadlineInsight(
  topLetters: RiasecLetter[],
  lang: SupportedLanguage,
  fallbackEnglish: string
): string {
  if (lang === 'en' || topLetters.length < 3) return fallbackEnglish;
  const [first, second, third] = topLetters;
  const riasecTypes = UI_TRANSLATIONS[lang].riasec.types;

  if (lang === 'ml') {
    if (first === 'I' && second === 'A') {
      return 'ആഴത്തിലുള്ള വിശകലന ചിന്തയും സർഗ്ഗാത്മകമായ ഡിസൈനും പര്യവേക്ഷണവും സംയോജിപ്പിക്കുന്ന അന്വേഷണാത്മക സ്രഷ്ടാവ്.';
    }
    if (first === 'I' && second === 'R') {
      return 'സങ്കീർണ്ണമായ യന്ത്രസംവിധാനങ്ങളും കമ്പ്യൂട്ടിംഗ് ആർക്കിടെക്ചറും ഡാറ്റാ പൈപ്പ്‌ലൈനുകളും വിശകലനം ചെയ്യുന്നതിൽ മികവുള്ള പ്രായോഗിക ചിന്തകൻ.';
    }
    if (first === 'A' && second === 'S') {
      return 'കഥപറച്ചിൽ, മനുഷ്യബന്ധങ്ങൾ, ആവിഷ്കാര മാധ്യമങ്ങൾ എന്നിവയിലൂടെ സമൂഹത്തിന് പ്രചോദനമാകുന്ന ആശയവിനിമയക്കാരൻ.';
    }
    if (first === 'E' && second === 'S') {
      return 'ടീമുകളെ ഒരുമിപ്പിക്കുകയും ലക്ഷ്യങ്ങളിലേക്ക് നയിക്കുകയും ചെയ്യുന്ന പ്രചോദനാത്മക നേതാവ്.';
    }
    if (first === 'E' && second === 'C') {
      return 'വിപണികളെയും പ്രവർത്തനങ്ങളെയും ചിട്ടയായി നയിച്ച് വലിയ ലക്ഷ്യങ്ങൾ നേടുന്ന തന്ത്രജ്ഞൻ.';
    }
    if (first === 'R' && second === 'I') {
      return 'സൈദ്ധാന്തിക ആശയങ്ങളെ കൃത്യതയോടെ ഭൗതികവും ഡിജിറ്റലുമായ സംവിധാനങ്ങളാക്കി മാറ്റുന്ന സാങ്കേതിക നിർമ്മാതാവ്.';
    }
    if (first === 'C') {
      return 'കൃത്യതയിലും ചിട്ടയായ പ്രവർത്തനത്തിലും ഡാറ്റാ ശുദ്ധിയിലും അസാധാരണ മികവുള്ള പ്രശ്നപരിഹാരകൻ.';
    }
    return `${riasecTypes[first].name} - ${riasecTypes[second].name} - ${riasecTypes[third].name} എന്നീ കഴിവുകൾ സംയോജിക്കുന്ന ഉയർന്ന സാധ്യതയുള്ള പ്രൊഫൈൽ.`;
  }

  // Hindi
  if (first === 'I' && second === 'A') {
    return 'एक खोजी रचनाकार जो गहन विश्लेषणात्मक जांच को आधुनिक डिज़ाइन और स्वतंत्र सोच के साथ जोड़ता है।';
  }
  if (first === 'I' && second === 'R') {
    return 'एक व्यावहारिक सिस्टम विचारक जो जटिल मशीनरी, कंप्यूटिंग आर्किटेक्चर और डेटा पाइपलाइनों को समझने में उत्कृष्ट है।';
  }
  if (first === 'A' && second === 'S') {
    return 'एक सहानुभूतिपूर्ण संवादकर्ता जो प्रभावशाली कहानी, मानवीय जुड़ाव और रचनात्मक मीडिया से समाज को आगे बढ़ाता है।';
  }
  if (first === 'E' && second === 'S') {
    return 'एक प्रेरक नेतृत्वकर्ता जो टीमों को एकजुट करता है, सहमति बनाता है और साझा सफलता की ओर आगे बढ़ाता है।';
  }
  if (first === 'E' && second === 'C') {
    return 'एक अनुशासित रणनीतिकार जो बाज़ारों को समझने, संचालन बढ़ाने और बड़े लक्ष्यों को पूरा करने में माहिर है।';
  }
  if (first === 'R' && second === 'I') {
    return 'एक व्यवस्थित तकनीकी निर्माता जो सैद्धांतिक अवधारणाओं को ठोस भौतिक और डिजिटल प्रणालियों में बदलता है।';
  }
  if (first === 'C') {
    return 'एक व्यवस्थित समस्या-समाधानकर्ता जिसकी सूक्ष्म विवरण, कार्यप्रणाली और डेटा शुद्धता में असाधारण पकड़ है।';
  }
  return `एक उच्च क्षमता वाला ${riasecTypes[first].name} - ${riasecTypes[second].name} - ${riasecTypes[third].name} प्रोफ़ाइल।`;
}

const COURSE_REASON_TRANSLATIONS: Record<string, { ml: string; hi: string }> = {
  'Strong match for your scientific inquiry and Investigative problem solving.': {
    ml: 'നിങ്ങളുടെ ശാസ്ത്രീയ അന്വേഷണ താൽപ്പര്യത്തിനും പ്രശ്നപരിഹാര മികവിനും അനുയോജ്യം.',
    hi: 'आपकी वैज्ञानिक जिज्ञासा और विश्लेषणात्मक समस्या-समाधान क्षमता के लिए मजबूत मिलान।',
  },
  'Aligns with your empathetic, patient-centric human care values (Social dimension).': {
    ml: 'നിങ്ങളുടെ സഹാനുഭൂതിയും സേവനമനോഭാവവുമായി (Social) യോജിക്കുന്നു.',
    hi: 'आपकी सहानुभूतिपूर्ण और सेवा-केंद्रित मानवीय मूल्यों (Social आयाम) से मेल खाता है।',
  },
  'Well-suited for clinical diagnostic terminology and patient communication.': {
    ml: 'രോഗനിർണ്ണയ ആശയവിനിമയത്തിനും മെഡിക്കൽ പഠനത്തിനും അനുയോജ്യം.',
    hi: 'नैदानिक शब्दावली और रोगी संवाद के लिए उपयुक्त।',
  },
  'Demonstrates high readiness for competitive medical curriculum.': {
    ml: 'മത്സരാധിഷ്ഠിത മെഡിക്കൽ പാഠ്യപദ്ധതിക്കുള്ള ഉയർന്ന സന്നദ്ധത കാണിക്കുന്നു.',
    hi: 'प्रतिस्पर्धी मेडिकल पाठ्यक्रम के लिए उच्च तैयारी दर्शाता है।',
  },
  'Exceptional fit for your logical deduction and algorithmic problem-solving ability.': {
    ml: 'നിങ്ങളുടെ ലോജിക്കൽ ചിന്താശേഷിക്കും അൽഗോരിതമിക് പ്രശ്നപരിഹാരത്തിനും അനുയോജ്യം.',
    hi: 'आपकी तार्किक और एल्गोरिदमिक समस्या-समाधान क्षमता के लिए बेहतरीन फिट।',
  },
  'Matches your drive to build innovative software architectures and smart systems.': {
    ml: 'നൂതന സോഫ്റ്റ്‌വെയറും സ്മാർട്ട് സിസ്റ്റങ്ങളും നിർമ്മിക്കാനുള്ള താൽപ്പര്യത്തിന് യോജിക്കുന്നു.',
    hi: 'नवीन सॉफ्टवेयर आर्किटेक्चर और स्मार्ट सिस्टम बनाने की आपकी रुचि से मेल खाता है।',
  },
  'Directly matches your hands-on, practical engineering drive (Realistic dimension).': {
    ml: 'നിങ്ങളുടെ പ്രായോഗിക എഞ്ചിനീയറിംഗ് താൽപ്പര്യവുമായി (Realistic) നേരിട്ട് യോജിക്കുന്നു.',
    hi: 'आपकी व्यावहारिक इंजीनियरिंग रुचि (Realistic आयाम) से सीधे मेल खाता है।',
  },
  'Leverages your strong 3D spatial visualization for physical systems.': {
    ml: 'ഭൗതിക സംവിധാനങ്ങൾക്കായുള്ള നിങ്ങളുടെ 3D സ്പേഷ്യൽ ചിന്തയെ പ്രയോജനപ്പെടുത്തുന്നു.',
    hi: 'भौतिक प्रणालियों के लिए आपकी मजबूत 3D स्थानिक कल्पना शक्ति का उपयोग करता है।',
  },
  'Directly benefits from your solid logical deduction and structured analytical thinking.': {
    ml: 'നിങ്ങളുടെ മികച്ച ലോജിക്കൽ, വിശകലന ചിന്താശേഷി ഇതിന് ഗുണം ചെയ്യും.',
    hi: 'आपकी ठोस तार्किक और व्यवस्थित विश्लेषणात्मक सोच से सीधा लाभ मिलता है।',
  },
  'Excellent bridge between your creative visual eye and digital software development.': {
    ml: 'നിങ്ങളുടെ സർഗ്ഗാത്മക ഡിസൈൻ കഴിവും സോഫ്റ്റ്‌വെയർ വികസനവും തമ്മിലുള്ള മികച്ച പാലം.',
    hi: 'आपकी रचनात्मक दृष्टि और डिजिटल सॉफ्टवेयर विकास के बीच बेहतरीन सेतु।',
  },
  'High-growth computing program preparing for versatile software engineering careers.': {
    ml: 'വിവിധ സോഫ്റ്റ്‌വെയർ കരിയറുകൾക്കായി തയ്യാറാക്കുന്ന വളർച്ചയുള്ള കമ്പ്യൂട്ടിംഗ് പ്രോഗ്രാം.',
    hi: 'विविध सॉफ्टवेयर इंजीनियरिंग करियर के लिए तैयार करने वाला उच्च-विकास कंप्यूटिंग कार्यक्रम।',
  },
  'Capitalizes on your high Enterprising score: natural leadership, initiative, and drive.': {
    ml: 'നിങ്ങളുടെ ഉയർന്ന നേതൃത്വവും സംരംഭകത്വ (Enterprising) കഴിവും പ്രയോജനപ്പെടുത്തുന്നു.',
    hi: 'आपके उच्च एंटरप्राइज़िंग स्कोर: स्वाभाविक नेतृत्व और पहल शक्ति का लाभ उठाता है।',
  },
  'Strong match for business communication, negotiation, and corporate management.': {
    ml: 'ബിസിനസ് ആശയവിനിമയത്തിനും കോർപ്പറേറ്റ് മാനേജ്‌മെന്റിനും മികച്ച പൊരുത്തം.',
    hi: 'व्यावसायिक संचार, बातचीत और कॉर्पोरेट प्रबंधन के लिए मजबूत मिलान।',
  },
  'Blends executive business decision-making with quantitative data intelligence.': {
    ml: 'ബിസിനസ് തീരുമാനങ്ങളെ ഡാറ്റാ വിശകലനവുമായി സംയോജിപ്പിക്കുന്നു.',
    hi: 'व्यावसायिक निर्णय लेने की क्षमता को मात्रात्मक डेटा इंटेलिजेंस के साथ जोड़ता है।',
  },
  'Strong alignment with your Conventional score: meticulous detail, structure, and accuracy.': {
    ml: 'നിങ്ങളുടെ ചിട്ടയായ പ്രവർത്തനവും കൃത്യതയുമായി (Conventional) ശക്തമായി യോജിക്കുന്നു.',
    hi: 'आपके कन्वेंशनल स्कोर: सूक्ष्म विवरण, संरचना और सटीकता के साथ मजबूत तालमेल।',
  },
  'Prestigious global professional accounting track with direct international industry recognition.': {
    ml: 'അന്താരാഷ്ട്ര അംഗീകാരമുള്ള പ്രൊഫഷണൽ അക്കൗണ്ടിംഗ് പാത.',
    hi: 'प्रत्यक्ष अंतर्राष्ट्रीय मान्यता वाला प्रतिष्ठित वैश्विक पेशेवर लेखा ट्रैक।',
  },
  'Reliable commercial foundation for banking, taxation, and corporate financial management.': {
    ml: 'ബാങ്കിംഗ്, ടാക്സേഷൻ, ഫിനാൻഷ്യൽ മാനേജ്‌മെന്റ് എന്നിവയ്ക്കുള്ള വിശ്വസനീയ അടിത്തറ.',
    hi: 'बैंकिंग, कराधान और कॉर्पोरेट वित्तीय प्रबंधन के लिए विश्वसनीय वाणिज्यिक आधार।',
  },
  'Strong alignment with scientific research, laboratory inquiry, and bio-molecular study.': {
    ml: 'ശാസ്ത്രീയ ഗവേഷണം, ലാബ് പഠനം, ബയോ-മോളിക്യുലാർ പഠനം എന്നിവയുമായി യോജിക്കുന്നു.',
    hi: 'वैज्ञानिक अनुसंधान, प्रयोगशाला जांच और जैव-आणविक अध्ययन के साथ मजबूत तालमेल।',
  },
  'Direct pharmaceutical science pathway with high healthcare impact and research opportunities.': {
    ml: 'ആരോഗ്യരംഗത്തും ഗവേഷണത്തിലും മികച്ച അവസരങ്ങളുള്ള ഫാർമസ്യൂട്ടിക്കൽ സയൻസ് പാത.',
    hi: 'उच्च स्वास्थ्य सेवा प्रभाव और अनुसंधान अवसरों वाला प्रत्यक्ष फार्मास्युटिकल विज्ञान मार्ग।',
  },
  'Specialized scientific degree preparing for bio-tech, diagnostics, and pharmaceutical industries.': {
    ml: 'ബയോ-ടെക്, ഡയഗ്നോസ്റ്റിക്സ്, ഫാർമ വ്യവസായങ്ങൾക്കുള്ള പ്രത്യേക ശാസ്ത്ര ബിരുദം.',
    hi: 'बायो-टेक, डायग्नोस्टिक्स और फार्मास्युटिकल उद्योगों के लिए विशेष वैज्ञानिक डिग्री।',
  },
  'Channels your creative imagination, visual aesthetics, and artistic design eye.': {
    ml: 'നിങ്ങളുടെ ഭാവനയും കലാപരമായ ഡിസൈൻ കാഴ്ചപ്പാടും പ്രയോജനപ്പെടുത്തുന്നു.',
    hi: 'आपकी रचनात्मक कल्पना, दृश्य सौंदर्य और कलात्मक डिज़ाइन दृष्टि को दिशा देता है।',
  },
  'Backed by your solid 3D spatial visualization and drafting aptitude.': {
    ml: 'നിങ്ങളുടെ ശക്തമായ 3D സ്പേഷ്യൽ വിഷ്വലൈസേഷൻ ഇതിന് പിന്തുണ നൽകുന്നു.',
    hi: 'आपकी मजबूत 3D स्थानिक कल्पना और ड्राफ्टिंग योग्यता द्वारा समर्थित।',
  },
  'Matches your expressive communication, storytelling, and media analysis talent.': {
    ml: 'നിങ്ങളുടെ ആശയവിനിമയ, കഥപറച്ചിൽ, മീഡിയ വിശകലന മികവുമായി യോജിക്കുന്നു.',
    hi: 'आपकी अभिव्यक्तिपूर्ण संवाद, कहानी कहने और मीडिया विश्लेषण प्रतिभा से मेल खाता है।',
  },
  'Dynamic career path spanning broadcasting, digital media, and public communication.': {
    ml: 'ബ്രോഡ്‌കാസ്റ്റിംഗ്, ഡിജിറ്റൽ മീഡിയ, പബ്ലിക് കമ്മ്യൂണിക്കേഷൻ രംഗങ്ങളിലെ ചലനാത്മക പാത.',
    hi: 'प्रसारण, डिजिटल मीडिया और जनसंचार में फैला गतिशील करियर मार्ग।',
  },
  'Meaningful human-service focus supporting community welfare and hospitality management.': {
    ml: 'സാമൂഹിക ക്ഷേമത്തിനും ഹോസ്പിറ്റാലിറ്റി മാനേജ്‌മെന്റിനും പ്രാധാന്യം നൽകുന്ന പാത.',
    hi: 'सामुदायिक कल्याण और आतिथ्य प्रबंधन का समर्थन करने वाला सार्थक सेवा-केंद्रित मार्ग।',
  },
  'Demonstrates solid alignment with your overall cognitive test profile and career values.': {
    ml: 'നിങ്ങളുടെ മൊത്തത്തിലുള്ള ടെസ്റ്റ് പ്രൊഫൈലും കരിയർ മൂല്യങ്ങളുമായി മികച്ച പൊരുത്തം.',
    hi: 'आपकी समग्र संज्ञानात्मक टेस्ट प्रोफ़ाइल और करियर मूल्यों के साथ ठोस संरेखण।',
  },
};

export function translateCourseReason(reason: string, lang: SupportedLanguage): string {
  if (lang === 'en') return reason;
  const exact = COURSE_REASON_TRANSLATIONS[reason];
  if (exact) return exact[lang];

  const prefix = 'Directly matches your stated interest in ';
  if (reason.startsWith(prefix)) {
    const interest = reason.slice(prefix.length, -1);
    return lang === 'ml'
      ? `${interest} എന്ന വിഷയത്തിലുള്ള നിങ്ങളുടെ താൽപ്പര്യവുമായി നേരിട്ട് യോജിക്കുന്നു.`
      : `${interest} में आपकी बताई गई रुचि से सीधे मेल खाता है।`;
  }
  return reason;
}
