/* ==========================================================================
   Ariel Daniely — Ultra-Modern Auto-Updating GitHub Portfolio Engine
   ========================================================================== */

(() => {
  'use strict';

  const CFG = window.PORTFOLIO_CONFIG || {};
  const DEFAULT_USERNAME = CFG.username || 'arieldaniely';

  function resolveUsername() {
    const params = new URLSearchParams(window.location.search);
    const queryUser = params.get('user');
    if (queryUser && /^[a-zA-Z0-9-]+$/.test(queryUser)) return queryUser;

    const host = window.location.hostname.toLowerCase();
    if (host.endsWith('.github.io')) {
      const sub = host.replace('.github.io', '');
      if (sub && sub !== 'www') return sub;
    }
    return DEFAULT_USERNAME;
  }

  const USERNAME = resolveUsername();
  const CACHE_KEY = `gh_portfolio_cache_v3_${USERNAME.toLowerCase()}`;
  const CACHE_TTL_MS = 15 * 60 * 1000;
  const SNAPSHOT_URL = './data/github-snapshot.json';

  const BLACKLIST_SET = new Set(
    (Array.isArray(CFG.blacklist) ? CFG.blacklist : ['arieldaniely', 'arieldaniely.github.io']).map((n) =>
      String(n).toLowerCase().trim()
    )
  );
  const BLACKLIST_PATTERNS = Array.isArray(CFG.blacklistPatterns) ? CFG.blacklistPatterns : [];
  const FEATURED_LIST = (Array.isArray(CFG.featured) ? CFG.featured : []).map((n) => String(n).toLowerCase().trim());
  const REPO_IMAGE_OVERRIDES = Object.fromEntries(
    Object.entries(CFG.repoImages || {}).map(([k, v]) => [k.toLowerCase().trim(), v])
  );
  const REPO_COVER_FALLBACKS = new Set(
    (Array.isArray(CFG.repoCoverFallbacks) ? CFG.repoCoverFallbacks : []).map((name) => name.toLowerCase())
  );
  const landingPageEntries = USERNAME.toLowerCase() === DEFAULT_USERNAME.toLowerCase()
    ? Object.entries(CFG.projectLandingPages || {})
    : [];
  const PROJECT_LANDING_PAGES = new Map(landingPageEntries.map(([name, landing]) => [name.toLowerCase(), landing]));
  const LANDING_PROJECT_NAMES = new Map(
    landingPageEntries.map(([name, landing]) => [landing.repo.toLowerCase(), name])
  );

  // =========================================================================
  // Crisp Vector SVG Icon Library (Zero Emojis)
  // =========================================================================

  const ICON_PATHS = {
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    gitFork: '<circle cx="12" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><path d="M18 9v2c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V9"/><path d="M12 12v3"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    arrowUpRight: '<path d="M7 17L17 7M7 7h10v10"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    building: '<rect x="4" y="2" width="16" height="20" rx="2" ry="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    pin: '<line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>',
    archive: '<rect x="2" y="4" width="20" height="5" rx="1"/><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/>',
    gitCommit: '<circle cx="12" cy="12" r="3"/><line x1="3" y1="12" x2="9" y2="12"/><line x1="15" y1="12" x2="21" y2="12"/>',
    gitPR: '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7"/><line x1="6" y1="9" x2="6" y2="21"/>',
    tag: '<path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/>',
    folderGit: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    alertCircle: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
    activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    sparkles: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
  };

  function icon(name, size = 14) {
    const body = ICON_PATHS[name] || ICON_PATHS.folderGit;
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  // GitHub official language colors
  const LANG_COLORS = {
    JavaScript: '#f1e05a',
    TypeScript: '#3178c6',
    Python: '#3572A5',
    HTML: '#e34c26',
    CSS: '#563d7c',
    SCSS: '#c6538c',
    Dart: '#00B4AB',
    Java: '#b07219',
    Kotlin: '#A97BFF',
    'C#': '#178600',
    'C++': '#f34b7d',
    C: '#555555',
    Go: '#00ADD8',
    Rust: '#dea584',
    PHP: '#4F5D95',
    Ruby: '#701516',
    Swift: '#F05138',
    Shell: '#89e051',
    PowerShell: '#012456',
    Vue: '#41b883',
    Svelte: '#ff3e00',
    'Jupyter Notebook': '#DA5B0B',
    SQL: '#e38c00',
    TeX: '#3D6117',
    Markdown: '#083fa1',
    Dockerfile: '#384d54',
    Batchfile: '#C1F12E',
  };

  const BANNER_GRADIENTS = [
    'linear-gradient(135deg, #0ea5e9 0%, #4f46e5 100%)',
    'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
    'linear-gradient(135deg, #06b6d4 0%, #2563eb 100%)',
    'linear-gradient(135deg, #10b981 0%, #0284c7 100%)',
    'linear-gradient(135deg, #f59e0b 0%, #e11d48 100%)',
    'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
    'linear-gradient(135deg, #14b8a6 0%, #4f46e5 100%)',
    'linear-gradient(135deg, #3b82f6 0%, #06b6d4 100%)',
  ];

  // Translations (Hebrew RTL + English LTR)
  const I18N = {
    he: {
      navPages: 'דפי GitHub Pages',
      navProjects: 'פרויקטים',
      navActivity: 'פעילות ב-GitHub',
      navStack: 'טכנולוגיות',
      quickSearch: 'חיפוש מהיר',
      cmdPlaceholder: 'חפש פרויקט, דף GitHub Pages או פעולה...',
      syncing: 'מסנכרן נתונים מ-GitHub...',
      syncedLive: 'מסונכרן בזמן אמת מ-GitHub',
      syncedSnapshot: 'נטען מגיבוי אוטומטי (Snapshot)',
      syncedCache: 'מעודכן מהזיכרון המקומי',
      defaultBio: 'מפתח תוכנה וקוד פתוח — פרויקטים, כלים דיגיטליים ואתרים חיים המתעדכנים אוטומטית ישירות מ-GitHub.',
      ctaPages: 'דפי GitHub Pages חיים',
      ctaProjects: 'לפרויקטים המובילים',
      ctaActivity: 'פעילות ב-GitHub',
      hfTitle: 'מודלים ומאגרי נתונים ב-Hugging Face',
      hfSubtitle: 'משאבים נבחרים לעיבוד שפה ולחיפוש בטקסטים תורניים בעברית ובארמית.',
      hfProfile: 'לפרופיל',
      hfEmbedding: 'הטמעת טקסט',
      hfMeivinDescription: 'פרויקט לפיתוח מודל הטמעה קל משקל לחיפוש סמנטי בטקסטים תורניים.',
      hfMeivinLink: 'למודל החיפוש של Meivin',
      hfLanguageModel: 'מודל שפה',
      hfOtzriaDescription: 'מודל להשלמת מילים חסרות בעברית, המבוסס על AlephBERT והותאם לטקסטים תורניים מפרויקט אוצריא.',
      hfOtzriaLink: 'למודל Otzria MLM',
      hfDataset: 'מאגר נתונים',
      hfLexiconTitle: 'לקסיקון ארמי־עברי',
      hfLexiconDescription: 'מאגר המקשר ערכים בארמית לפירושים בעברית, לשימוש במשימות חיפוש והשוואת טקסטים.',
      hfLexiconLink: 'למאגר הלקסיקון',
      statPages: 'דפי GitHub Pages',
      statRepos: 'פרויקטים פעילים',
      statStars: 'כוכבים (Stars)',
      statForks: 'פיצולים (Forks)',
      statFollowers: 'עוקבים',
      pagesTag: 'מתעדכן אוטומטית',
      pagesTitle: 'דפי GitHub Pages פעילים',
      pagesSubtitle: 'כל האתרים והאפליקציות שמתארחים ב-GitHub Pages תחת הפרופיל — מדורגים לפי פופולריות ופעילות, עם תצוגה מקדימה חיה.',
      projectsTag: 'דירוג חכם לפי חשיבות ופעילות',
      projectsTitle: 'פרויקטים נבחרים ומובילים',
      projectsSubtitle: 'מדורג אוטומטית לפי רמת פעילות אחרונה, פופולריות ורלוונטיות — עם חיפוש וסינון בזמן אמת.',
      searchPlaceholder: 'חיפוש לפי שם פרויקט, תיאור או תגית...',
      sortLabel: 'מיון לפי',
      sortRelevance: 'חשיבות ופעילות (מומלץ)',
      sortStars: 'הכי הרבה כוכבים',
      sortUpdated: 'עודכנו לאחרונה',
      sortForks: 'הכי הרבה פיצולים',
      sortName: 'שם (A-Z)',
      onlyPages: 'רק עם Pages',
      includeForks: 'כולל Forks',
      allLanguages: 'הכל',
      showMore: 'הצג עוד פרויקטים',
      showLess: 'הצג פחות',
      activityTag: 'סטטיסטיקות ופעילות חיה',
      activityTitle: 'פעילות ב-GitHub',
      activitySubtitle: 'תרומות, קומיטים אחרונים וגרף הפעילות הישיר מפרופיל ה-GitHub.',
      viewOnGithub: 'צפה ב-GitHub',
      contribTitle: 'מפת תרומות שנתית',
      contribTotal: 'תרומות בשנה האחרונה',
      contribLess: 'פחות',
      contribMore: 'יותר',
      readmeStatsTitle: 'כרטיסי פעילות וסטטיסטיקה',
      ghStatsCardTitle: 'סטטיסטיקות GitHub',
      ghStatStars: 'כוכבים שנצברו',
      ghStatCommits: 'קומיטים (בשנה האחרונה)',
      ghStatPrs: 'בקשות משיכה (PRs)',
      ghStatIssues: 'תקלות ודיונים (Issues)',
      ghStatContribs: 'תרומות למאגרים (בשנה האחרונה)',
      ghStatsRankLabel: 'דירוג GitHub',
      ghStatsFootnote: 'כולל מאגרים ציבוריים ופרטיים הזמינים להרשאה.',
      recentEventsTitle: 'פעילות אחרונה',
      noRecentEvents: 'אין אירועים ציבוריים זמינים כרגע.',
      pushedCommits: 'דחף קומיטים ל-',
      openedPR: 'פתח Pull Request ב-',
      createdRepo: 'יצר מאגר או ענף ב-',
      releasedVersion: 'שחרר גרסה חדשה ב-',
      starredRepo: 'סימן בכוכב את',
      updatedIssue: 'עדכן Issue ב-',
      stackTag: 'התפלגות קוד',
      stackTitle: 'שפות תכנות בפרויקטים',
      stackHint: 'לחץ על שפה כדי לסנן את הפרויקטים',
      emptyTitle: 'לא נמצאו פרויקטים תואמים',
      emptySubtitle: 'נסה לשנות את מילות החיפוש או לאפס את הסינון.',
      resetFilters: 'איפוס סינון',
      openSite: 'פתח אתר',
      landingPage: 'דף נחיתה',
      preview: 'תצוגה מקדימה',
      sourceCode: 'קוד מקור',
      liveBadge: 'GitHub Pages',
      hotBadge: 'פעיל',
      pinnedBadge: 'מומלץ',
      forkBadge: 'Fork',
      archivedBadge: 'ארכיון',
      noDescription: 'פרויקט קוד פתוח ב-GitHub.',
      noPagesYet: 'עדיין לא זוהו דפי GitHub Pages נוספים בפרופיל. ברגע שיופעל GitHub Pages במאגר כלשהו, הוא יופיע כאן אוטומטית.',
      updatedPrefix: 'עודכן',
      loadingPreview: 'טוען תצוגה מקדימה...',
      autoSyncFooter: 'מתעדכן אוטומטית מ-GitHub API',
      backToTop: 'חזרה למעלה',
      memberSince: 'ב-GitHub מאז',
      followersWord: 'עוקבים',
      followingWord: 'עוקב אחרי',
      rateLimitNotice: 'הגעת למגבלת הקריאות הזמנית של GitHub API. מוצגים הנתונים האחרונים שנשמרו.',
      errorNotice: 'לא ניתן להתחבר כרגע ל-GitHub API. בדוק את חיבור האינטרנט ונסה לרענן.',
      lastSyncedAt: 'סונכרן לאחרונה:',
      cmdLivePage: 'אתר חי',
      cmdProject: 'פרויקט',
      cmdNoResults: 'לא נמצאו תוצאות',
    },
    en: {
      navPages: 'GitHub Pages',
      navProjects: 'Projects',
      navActivity: 'GitHub Activity',
      navStack: 'Tech Stack',
      quickSearch: 'Quick Search',
      cmdPlaceholder: 'Search projects, GitHub Pages, or actions...',
      syncing: 'Syncing live from GitHub...',
      syncedLive: 'Live synced with GitHub',
      syncedSnapshot: 'Loaded from auto-sync snapshot',
      syncedCache: 'Loaded from fresh cache',
      defaultBio: 'Open-source developer — projects, tools, and live GitHub Pages auto-updating directly from GitHub.',
      ctaPages: 'Live GitHub Pages',
      ctaProjects: 'Top Projects',
      ctaActivity: 'GitHub Activity',
      hfTitle: 'Models and datasets on Hugging Face',
      hfSubtitle: 'Selected resources for language processing and search across Hebrew and Aramaic Judaic texts.',
      hfProfile: 'Visit profile',
      hfEmbedding: 'Text embedding',
      hfMeivinDescription: 'A project to develop a lightweight embedding model for semantic search in Judaic texts.',
      hfMeivinLink: 'View the Meivin retrieval model',
      hfLanguageModel: 'Language model',
      hfOtzriaDescription: 'An AlephBERT-based model adapted to fill in missing words in Hebrew Judaic texts from the Otzaria project.',
      hfOtzriaLink: 'View the Otzria MLM model',
      hfDataset: 'Dataset',
      hfLexiconTitle: 'Aramaic–Hebrew Lexicon',
      hfLexiconDescription: 'A dataset pairing Aramaic entries with Hebrew definitions for text retrieval and similarity tasks.',
      hfLexiconLink: 'View the lexicon dataset',
      statPages: 'GitHub Pages',
      statRepos: 'Active Projects',
      statStars: 'Total Stars',
      statForks: 'Total Forks',
      statFollowers: 'Followers',
      pagesTag: 'Auto-Updating',
      pagesTitle: 'Live GitHub Pages',
      pagesSubtitle: 'Every active GitHub Pages site under this profile — ranked by popularity and activity, with live preview.',
      projectsTag: 'Smart Importance & Activity Ranking',
      projectsTitle: 'Featured & Top Projects',
      projectsSubtitle: 'Automatically ranked by recent activity, popularity, and relevance — with real-time search and filtering.',
      searchPlaceholder: 'Search by project name, description, or topic...',
      sortLabel: 'Sort by',
      sortRelevance: 'Importance & Activity (Recommended)',
      sortStars: 'Most Stars',
      sortUpdated: 'Recently Updated',
      sortForks: 'Most Forks',
      sortName: 'Name (A-Z)',
      onlyPages: 'Pages Only',
      includeForks: 'Include Forks',
      allLanguages: 'All',
      showMore: 'Show more projects',
      showLess: 'Show less',
      activityTag: 'Live Statistics & Contributions',
      activityTitle: 'GitHub Activity',
      activitySubtitle: 'Contributions, recent commits, and live activity directly from the GitHub profile.',
      viewOnGithub: 'View on GitHub',
      contribTitle: 'Annual Contribution Map',
      contribTotal: 'contributions in the last year',
      contribLess: 'Less',
      contribMore: 'More',
      readmeStatsTitle: 'Activity & Statistics Cards',
      ghStatsCardTitle: 'GitHub Stats',
      ghStatStars: 'Total Stars Earned',
      ghStatCommits: 'Total Commits (last year)',
      ghStatPrs: 'Total PRs',
      ghStatIssues: 'Total Issues',
      ghStatContribs: 'Contributed to (last year)',
      ghStatsRankLabel: 'GitHub Rank',
      ghStatsFootnote: 'Includes public & authorized private repositories.',
      recentEventsTitle: 'Recent Activity',
      noRecentEvents: 'No public activity events available right now.',
      pushedCommits: 'Pushed commits to',
      openedPR: 'Opened Pull Request in',
      createdRepo: 'Created branch or repo in',
      releasedVersion: 'Published release in',
      starredRepo: 'Starred',
      updatedIssue: 'Updated issue in',
      stackTag: 'Code Breakdown',
      stackTitle: 'Languages Across Projects',
      stackHint: 'Click any language to filter projects',
      emptyTitle: 'No matching projects found',
      emptySubtitle: 'Try adjusting your search query or resetting filters.',
      resetFilters: 'Reset Filters',
      openSite: 'Open Site',
      landingPage: 'Landing page',
      preview: 'Preview',
      sourceCode: 'Source',
      liveBadge: 'GitHub Pages',
      hotBadge: 'Active',
      pinnedBadge: 'Featured',
      forkBadge: 'Fork',
      archivedBadge: 'Archived',
      noDescription: 'Open-source repository on GitHub.',
      noPagesYet: 'No additional GitHub Pages sites detected yet. Enable GitHub Pages on any repo and it will appear here automatically.',
      updatedPrefix: 'Updated',
      loadingPreview: 'Loading live preview...',
      autoSyncFooter: 'Auto-updating via GitHub API',
      backToTop: 'Back to top',
      memberSince: 'On GitHub since',
      followersWord: 'followers',
      followingWord: 'following',
      rateLimitNotice: 'GitHub API rate limit reached temporarily. Showing latest saved data.',
      errorNotice: 'Could not reach GitHub API right now. Please check your connection and try refreshing.',
      lastSyncedAt: 'Last synced:',
      cmdLivePage: 'Live Site',
      cmdProject: 'Project',
      cmdNoResults: 'No results found',
    },
  };

  // App State
  const state = {
    lang: localStorage.getItem('portfolio_lang') || 'he',
    theme: localStorage.getItem('portfolio_theme') || 'dark',
    profile: null,
    repos: [],
    events: [],
    contributionCalendar: null,
    readmeActivityImages: [],
    profileStats: null,
    activityByRepo: new Map(),
    source: 'loading',
    syncedAt: null,
    showAllProjects: false,
    mountedSections: new Set(),
    cmdActiveIndex: 0,
    cmdItems: [],
    filters: {
      search: '',
      language: 'ALL',
      sort: 'relevance',
      pagesOnly: false,
      includeForks: CFG.showForksByDefault !== false,
    },
  };

  const $ = (id) => document.getElementById(id);

  const dom = {
    navbar: $('navbar'),
    cursorAura: $('cursor-aura'),
    scrollProgress: $('scroll-progress'),
    scrollTopBtn: $('scroll-top-btn'),
    heroTypewriter: $('hero-typewriter'),
    devTerminal: $('dev-terminal'),
    termOutput: $('term-output'),
    termForm: $('term-form'),
    termInput: $('term-input'),
    marqueeTrack: $('marquee-track'),
    navBrandName: $('nav-brand-name'),
    navGithubLink: $('nav-github-link'),
    footerGithubLink: $('footer-github-link'),
    footerActivityLink: $('footer-activity-link'),
    activityGithubAnchor: $('activity-github-anchor'),
    footerName: $('footer-name'),
    refreshBtn: $('refresh-btn'),
    langToggle: $('lang-toggle'),
    langLabel: $('lang-label'),
    themeToggle: $('theme-toggle'),
    cmdTrigger: $('cmd-trigger'),
    profileAvatar: $('profile-avatar'),
    profileHandle: $('profile-handle'),
    profileLocation: $('profile-location'),
    profileName: $('profile-name'),
    profileBio: $('profile-bio'),
    profileMetaRow: $('profile-meta-row'),
    syncStatusText: $('sync-status-text'),
    noticeBanner: $('notice-banner'),
    statPages: $('stat-pages'),
    statRepos: $('stat-repos'),
    statStars: $('stat-stars'),
    statForks: $('stat-forks'),
    statFollowers: $('stat-followers'),
    pagesCountBadge: $('pages-count-badge'),
    pagesGrid: $('pages-grid'),
    langBar: $('lang-bar'),
    langLegend: $('lang-legend'),
    projectsCountBadge: $('projects-count-badge'),
    projectsGrid: $('projects-grid'),
    loadMoreWrap: $('load-more-wrap'),
    loadMoreBtn: $('load-more-btn'),
    languagePills: $('language-pills'),
    searchInput: $('search-input'),
    searchClearBtn: $('search-clear-btn'),
    sortDropdown: $('sort-dropdown'),
    sortTrigger: $('sort-trigger'),
    sortCurrentLabel: $('sort-current-label'),
    sortMenu: $('sort-menu'),
    filterPagesOnly: $('filter-pages-only'),
    filterIncludeForks: $('filter-include-forks'),
    customTooltip: $('custom-tooltip'),
    emptyState: $('empty-state'),
    resetFiltersBtn: $('reset-filters-btn'),
    lastUpdatedText: $('last-updated-text'),
    // Activity
    contribTotalPill: $('contrib-total-pill'),
    contribContainer: $('contribution-graph-container'),
    readmeActivityWidgets: $('readme-activity-widgets'),
    activityFeed: $('activity-feed'),
    // Preview Modal
    modal: $('preview-modal'),
    modalBackdrop: $('modal-backdrop'),
    modalClose: $('modal-close'),
    modalTitle: $('modal-title'),
    modalUrlLink: $('modal-url-link'),
    modalOpenExternal: $('modal-open-external'),
    previewIframe: $('preview-iframe'),
    iframeLoader: $('iframe-loader'),
    // Command Palette Modal
    cmdModal: $('cmd-modal'),
    cmdBackdrop: $('cmd-backdrop'),
    cmdInput: $('cmd-input'),
    cmdResults: $('cmd-results'),
  };

  const t = (key) => (I18N[state.lang] && I18N[state.lang][key]) || I18N.he[key] || key;

  // =========================================================================
  // Helpers & Blacklist & Smart Ranking
  // =========================================================================

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function hashString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }

  function getLangColor(lang) {
    return LANG_COLORS[lang] || '#94a3b8';
  }

  function isBlacklisted(repo) {
    if (!repo || !repo.name) return true;
    const lower = repo.name.toLowerCase();
    if (BLACKLIST_SET.has(lower)) return true;
    if (BLACKLIST_PATTERNS.some((re) => re instanceof RegExp && re.test(repo.name))) return true;
    if (!CFG.showArchivedByDefault && repo.archived) return true;
    return false;
  }

  function isProfileRootRepo(repo) {
    return repo.name.toLowerCase() === `${USERNAME.toLowerCase()}.github.io`;
  }

  function normalizeUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed)) return `https://${trimmed}`;
    return '';
  }

  function getGitHubPageUrl(repo) {
    const landing = PROJECT_LANDING_PAGES.get(repo.name.toLowerCase());
    if (landing) return landing.url;

    const homepage = normalizeUrl(repo.homepage);
    const defaultPagesUrl = isProfileRootRepo(repo)
      ? `https://${USERNAME}.github.io/`
      : `https://${USERNAME}.github.io/${repo.name}/`;

    if (repo.has_pages) return homepage || defaultPagesUrl;
    if (homepage && /\.github\.io(\/|$)/i.test(homepage)) return homepage;
    return null;
  }

  function getRepoVisualMedia(repo) {
    const lower = repo.name.toLowerCase();
    if (REPO_IMAGE_OVERRIDES[lower]) {
      return { url: REPO_IMAGE_OVERRIDES[lower], kind: 'cover' };
    }
    if (repo.usesCustomOpenGraphImage && repo.openGraphImageUrl) {
      return { url: repo.openGraphImageUrl, kind: 'cover' };
    }
    if (USERNAME.toLowerCase() === DEFAULT_USERNAME.toLowerCase() && REPO_COVER_FALLBACKS.has(lower)) {
      return { url: `./assets/covers/${encodeURIComponent(lower)}.jpg`, kind: 'cover' };
    }
    if (repo.repoIconUrl) {
      return { url: repo.repoIconUrl, kind: 'avatar' };
    }
    return null;
  }

  function buildActivityMap(events) {
    const map = new Map();
    if (!Array.isArray(events)) return map;

    const now = Date.now();
    for (const ev of events) {
      if (!ev || !ev.repo || !ev.repo.name) continue;
      const parts = ev.repo.name.split('/');
      const repoName = (parts[1] || parts[0]).toLowerCase();
      const ageDays = Math.max(0, (now - new Date(ev.created_at).getTime()) / 86400000);
      const decay = ageDays <= 14 ? 1.5 : ageDays <= 45 ? 1.0 : 0.6;

      let weight = 2;
      if (ev.type === 'PushEvent') {
        const commits = (ev.payload && Array.isArray(ev.payload.commits) ? ev.payload.commits.length : 1) || 1;
        weight = 4 + Math.min(commits, 8) * 1.5;
      } else if (ev.type === 'ReleaseEvent') {
        weight = 10;
      } else if (ev.type === 'PullRequestEvent') {
        weight = 6;
      } else if (ev.type === 'CreateEvent') {
        weight = 4;
      }

      const prev = map.get(repoName) || { score: 0, count: 0 };
      prev.score += weight * decay;
      prev.count += 1;
      map.set(repoName, prev);
    }
    return map;
  }

  function computeImportanceScore(repo) {
    const lower = repo.name.toLowerCase();
    let score = 0;

    // Manual featured list priority
    const featuredIdx = FEATURED_LIST.indexOf(lower);
    if (featuredIdx !== -1) {
      score += 220 - featuredIdx * 10;
    }

    // Pinned on GitHub Profile
    if (repo.isPinned) {
      score += 85;
    }

    // Live recent activity from GitHub Events
    const recentAct = state.activityByRepo.get(lower);
    if (recentAct) {
      score += Math.min(recentAct.score * 2.2, 95);
    }

    // Recency of pushes
    const pushedDate = new Date(repo.pushed_at || repo.updated_at || 0).getTime();
    const daysSincePush = Math.max(0, (Date.now() - pushedDate) / 86400000);
    if (daysSincePush <= 7) score += 52;
    else if (daysSincePush <= 30) score += 38;
    else if (daysSincePush <= 90) score += 24;
    else if (daysSincePush <= 180) score += 12;
    else if (daysSincePush <= 365) score += 5;

    // Popularity (stars + forks + watchers)
    const stars = repo.stargazers_count || 0;
    const forks = repo.forks_count || 0;
    score += stars * 14 + Math.log1p(stars) * 12;
    score += forks * 9;

    // Substance & polish bonuses
    if (getGitHubPageUrl(repo)) score += 20;
    if (getRepoVisualMedia(repo)) score += 14;
    if (repo.description && repo.description.trim().length > 10) score += 10;
    if (Array.isArray(repo.topics) && repo.topics.length > 0) score += Math.min(repo.topics.length * 3, 12);
    if ((repo.size || 0) > 80) score += 6;

    // Penalties for forks / archived
    if (repo.fork && !recentAct) score -= 45;
    if (repo.archived) score -= 60;

    return Math.round(score);
  }

  function isActivelyMaintained(repo) {
    const lower = repo.name.toLowerCase();
    if (state.activityByRepo.has(lower)) return true;
    const pushedDate = new Date(repo.pushed_at || repo.updated_at || 0).getTime();
    const daysSincePush = (Date.now() - pushedDate) / 86400000;
    return daysSincePush <= 21;
  }

  function formatRelativeTime(isoDate) {
    if (!isoDate) return '';
    const date = new Date(isoDate);
    const diffSec = Math.round((date.getTime() - Date.now()) / 1000);
    const absSec = Math.abs(diffSec);

    const units = [
      ['year', 31536000],
      ['month', 2592000],
      ['week', 604800],
      ['day', 86400],
      ['hour', 3600],
      ['minute', 60],
    ];

    try {
      const rtf = new Intl.RelativeTimeFormat(state.lang === 'he' ? 'he' : 'en', { numeric: 'auto' });
      for (const [unit, secondsInUnit] of units) {
        if (absSec >= secondsInUnit) {
          return rtf.format(Math.round(diffSec / secondsInUnit), unit);
        }
      }
      return rtf.format(diffSec, 'second');
    } catch {
      return date.toLocaleDateString(state.lang === 'he' ? 'he-IL' : 'en-US');
    }
  }

  function animateCounter(el, target) {
    if (!el) return;
    const end = Number(target) || 0;
    const duration = 650;
    const startTime = performance.now();
    const startVal = Number(el.dataset.current || 0);

    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + (end - startVal) * eased);
      el.textContent = current.toLocaleString();
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.dataset.current = String(end);
      }
    }
    requestAnimationFrame(step);
  }

  function formatDisplayUrl(url) {
    return url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
  }

  function getPageLabel(name, url) {
    return PROJECT_LANDING_PAGES.has(name.toLowerCase()) ? t('landingPage') : formatDisplayUrl(url);
  }

  function getMonogram(name) {
    const cleaned = name.replace(/[-_]+/g, ' ').trim();
    const parts = cleaned.split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return cleaned.slice(0, 2).toUpperCase();
  }

  // =========================================================================
  // Theme & Language
  // =========================================================================

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('portfolio_theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#040711' : '#f2f6fb');
    }
    if (state.profile && state.mountedSections.has('activity-section')) {
      renderReadmeActivityWidgets();
    }
  }

  function applyLanguage(lang) {
    state.lang = lang;
    localStorage.setItem('portfolio_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
    dom.langLabel.textContent = lang === 'he' ? 'EN' : 'עב';

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key === 'defaultBio' && state.profile && state.profile.bio) return;
      el.textContent = t(key);
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      el.setAttribute('placeholder', t(key));
    });

    if (state.profile) {
      renderAll();
    }
  }

  // =========================================================================
  // Data Fetching (Live GitHub API + Profile README + Snapshot Fallback)
  // =========================================================================

  async function fetchAllReposFromGitHub(username) {
    const allRepos = [];
    let page = 1;
    const perPage = 100;

    while (page <= 10) {
      const res = await fetch(
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=${perPage}&page=${page}&sort=updated&type=owner`,
        { headers: { Accept: 'application/vnd.github+json' } }
      );
      if (!res.ok) {
        const err = new Error(`GitHub API error: ${res.status}`);
        err.status = res.status;
        throw err;
      }
      const batch = await res.json();
      if (!Array.isArray(batch) || batch.length === 0) break;
      allRepos.push(...batch);
      if (batch.length < perPage) break;
      page += 1;
    }
    return allRepos;
  }

  async function fetchRecentEvents(username) {
    try {
      const res = await fetch(
        `https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=100`,
        { headers: { Accept: 'application/vnd.github+json' } }
      );
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  async function fetchContributionCalendar(username) {
    try {
      const res = await fetch(
        `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`
      );
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || !Array.isArray(data.contributions) || data.contributions.length === 0) return null;

      const weeks = [];
      let currentWeek = [];
      for (const item of data.contributions) {
        currentWeek.push({
          date: item.date,
          contributionCount: Number(item.count) || 0,
          level: typeof item.level === 'number' ? item.level : undefined,
        });
        if (currentWeek.length === 7) {
          weeks.push({ contributionDays: currentWeek });
          currentWeek = [];
        }
      }
      if (currentWeek.length > 0) {
        weeks.push({ contributionDays: currentWeek });
      }

      const total =
        (data.total && typeof data.total.lastYear === 'number' && data.total.lastYear) ||
        data.contributions.reduce((sum, d) => sum + (Number(d.count) || 0), 0);

      return { totalContributions: total, weeks };
    } catch {
      return null;
    }
  }

  async function fetchProfileStatsFromSvg(username) {
    const urls = [
      `https://raw.githubusercontent.com/${encodeURIComponent(username)}/${encodeURIComponent(username)}/main/profile/stats-light.svg`,
      `https://raw.githubusercontent.com/${encodeURIComponent(username)}/${encodeURIComponent(username)}/main/profile/stats-dark.svg`,
    ];

    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const text = await res.text();
        const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
        const svg = doc.querySelector('svg');
        if (!svg || doc.querySelector('parsererror')) continue;

        const pick = (testId) => {
          const el = svg.querySelector(`[data-testid="${testId}"]`);
          return el ? el.textContent.trim() : null;
        };

        let rank = pick('level-rank-icon');
        let stars = pick('stars');
        let commits = pick('commits');
        let prs = pick('prs');
        let issues = pick('issues');
        let contribs = pick('contribs');

        // Fallback to <title> and <desc> if any data-testid is missing
        const titleText = svg.querySelector('title')?.textContent || '';
        const descText = svg.querySelector('desc')?.textContent || '';
        if (!rank) {
          const m = titleText.match(/Rank:\s*([A-Z][+-]?)/i);
          if (m) rank = m[1];
        }
        if (!stars) {
          const m = descText.match(/Stars[^:]*:\s*([\d.,kKmM]+)/i);
          if (m) stars = m[1];
        }
        if (!commits) {
          const m = descText.match(/Commits[^:]*:\s*([\d.,kKmM]+)/i);
          if (m) commits = m[1];
        }
        if (!prs) {
          const m = descText.match(/PRs[^:]*:\s*([\d.,kKmM]+)/i);
          if (m) prs = m[1];
        }
        if (!issues) {
          const m = descText.match(/Issues[^:]*:\s*([\d.,kKmM]+)/i);
          if (m) issues = m[1];
        }
        if (!contribs) {
          const m = descText.match(/Contributed to[^:]*:\s*([\d.,kKmM]+)/i);
          if (m) contribs = m[1];
        }

        // Extract exact rank ring progress from SVG keyframes
        let rankProgress = 0.56;
        const styleText = svg.querySelector('style')?.textContent || '';
        const animMatch = styleText.match(
          /from\s*\{\s*stroke-dashoffset:\s*([\d.]+)[^}]*\}\s*to\s*\{\s*stroke-dashoffset:\s*([\d.]+)/i
        );
        if (animMatch) {
          const fromVal = parseFloat(animMatch[1]);
          const toVal = parseFloat(animMatch[2]);
          if (fromVal > 0 && Number.isFinite(toVal)) {
            rankProgress = Math.max(0.08, Math.min(0.96, 1 - toVal / fromVal));
          }
        }

        if (stars || commits || prs || issues || contribs || rank) {
          return {
            rank: rank || 'A',
            rankProgress,
            stars: stars || '0',
            commits: commits || '0',
            prs: prs || '0',
            issues: issues || '0',
            contribs: contribs || '0',
          };
        }
      } catch {
        // Ignore and try next variant
      }
    }
    return null;
  }

  async function fetchProfileReadmeActivityImages(username) {
    const branches = ['main', 'master'];
    let markdown = '';
    let usedBranch = 'main';

    for (const branch of branches) {
      try {
        const res = await fetch(
          `https://raw.githubusercontent.com/${encodeURIComponent(username)}/${encodeURIComponent(username)}/${branch}/README.md`
        );
        if (res.ok) {
          markdown = await res.text();
          usedBranch = branch;
          break;
        }
      } catch {
        // Ignore and try next branch
      }
    }

    if (!markdown) return [];

    const rawBase = `https://raw.githubusercontent.com/${encodeURIComponent(username)}/${encodeURIComponent(username)}/${usedBranch}/`;
    const resolveImgUrl = (src) => {
      const cleaned = src.trim().replace(/&amp;/g, '&');
      if (/^https?:\/\//i.test(cleaned)) return cleaned;
      return rawBase + cleaned.replace(/^\.?\//, '');
    };

    const sectionMatch = markdown.match(/#{1,4}[^\n]*פעילות[^\n]*github[^\n]*\n([\s\S]*?)(?=\n#{1,4}\s|$)/i);
    const targetBlock = sectionMatch ? sectionMatch[1] : markdown;

    const urls = [];
    const seen = new Set();

    // Extract Markdown images ![alt](url) — supports both absolute and relative paths
    const mdImgRegex = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
    let m;
    while ((m = mdImgRegex.exec(targetBlock)) !== null) {
      const url = resolveImgUrl(m[2]);
      if (!seen.has(url) && !/shields\.io\/badge/i.test(url)) {
        seen.add(url);
        urls.push({ alt: m[1] || 'GitHub Activity', url });
      }
    }

    // Extract HTML <img src="url"> — supports both absolute and relative paths
    const htmlImgRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
    while ((m = htmlImgRegex.exec(targetBlock)) !== null) {
      const url = resolveImgUrl(m[1]);
      if (!seen.has(url) && !/shields\.io\/badge/i.test(url)) {
        seen.add(url);
        const altMatch = m[0].match(/alt=["']([^"']*)["']/i);
        urls.push({ alt: (altMatch && altMatch[1]) || 'GitHub Activity', url });
      }
    }

    return urls.slice(0, 6);
  }

  async function fetchSnapshot() {
    if (USERNAME.toLowerCase() !== DEFAULT_USERNAME.toLowerCase()) return null;
    for (const url of [CFG.snapshotUrl, SNAPSHOT_URL].filter(Boolean)) {
      try {
        const res = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(5000) });
        if (!res.ok) continue;
        const data = await res.json();
        if (data?.profile?.login?.toLowerCase() === USERNAME.toLowerCase() && Array.isArray(data.repos)) return data;
      } catch {
        // The deployed snapshot can still be available when the repository URL fails.
      }
    }
    return null;
  }

  function mergeSnapshotEnrichments(liveRepos, snapshotRepos) {
    if (!Array.isArray(snapshotRepos) || snapshotRepos.length === 0) return liveRepos;
    const byName = new Map(snapshotRepos.map((r) => [r.name.toLowerCase(), r]));
    return liveRepos.map((repo) => {
      const snap = byName.get(repo.name.toLowerCase());
      if (!snap) return repo;
      return {
        ...repo,
        usesCustomOpenGraphImage: Boolean(snap.usesCustomOpenGraphImage),
        openGraphImageUrl: snap.openGraphImageUrl || null,
        repoIconUrl: snap.repoIconUrl || null,
        isPinned: Boolean(snap.isPinned),
      };
    });
  }

  function readCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.profile || !Array.isArray(parsed.repos)) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function writeCache(payload) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }

  function showNotice(message) {
    if (!message) {
      dom.noticeBanner.classList.add('hidden');
      dom.noticeBanner.innerHTML = '';
      return;
    }
    dom.noticeBanner.innerHTML = `${icon('alertCircle', 16)}<span>${escapeHtml(message)}</span>`;
    dom.noticeBanner.classList.remove('hidden');
  }

  function applyPayloadToState(payload, source) {
    state.profile = payload.profile;
    state.repos = payload.repos || [];
    state.events = payload.events || [];
    state.contributionCalendar = payload.contributionCalendar || state.contributionCalendar;
    state.readmeActivityImages = payload.readmeActivityImages || state.readmeActivityImages;
    if (payload.profileStats) {
      state.profileStats = payload.profileStats;
    }
    state.syncedAt = payload.fetchedAt || new Date().toISOString();
    state.source = source;
    state.activityByRepo = buildActivityMap(state.events);
  }

  async function loadData({ forceRefresh = false } = {}) {
    dom.refreshBtn.classList.add('spinning');
    dom.syncStatusText.textContent = t('syncing');
    showNotice('');

    const cached = readCache();
    const isCacheFresh = cached && Date.now() - new Date(cached.fetchedAt).getTime() < CACHE_TTL_MS;

    if (cached && !forceRefresh) {
      applyPayloadToState(cached, 'cache');
      renderAll();
      if (isCacheFresh && cached.contributionCalendar && cached.profileStats) {
        dom.refreshBtn.classList.remove('spinning');
        return;
      }
    }

    const snapshotPromise = fetchSnapshot();
    if (!state.profile) {
      const snap = await snapshotPromise;
      if (snap) {
        applyPayloadToState(snap, 'snapshot');
        renderAll();
      }
    }

    try {
      const [profileRes, liveRepos, events, readmeImages, liveCalendar, profileStats, snapshot] = await Promise.all([
        fetch(`https://api.github.com/users/${encodeURIComponent(USERNAME)}`, {
          headers: { Accept: 'application/vnd.github+json' },
        }),
        fetchAllReposFromGitHub(USERNAME),
        fetchRecentEvents(USERNAME),
        fetchProfileReadmeActivityImages(USERNAME),
        fetchContributionCalendar(USERNAME),
        fetchProfileStatsFromSvg(USERNAME),
        snapshotPromise,
      ]);

      if (!profileRes.ok) {
        const err = new Error(`GitHub API error: ${profileRes.status}`);
        err.status = profileRes.status;
        throw err;
      }

      const profile = await profileRes.json();
      const enrichedRepos = mergeSnapshotEnrichments(liveRepos, snapshot && snapshot.repos);

      const payload = {
        profile,
        repos: enrichedRepos,
        events,
        contributionCalendar:
          (snapshot && snapshot.contributionCalendar) || liveCalendar || state.contributionCalendar || null,
        readmeActivityImages: readmeImages,
        profileStats: profileStats || state.profileStats || null,
        fetchedAt: new Date().toISOString(),
      };

      applyPayloadToState(payload, 'live');
      writeCache(payload);
      renderAll();
    } catch (err) {
      console.warn('GitHub live sync failed:', err);
      const snap = await snapshotPromise;
      if (!state.profile && snap) {
        applyPayloadToState(snap, 'snapshot');
        renderAll();
      }
      if (state.profile) {
        showNotice(err.status === 403 ? t('rateLimitNotice') : t('errorNotice'));
        updateSyncLabels();
      } else {
        showNotice(t('errorNotice'));
        dom.pagesGrid.innerHTML = '';
        dom.projectsGrid.innerHTML = '';
      }
    } finally {
      dom.refreshBtn.classList.remove('spinning');
    }
  }

  // =========================================================================
  // Visible Repositories & Rendering
  // =========================================================================

  function getVisibleRepos() {
    return state.repos.filter((repo) => !isBlacklisted(repo) && !LANDING_PROJECT_NAMES.has(repo.name.toLowerCase()));
  }

  function updateSyncLabels() {
    if (state.source === 'live') {
      dom.syncStatusText.textContent = t('syncedLive');
    } else if (state.source === 'snapshot') {
      dom.syncStatusText.textContent = t('syncedSnapshot');
    } else {
      dom.syncStatusText.textContent = t('syncedCache');
    }

    if (state.syncedAt) {
      const formatted = new Date(state.syncedAt).toLocaleString(
        state.lang === 'he' ? 'he-IL' : 'en-US',
        { dateStyle: 'medium', timeStyle: 'short' }
      );
      dom.lastUpdatedText.textContent = `${t('lastSyncedAt')} ${formatted}`;
    } else {
      dom.lastUpdatedText.textContent = t('autoSyncFooter');
    }
  }

  function renderProfile() {
    const p = state.profile;
    if (!p) return;

    const displayName = p.name || p.login || USERNAME;
    const profileUrl = p.html_url || `https://github.com/${USERNAME}`;
    const activityUrl = `${profileUrl}#%D7%A4%D7%A2%D7%99%D7%9C%D7%95%D7%AA-%D7%91github`;

    document.title = `${displayName} — GitHub Portfolio & Live Pages`;
    dom.navBrandName.textContent = p.login || USERNAME;
    dom.footerName.textContent = displayName;
    dom.navGithubLink.href = profileUrl;
    dom.footerGithubLink.href = profileUrl;
    dom.footerActivityLink.href = activityUrl;
    dom.activityGithubAnchor.href = activityUrl;

    if (p.avatar_url) {
      dom.profileAvatar.src = p.avatar_url;
      dom.profileAvatar.alt = displayName;
    }

    dom.profileHandle.textContent = `@${p.login || USERNAME}`;
    dom.profileName.textContent = displayName;
    dom.profileLocation.textContent = p.location || 'GitHub Open Source';
    dom.profileBio.textContent = p.bio || t('defaultBio');

    const metaItems = [];
    if (p.company) {
      metaItems.push(`<span class="hero-meta-chip">${icon('building', 15)}<span>${escapeHtml(p.company)}</span></span>`);
    }
    const blogUrl = normalizeUrl(p.blog);
    if (blogUrl) {
      metaItems.push(
        `<span class="hero-meta-chip">${icon('link', 15)}<a href="${escapeHtml(blogUrl)}" target="_blank" rel="noopener noreferrer" dir="ltr">${escapeHtml(formatDisplayUrl(blogUrl))}</a></span>`
      );
    }
    if (p.created_at) {
      const year = new Date(p.created_at).getFullYear();
      metaItems.push(`<span class="hero-meta-chip">${icon('calendar', 15)}<span>${t('memberSince')} ${year}</span></span>`);
    }
    if (typeof p.following === 'number') {
      metaItems.push(
        `<span class="hero-meta-chip">${icon('users', 15)}<span>${p.followers} ${t('followersWord')} · ${p.following} ${t('followingWord')}</span></span>`
      );
    }
    dom.profileMetaRow.innerHTML = metaItems.join('');

    const visibleRepos = getVisibleRepos();
    const pagesRepos = getShowcasePagesRepos();
    const totalStars = visibleRepos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
    const totalForks = visibleRepos.reduce((sum, r) => sum + (r.forks_count || 0), 0);

    animateCounter(dom.statPages, pagesRepos.length);
    animateCounter(dom.statRepos, visibleRepos.length);
    animateCounter(dom.statStars, totalStars);
    animateCounter(dom.statForks, totalForks);
    animateCounter(dom.statFollowers, p.followers || 0);

    updateSyncLabels();
  }

  function getShowcasePagesRepos() {
    return getVisibleRepos()
      .filter((repo) => {
        const pageUrl = getGitHubPageUrl(repo);
        if (!pageUrl) return false;
        if (isProfileRootRepo(repo) && !normalizeUrl(repo.homepage)) return false;
        return true;
      })
      .sort((a, b) => computeImportanceScore(b) - computeImportanceScore(a));
  }

  function renderPagesShowcase() {
    const pagesRepos = getShowcasePagesRepos();
    dom.pagesCountBadge.textContent = String(pagesRepos.length);

    if (pagesRepos.length === 0) {
      dom.pagesGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-icon-wrap">${icon('globe', 28)}</div>
          <p>${escapeHtml(t('noPagesYet'))}</p>
        </div>
      `;
      return;
    }

    dom.pagesGrid.innerHTML = pagesRepos
      .map((repo, idx) => {
        const pageUrl = getGitHubPageUrl(repo);
        const pageLabel = getPageLabel(repo.name, pageUrl);
        const gradient = BANNER_GRADIENTS[hashString(repo.name) % BANNER_GRADIENTS.length];
        const monogram = getMonogram(repo.name);
        const media = getRepoVisualMedia(repo);
        const lang = repo.language;
        const langDot = lang
          ? `<span class="stat-item"><span class="lang-dot" style="background:${getLangColor(lang)}"></span>${escapeHtml(lang)}</span>`
          : '';
        const updated = formatRelativeTime(repo.pushed_at || repo.updated_at);

        const bannerMediaHtml = media
          ? `<img src="${escapeHtml(media.url)}" alt="${escapeHtml(repo.name)}" class="page-banner-img" loading="lazy" /><div class="page-banner-scrim"></div>`
          : `<span class="page-monogram" aria-hidden="true">${escapeHtml(monogram)}</span>`;

        const featuredClass = idx === 0 && pagesRepos.length >= 2 ? ' featured-page conic-beam' : '';

        return `
          <article class="page-card spotlight-card tilt-card${featuredClass}" style="animation-delay: ${Math.min(idx * 65, 420)}ms">
            <div class="browser-chrome">
              <div class="chrome-dots" aria-hidden="true"><span></span><span></span><span></span></div>
              <div class="chrome-url" title="${escapeHtml(PROJECT_LANDING_PAGES.has(repo.name.toLowerCase()) ? pageLabel : pageUrl)}" dir="auto">${escapeHtml(pageLabel)}</div>
              <span class="live-indicator">LIVE</span>
            </div>

            <div class="page-banner" style="background: ${gradient}">
              ${bannerMediaHtml}
              <h3 class="page-banner-title" dir="auto">${escapeHtml(repo.name)}</h3>
            </div>

            <div class="page-body">
              <p class="page-desc" dir="auto">${escapeHtml(repo.description || t('noDescription'))}</p>

              <div class="page-meta">
                ${langDot}
                <span class="stat-item" title="Stars">${icon('star', 13)} ${repo.stargazers_count || 0}</span>
                <span class="stat-item">${icon('clock', 13)} ${t('updatedPrefix')} ${escapeHtml(updated)}</span>
              </div>

              <div class="page-actions">
                <a href="${escapeHtml(pageUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
                  <span>${t('openSite')}</span>
                  ${icon('arrowUpRight', 14)}
                </a>
                <button type="button" class="btn btn-secondary preview-trigger" data-url="${escapeHtml(pageUrl)}" data-name="${escapeHtml(repo.name)}">
                  ${icon('eye', 14)}
                  <span>${t('preview')}</span>
                </button>
                <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">
                  ${icon('code', 14)}
                  <span>${t('sourceCode')}</span>
                </a>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderLanguagesBreakdown() {
    const visibleRepos = getVisibleRepos().filter((r) => state.filters.includeForks || !r.fork);
    const counts = new Map();
    for (const repo of visibleRepos) {
      if (!repo.language) continue;
      counts.set(repo.language, (counts.get(repo.language) || 0) + 1);
    }

    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((sum, [, c]) => sum + c, 0);

    if (total === 0) {
      dom.langBar.innerHTML = '';
      dom.langLegend.innerHTML = '';
    } else {
      dom.langBar.innerHTML = sorted
        .map(([lang, count]) => {
          const pct = ((count / total) * 100).toFixed(1);
          return `<div class="lang-segment" data-lang="${escapeHtml(lang)}" style="width:${pct}%; background:${getLangColor(lang)}" data-tooltip="${escapeHtml(lang)}: ${count} (${pct}%)"></div>`;
        })
        .join('');

      dom.langLegend.innerHTML = sorted
        .map(([lang, count]) => {
          const pct = Math.round((count / total) * 100);
          return `
            <button type="button" class="lang-legend-item" data-lang="${escapeHtml(lang)}">
              <span class="lang-dot" style="background:${getLangColor(lang)}"></span>
              <span>${escapeHtml(lang)}</span>
              <span class="lang-pct">${count} (${pct}%)</span>
            </button>
          `;
        })
        .join('');
    }

    const pillsHtml = [
      `<button type="button" class="filter-pill ${state.filters.language === 'ALL' ? 'active' : ''}" data-lang="ALL">
        <span>${t('allLanguages')}</span>
        <span class="pill-count">${visibleRepos.length}</span>
      </button>`,
      ...sorted.map(
        ([lang, count]) => `
        <button type="button" class="filter-pill ${state.filters.language === lang ? 'active' : ''}" data-lang="${escapeHtml(lang)}">
          <span class="lang-dot" style="background:${getLangColor(lang)}"></span>
          <span>${escapeHtml(lang)}</span>
          <span class="pill-count">${count}</span>
        </button>`
      ),
    ];

    dom.languagePills.innerHTML = pillsHtml.join('');
  }

  function getFilteredRepos() {
    const q = state.filters.search.trim().toLowerCase();
    return getVisibleRepos()
      .filter((repo) => {
        if (!state.filters.includeForks && repo.fork) return false;
        if (state.filters.pagesOnly && !getGitHubPageUrl(repo)) return false;
        if (state.filters.language !== 'ALL' && repo.language !== state.filters.language) return false;
        if (q) {
          const haystack = [
            repo.name,
            PROJECT_LANDING_PAGES.get(repo.name.toLowerCase())?.repo || '',
            repo.description || '',
            repo.language || '',
            ...(Array.isArray(repo.topics) ? repo.topics : []),
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (state.filters.sort) {
          case 'stars':
            return (b.stargazers_count || 0) - (a.stargazers_count || 0);
          case 'forks':
            return (b.forks_count || 0) - (a.forks_count || 0);
          case 'name':
            return a.name.localeCompare(b.name);
          case 'updated':
            return new Date(b.pushed_at || b.updated_at) - new Date(a.pushed_at || a.updated_at);
          case 'relevance':
          default:
            return computeImportanceScore(b) - computeImportanceScore(a);
        }
      });
  }

  function renderProjectsGrid() {
    const filtered = getFilteredRepos();
    dom.projectsCountBadge.textContent = String(filtered.length);

    if (filtered.length === 0) {
      dom.projectsGrid.innerHTML = '';
      dom.emptyState.classList.remove('hidden');
      dom.loadMoreWrap.classList.add('hidden');
      return;
    }

    dom.emptyState.classList.add('hidden');

    const initialLimit = Number(CFG.initialProjectsCount) || 12;
    const isSearching = Boolean(state.filters.search.trim()) || state.filters.language !== 'ALL' || state.filters.pagesOnly;
    const visibleList = state.showAllProjects || isSearching ? filtered : filtered.slice(0, initialLimit);
    const remaining = filtered.length - visibleList.length;

    if (!isSearching && filtered.length > initialLimit) {
      dom.loadMoreWrap.classList.remove('hidden');
      dom.loadMoreBtn.textContent = state.showAllProjects
        ? t('showLess')
        : `${t('showMore')} (+${remaining})`;
    } else {
      dom.loadMoreWrap.classList.add('hidden');
    }

    dom.projectsGrid.innerHTML = visibleList
      .map((repo, idx) => {
        const pageUrl = getGitHubPageUrl(repo);
        const media = getRepoVisualMedia(repo);
        const lang = repo.language;
        const topics = Array.isArray(repo.topics) ? repo.topics.slice(0, 4) : [];
        const updated = formatRelativeTime(repo.pushed_at || repo.updated_at);
        const active = isActivelyMaintained(repo);

        const badges = [];
        if (repo.isPinned || FEATURED_LIST.includes(repo.name.toLowerCase())) {
          badges.push(`<span class="badge badge-pinned">${icon('pin', 11)} ${t('pinnedBadge')}</span>`);
        }
        if (active) {
          badges.push(`<span class="badge badge-hot">${icon('flame', 11)} ${t('hotBadge')}</span>`);
        }
        if (pageUrl) {
          badges.push(`<span class="badge badge-pages">${icon('globe', 11)} ${t('liveBadge')}</span>`);
        }
        if (repo.fork) {
          badges.push(`<span class="badge badge-fork">${icon('gitFork', 11)} ${t('forkBadge')}</span>`);
        }
        if (repo.archived) {
          badges.push(`<span class="badge badge-archived">${icon('archive', 11)} ${t('archivedBadge')}</span>`);
        }

        const coverHtml =
          media && media.kind === 'cover'
            ? `<a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer" class="project-cover">
                 <img src="${escapeHtml(media.url)}" alt="${escapeHtml(repo.name)}" loading="lazy" />
               </a>`
            : '';

        const iconInnerHtml =
          media && media.kind === 'avatar'
            ? `<img src="${escapeHtml(media.url)}" alt="${escapeHtml(repo.name)}" class="repo-avatar-img" loading="lazy" />`
            : icon('folderGit', 17);

        const rankBadgeHtml =
          state.filters.sort === 'relevance' && !state.filters.search.trim() && idx < 3
            ? `<span class="rank-pill">#0${idx + 1}</span>`
            : '';

        return `
          <article class="project-card spotlight-card tilt-card" style="animation-delay: ${Math.min(idx * 35, 320)}ms">
            ${coverHtml}
            <div class="project-inner">
              <div class="project-top">
                <div class="project-title-group">
                  <span class="repo-icon" aria-hidden="true">${iconInnerHtml}</span>
                  <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer" class="project-name" dir="auto">
                    ${escapeHtml(repo.name)}
                  </a>
                  ${rankBadgeHtml}
                </div>
                <div class="badge-group">${badges.slice(0, 3).join('')}</div>
              </div>

              <p class="project-desc" dir="auto">${escapeHtml(repo.description || t('noDescription'))}</p>

              ${
                topics.length > 0
                  ? `<div class="project-topics">${topics.map((tp) => `<span class="topic-tag">#${escapeHtml(tp)}</span>`).join('')}</div>`
                  : ''
              }

              <div class="project-footer">
                <div class="project-stats">
                  ${
                    lang
                      ? `<span class="stat-item"><span class="lang-dot" style="background:${getLangColor(lang)}"></span>${escapeHtml(lang)}</span>`
                      : ''
                  }
                  <span class="stat-item" title="Stars">${icon('star', 13)} ${repo.stargazers_count || 0}</span>
                  <span class="stat-item" title="Forks">${icon('gitFork', 13)} ${repo.forks_count || 0}</span>
                  <span class="stat-item">${icon('clock', 13)} ${escapeHtml(updated)}</span>
                </div>

                <div class="project-links">
                  ${
                    pageUrl
                      ? `<a href="${escapeHtml(pageUrl)}" target="_blank" rel="noopener noreferrer" class="mini-link mini-link-live">${t('openSite')} ${icon('arrowUpRight', 12)}</a>`
                      : ''
                  }
                  <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer" class="mini-link">${t('sourceCode')}</a>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  // =========================================================================
  // GitHub Activity Section (#activity-section)
  // =========================================================================

  function renderContributionGraph() {
    const cal = state.contributionCalendar;
    if (cal && Array.isArray(cal.weeks) && cal.weeks.length > 0) {
      dom.contribTotalPill.textContent = `${Number(cal.totalContributions || 0).toLocaleString()} ${t('contribTotal')}`;

      const cells = [];
      for (const week of cal.weeks) {
        for (const day of week.contributionDays || []) {
          const count = day.contributionCount || 0;
          const level =
            typeof day.level === 'number'
              ? Math.max(0, Math.min(4, day.level))
              : count === 0
                ? 0
                : count <= 2
                  ? 1
                  : count <= 5
                    ? 2
                    : count <= 10
                      ? 3
                      : 4;
          const tip = `${escapeHtml(day.date)}: ${count}`;
          cells.push(
            `<div class="contrib-cell" data-level="${level}" data-tooltip="${tip}" title="${tip}"></div>`
          );
        }
      }

      dom.contribContainer.innerHTML = `
        <div class="contrib-grid">${cells.join('')}</div>
        <div class="contrib-legend">
          <span>${t('contribLess')}</span>
          <span class="contrib-legend-box" style="background:var(--contrib-0)"></span>
          <span class="contrib-legend-box" style="background:var(--contrib-1)"></span>
          <span class="contrib-legend-box" style="background:var(--contrib-2)"></span>
          <span class="contrib-legend-box" style="background:var(--contrib-3)"></span>
          <span class="contrib-legend-box" style="background:var(--contrib-4)"></span>
          <span>${t('contribMore')}</span>
        </div>
      `;
      return;
    }

    // Fallback: Live SVG contribution chart from ghchart (color-matched & blended via CSS)
    dom.contribTotalPill.textContent = `@${USERNAME}`;
    const chartUrl = `https://ghchart.rshah.org/0284c7/${encodeURIComponent(USERNAME)}`;
    const profileHref = `https://github.com/${encodeURIComponent(USERNAME)}#%D7%A4%D7%A2%D7%99%D7%9C%D7%95%D7%AA-%D7%91github`;
    dom.contribContainer.innerHTML = `
      <div class="contrib-chart-wrap">
        <a href="${profileHref}" target="_blank" rel="noopener noreferrer">
          <img src="${chartUrl}" alt="GitHub Contribution Chart for ${escapeHtml(USERNAME)}" class="contrib-chart-img" loading="eager" onerror="this.parentElement.innerHTML='<span style=&quot;color:var(--text-secondary);font-size:0.86rem;&quot;>github.com/${escapeHtml(USERNAME)}</span>'" />
        </a>
      </div>
    `;
  }

  function renderReadmeActivityWidgets() {
    const activityHref = `https://github.com/${encodeURIComponent(USERNAME)}#%D7%A4%D7%A2%D7%99%D7%9C%D7%95%D7%AA-%D7%91github`;
    const isDark = state.theme === 'dark';

    const statsLightUrl = `https://raw.githubusercontent.com/${encodeURIComponent(USERNAME)}/${encodeURIComponent(USERNAME)}/main/profile/stats-light.svg`;
    const statsDarkUrl = `https://raw.githubusercontent.com/${encodeURIComponent(USERNAME)}/${encodeURIComponent(USERNAME)}/main/profile/stats-dark.svg`;
    const primaryStatsUrl = isDark ? statsDarkUrl : statsLightUrl;

    // Filter README images to match current theme (avoid showing both light & dark variants simultaneously)
    const extraImgs = (state.readmeActivityImages || []).filter((item) => {
      const u = item.url.toLowerCase();
      if (u.includes('profile/stats-light.svg') || u.includes('profile/stats-dark.svg')) return false;
      if (isDark && /light\.svg(\?|$)/i.test(u)) return false;
      if (!isDark && /dark\.svg(\?|$)/i.test(u)) return false;
      return true;
    });

    let primaryCardHtml;
    if (state.profileStats) {
      const s = state.profileStats;
      const circumference = 2 * Math.PI * 42; // 263.89378...
      const progress = typeof s.rankProgress === 'number' ? s.rankProgress : 0.56;
      const dashoffset = (circumference * (1 - progress)).toFixed(2);
      const rows = [
        { iconName: 'star', label: t('ghStatStars'), value: s.stars },
        { iconName: 'gitCommit', label: t('ghStatCommits'), value: s.commits },
        { iconName: 'gitPR', label: t('ghStatPrs'), value: s.prs },
        { iconName: 'alertCircle', label: t('ghStatIssues'), value: s.issues },
        { iconName: 'folderGit', label: t('ghStatContribs'), value: s.contribs },
      ];

      primaryCardHtml = `
      <a href="${activityHref}" target="_blank" rel="noopener noreferrer" class="readme-stats-card" aria-label="${escapeHtml(t('ghStatsCardTitle'))} — ${escapeHtml(USERNAME)}">
        <div class="readme-stats-main">
          <div class="readme-stats-header">
            <span class="readme-stats-title">${escapeHtml(t('ghStatsCardTitle'))}</span>
            <span class="readme-stats-handle" dir="ltr">@${escapeHtml(USERNAME)}</span>
          </div>
          <ul class="readme-stats-list">
            ${rows
              .map(
                (row) => `
              <li class="readme-stat-row">
                <span class="readme-stat-icon">${icon(row.iconName, 14)}</span>
                <span class="readme-stat-label">${escapeHtml(row.label)}</span>
                <span class="readme-stat-value" dir="ltr">${escapeHtml(row.value)}</span>
              </li>`
              )
              .join('')}
          </ul>
          <p class="readme-stats-footnote">${escapeHtml(t('ghStatsFootnote'))}</p>
        </div>
        <div class="readme-stats-rank">
          <div class="rank-ring-wrap">
            <svg class="rank-ring-svg" viewBox="0 0 100 100" aria-hidden="true">
              <circle class="rank-ring-track" cx="50" cy="50" r="42" />
              <circle
                class="rank-ring-progress"
                cx="50"
                cy="50"
                r="42"
                style="stroke-dasharray: ${circumference.toFixed(2)}; stroke-dashoffset: ${dashoffset};"
              />
            </svg>
            <span class="rank-ring-grade" dir="ltr">${escapeHtml(s.rank)}</span>
          </div>
          <span class="rank-ring-caption">${escapeHtml(t('ghStatsRankLabel'))}</span>
        </div>
      </a>
    `;
    } else {
      primaryCardHtml = `
      <a href="${activityHref}" target="_blank" rel="noopener noreferrer" class="readme-widget-frame">
        <img
          src="${primaryStatsUrl}"
          alt="GitHub Stats — ${escapeHtml(USERNAME)}"
          class="${isDark ? '' : 'adapt-light-svg'}"
          loading="eager"
          onerror="if(this.src!=='${statsLightUrl}'){this.src='${statsLightUrl}';this.classList.add('adapt-light-svg');}"
        />
      </a>
    `;
    }

    const extraCardsHtml = extraImgs
      .map(
        (item) => `
        <a href="${activityHref}" target="_blank" rel="noopener noreferrer" class="readme-widget-frame">
          <img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.alt)}" class="adapt-light-svg" loading="lazy" />
        </a>`
      )
      .join('');

    dom.readmeActivityWidgets.innerHTML = primaryCardHtml + extraCardsHtml;
  }

  function renderRecentActivityFeed() {
    const events = (state.events || [])
      .filter((ev) => {
        if (!ev || !ev.repo || !ev.repo.name) return false;
        const shortName = ev.repo.name.split('/')[1] || ev.repo.name;
        return !BLACKLIST_SET.has(shortName.toLowerCase());
      })
      .slice(0, 12);

    if (events.length === 0) {
      dom.activityFeed.innerHTML = `<p style="color:var(--text-muted); font-size:0.88rem;">${escapeHtml(t('noRecentEvents'))}</p>`;
      return;
    }

    dom.activityFeed.innerHTML = events
      .map((ev) => {
        const repoFull = ev.repo.name;
        const [owner, name] = repoFull.split('/');
        const repoShort = owner.toLowerCase() === USERNAME.toLowerCase()
          ? LANDING_PROJECT_NAMES.get(name?.toLowerCase()) || name || repoFull
          : name || repoFull;
        const repoUrl = `https://github.com/${repoFull}`;
        const time = formatRelativeTime(ev.created_at);

        let iconName = 'activity';
        let detail = '';

        if (ev.type === 'PushEvent') {
          iconName = 'gitCommit';
          const commits = (ev.payload && ev.payload.commits) || [];
          const firstMsg = commits[0] && commits[0].message ? commits[0].message.split('\n')[0] : '';
          detail = firstMsg || `${t('pushedCommits')} ${repoShort}`;
        } else if (ev.type === 'PullRequestEvent') {
          iconName = 'gitPR';
          const prTitle = ev.payload && ev.payload.pull_request && ev.payload.pull_request.title;
          detail = prTitle || `${t('openedPR')} ${repoShort}`;
        } else if (ev.type === 'ReleaseEvent') {
          iconName = 'tag';
          const tag = ev.payload && ev.payload.release && ev.payload.release.tag_name;
          detail = `${t('releasedVersion')} ${repoShort}${tag ? ` (${tag})` : ''}`;
        } else if (ev.type === 'CreateEvent') {
          iconName = 'sparkles';
          detail = `${t('createdRepo')} ${repoShort}`;
        } else if (ev.type === 'WatchEvent') {
          iconName = 'star';
          detail = `${t('starredRepo')} ${repoFull}`;
        } else {
          iconName = 'activity';
          detail = `${t('updatedIssue')} ${repoShort}`;
        }

        return `
          <div class="event-item">
            <span class="event-icon">${icon(iconName, 15)}</span>
            <div class="event-body">
              <div class="event-header">
                <a href="${escapeHtml(repoUrl)}" target="_blank" rel="noopener noreferrer" class="event-repo" dir="auto">${escapeHtml(repoShort)}</a>
                <span class="event-time">${escapeHtml(time)}</span>
              </div>
              <p class="event-detail" dir="auto">${escapeHtml(detail)}</p>
            </div>
          </div>
        `;
      })
      .join('');
  }

  // =========================================================================
  // Interactive Developer Terminal, Typewriter & Kinetic Marquee
  // =========================================================================

  let typewriterTimer = null;
  function startTypewriter() {
    if (!dom.heroTypewriter) return;
    if (typewriterTimer) clearTimeout(typewriterTimer);

    const visible = getVisibleRepos();
    const langCounts = new Map();
    for (const r of visible) {
      if (r.language) langCounts.set(r.language, (langCounts.get(r.language) || 0) + 1);
    }
    const topLangs = [...langCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([l]) => l);

    const pagesCount = getShowcasePagesRepos().length;
    const phrases =
      state.lang === 'he'
        ? [
            'Open Source Developer & Builder',
            topLangs.length ? `Stack: ${topLangs.join(' / ')}` : 'Full-Stack & Digital Tools',
            `${pagesCount} Live GitHub Pages Deployed`,
            'Auto-Synced via GitHub API',
          ]
        : [
            'Open Source Developer & Builder',
            topLangs.length ? `Stack: ${topLangs.join(' / ')}` : 'Full-Stack & Digital Tools',
            `${pagesCount} Live GitHub Pages Deployed`,
            'Real-Time GitHub Sync',
          ];

    let phraseIdx = 0;
    let charIdx = 0;
    let deleting = false;

    function tick() {
      const current = phrases[phraseIdx];
      if (!deleting) {
        charIdx += 1;
        dom.heroTypewriter.textContent = current.slice(0, charIdx);
        if (charIdx >= current.length) {
          deleting = true;
          typewriterTimer = setTimeout(tick, 2200);
          return;
        }
        typewriterTimer = setTimeout(tick, 52);
      } else {
        charIdx -= 1;
        dom.heroTypewriter.textContent = current.slice(0, charIdx);
        if (charIdx <= 0) {
          deleting = false;
          phraseIdx = (phraseIdx + 1) % phrases.length;
          typewriterTimer = setTimeout(tick, 320);
          return;
        }
        typewriterTimer = setTimeout(tick, 28);
      }
    }

    tick();
  }

  function appendTermLine(html) {
    if (!dom.termOutput) return;
    const line = document.createElement('div');
    line.className = 'term-line';
    line.innerHTML = html;
    dom.termOutput.appendChild(line);
    dom.termOutput.scrollTop = dom.termOutput.scrollHeight;
  }

  function renderTerminalBoot() {
    if (!dom.termOutput || !state.profile) return;
    dom.termOutput.innerHTML = '';

    const visible = getVisibleRepos().sort((a, b) => computeImportanceScore(b) - computeImportanceScore(a));
    const pages = getShowcasePagesRepos();
    const topRepo = visible[0];
    const totalStars = visible.reduce((s, r) => s + (r.stargazers_count || 0), 0);

    appendTermLine(`<span class="term-dim">$</span> <span class="term-cmd">gh-fetch --user ${escapeHtml(USERNAME)}</span>`);
    appendTermLine(`<span class="term-key">status</span>    : <span class="term-val">ONLINE (live sync)</span>`);
    appendTermLine(`<span class="term-key">projects</span>  : <span class="term-val">${visible.length}</span> <span class="term-dim">|</span> <span class="term-key">pages</span>: <span class="term-val">${pages.length}</span> <span class="term-dim">|</span> <span class="term-key">stars</span>: <span class="term-accent">${totalStars}</span>`);
    if (topRepo) {
      appendTermLine(`<span class="term-key">top_repo</span>  : <span class="term-cmd">${escapeHtml(topRepo.name)}</span> <span class="term-dim">(${escapeHtml(topRepo.language || 'Code')})</span>`);
    }
    if (pages.length > 0) {
      appendTermLine(`<span class="term-key">live_apps</span> : <span class="term-val">${pages.slice(0, 3).map((p) => escapeHtml(p.name)).join(', ')}</span>`);
    }
    appendTermLine(`<span class="term-dim">Type 'help' for interactive commands...</span>`);
  }

  function handleTerminalCommand(raw) {
    const cmdLine = raw.trim();
    if (!cmdLine) return;
    appendTermLine(`<span class="term-dim">$</span> <span class="term-cmd">${escapeHtml(cmdLine)}</span>`);

    const parts = cmdLine.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts.slice(1).join(' ').toLowerCase();
    const visible = getVisibleRepos().sort((a, b) => computeImportanceScore(b) - computeImportanceScore(a));
    const pages = getShowcasePagesRepos();

    if (cmd === 'help') {
      appendTermLine(`<span class="term-key">ls</span>         list top ranked projects`);
      appendTermLine(`<span class="term-key">pages</span>      list live GitHub Pages`);
      appendTermLine(`<span class="term-key">open &lt;name&gt;</span> open repo or live page`);
      appendTermLine(`<span class="term-key">stats</span>      show GitHub totals`);
      appendTermLine(`<span class="term-key">theme</span>      toggle dark / light mode`);
      appendTermLine(`<span class="term-key">lang</span>       switch HE / EN`);
      appendTermLine(`<span class="term-key">clear</span>      clear terminal`);
    } else if (cmd === 'ls') {
      visible.slice(0, 6).forEach((r, i) => {
        appendTermLine(`<span class="term-dim">0${i + 1}.</span> <span class="term-val">${escapeHtml(r.name)}</span> <span class="term-dim">[${escapeHtml(r.language || 'repo')} | stars:${r.stargazers_count || 0}]</span>`);
      });
    } else if (cmd === 'pages') {
      if (pages.length === 0) {
        appendTermLine(`<span class="term-dim">No live pages detected.</span>`);
      } else {
        pages.slice(0, 8).forEach((p) => {
          appendTermLine(`<span class="term-val">${escapeHtml(p.name)}</span> <span class="term-dim">-> ${escapeHtml(getPageLabel(p.name, getGitHubPageUrl(p)))}</span>`);
        });
      }
    } else if (cmd === 'top') {
      const top = visible[0];
      if (top) {
        appendTermLine(`<span class="term-accent">#1 ${escapeHtml(top.name)}</span> — ${escapeHtml(top.description || 'Top active repository')}`);
      }
    } else if (cmd === 'stats') {
      const stars = visible.reduce((s, r) => s + (r.stargazers_count || 0), 0);
      const forks = visible.reduce((s, r) => s + (r.forks_count || 0), 0);
      appendTermLine(`repos: <span class="term-val">${visible.length}</span> | pages: <span class="term-val">${pages.length}</span> | stars: <span class="term-accent">${stars}</span> | forks: <span class="term-key">${forks}</span>`);
    } else if (cmd === 'open') {
      if (!arg) {
        appendTermLine(`<span class="term-accent">Usage: open &lt;repo-name&gt;</span>`);
      } else {
        const match = visible.find((r) => r.name.toLowerCase().includes(arg));
        if (!match) {
          appendTermLine(`<span class="term-accent">Not found: ${escapeHtml(arg)}</span>`);
        } else {
          const url = getGitHubPageUrl(match) || match.html_url;
          appendTermLine(`<span class="term-val">Opening ${escapeHtml(match.name)}...</span>`);
          window.open(url, '_blank', 'noopener,noreferrer');
        }
      }
    } else if (cmd === 'theme') {
      const next = state.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      appendTermLine(`<span class="term-val">Theme switched to ${next}.</span>`);
    } else if (cmd === 'lang') {
      const next = state.lang === 'he' ? 'en' : 'he';
      applyLanguage(next);
      syncSortDropdownUI();
      appendTermLine(`<span class="term-val">Language switched to ${next.toUpperCase()}.</span>`);
    } else if (cmd === 'clear') {
      dom.termOutput.innerHTML = '';
    } else {
      appendTermLine(`<span class="term-accent">Unknown command: ${escapeHtml(cmd)}</span> <span class="term-dim">(try 'help')</span>`);
    }
  }

  function renderMarquee() {
    if (!dom.marqueeTrack) return;
    const visible = getVisibleRepos();
    const pages = getShowcasePagesRepos();
    const items = [];

    pages.slice(0, 6).forEach((p) => {
      items.push({
        label: p.name,
        kind: 'page',
        url: getGitHubPageUrl(p),
      });
    });

    const langs = [...new Set(visible.map((r) => r.language).filter(Boolean))].slice(0, 10);
    langs.forEach((l) => {
      items.push({
        label: l,
        kind: 'lang',
        color: getLangColor(l),
      });
    });

    if (items.length === 0) return;

    const buildChunk = () =>
      items
        .map((it) => {
          if (it.kind === 'page') {
            return `<a href="${escapeHtml(it.url)}" target="_blank" rel="noopener noreferrer" class="marquee-pill marquee-pill-live">${icon('globe', 12)}<span>${escapeHtml(it.label)}</span></a>`;
          }
          return `<button type="button" class="marquee-pill" data-marquee-lang="${escapeHtml(it.label)}"><span class="lang-dot" style="background:${it.color}"></span><span>${escapeHtml(it.label)}</span></button>`;
        })
        .join('');

    // Duplicate track twice for seamless infinite scroll
    const chunk = buildChunk();
    dom.marqueeTrack.innerHTML = chunk + chunk;
  }

  function renderSection(sectionId) {
    if (!state.profile) return;
    if (sectionId === 'pages-section') {
      renderPagesShowcase();
    } else if (sectionId === 'projects-section') {
      renderLanguagesBreakdown();
      renderProjectsGrid();
    } else if (sectionId === 'activity-section') {
      renderContributionGraph();
      renderReadmeActivityWidgets();
      renderRecentActivityFeed();
    } else if (sectionId === 'languages-section') {
      renderLanguagesBreakdown();
    }
  }

  function renderAll() {
    // Always render Hero, Terminal, Marquee immediately
    renderProfile();
    renderTerminalBoot();
    renderMarquee();
    startTypewriter();

    // Only render below-the-fold sections that have already been scrolled into view
    for (const sectionId of state.mountedSections) {
      renderSection(sectionId);
    }
  }

  // =========================================================================
  // Command Palette (Ctrl+K)
  // =========================================================================

  function openCmdPalette() {
    dom.cmdModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    dom.cmdInput.value = '';
    state.cmdActiveIndex = 0;
    renderCmdResults('');
    setTimeout(() => dom.cmdInput.focus(), 20);
  }

  function closeCmdPalette() {
    dom.cmdModal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function renderCmdResults(query) {
    const q = query.trim().toLowerCase();
    const visible = getVisibleRepos().sort((a, b) => computeImportanceScore(b) - computeImportanceScore(a));
    const items = [];

    for (const repo of visible) {
      const landing = PROJECT_LANDING_PAGES.get(repo.name.toLowerCase());
      const hay = `${repo.name} ${landing?.repo || ''} ${repo.description || ''} ${repo.language || ''}`.toLowerCase();
      if (q && !hay.includes(q)) continue;

      const pageUrl = getGitHubPageUrl(repo);
      if (pageUrl) {
        items.push({
          title: repo.name,
          sub: getPageLabel(repo.name, pageUrl),
          badge: t('cmdLivePage'),
          icon: 'globe',
          action: () => window.open(pageUrl, '_blank', 'noopener,noreferrer'),
        });
      }
      if (!landing) {
        items.push({
          title: repo.name,
          sub: repo.description || repo.language || 'GitHub',
          badge: t('cmdProject'),
          icon: 'folderGit',
          action: () => window.open(repo.html_url, '_blank', 'noopener,noreferrer'),
        });
      }
      if (items.length >= 16) break;
    }

    state.cmdItems = items;
    state.cmdActiveIndex = Math.min(state.cmdActiveIndex, Math.max(0, items.length - 1));

    if (items.length === 0) {
      dom.cmdResults.innerHTML = `<div style="padding:20px; text-align:center; color:var(--text-muted); font-size:0.9rem;">${escapeHtml(t('cmdNoResults'))}</div>`;
      return;
    }

    dom.cmdResults.innerHTML = items
      .map(
        (item, idx) => `
        <div class="cmd-item ${idx === state.cmdActiveIndex ? 'active' : ''}" data-cmd-idx="${idx}">
          <div class="cmd-item-left">
            ${icon(item.icon, 16)}
            <div style="min-width:0;">
              <div class="cmd-item-title" dir="auto">${escapeHtml(item.title)}</div>
              <div class="cmd-item-sub" dir="auto">${escapeHtml(item.sub)}</div>
            </div>
          </div>
          <span class="mono-badge">${escapeHtml(item.badge)}</span>
        </div>`
      )
      .join('');
  }

  // =========================================================================
  // Live Preview Modal
  // =========================================================================

  function openPreviewModal(name, url) {
    dom.modalTitle.textContent = name;
    dom.modalUrlLink.textContent = getPageLabel(name, url);
    dom.modalUrlLink.href = url;
    dom.modalOpenExternal.href = url;
    dom.iframeLoader.classList.remove('loaded');
    dom.previewIframe.src = url;
    dom.modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closePreviewModal() {
    dom.modal.classList.add('hidden');
    dom.previewIframe.src = 'about:blank';
    document.body.style.overflow = '';
  }

  // =========================================================================
  // Interactive Visuals: Canvas, 3D Tilt, Spotlight, Scroll Reveal & Progress
  // =========================================================================

  function initAmbientCanvas() {
    const canvas = document.getElementById('bg-canvas');
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let particles = [];
    const mouse = { x: -9999, y: -9999 };

    window.addEventListener(
      'mousemove',
      (e) => {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        if (dom.cursorAura) {
          dom.cursorAura.style.left = `${e.clientX}px`;
          dom.cursorAura.style.top = `${e.clientY}px`;
          dom.cursorAura.style.opacity = '1';
        }
      },
      { passive: true }
    );

    function resize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      const count = Math.min(Math.floor((width * height) / 23000), 75);
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.34,
        vy: (Math.random() - 0.5) * 0.34,
        r: Math.random() * 1.7 + 0.7,
      }));
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);
      const isDark = state.theme === 'dark';
      const dotColor = isDark ? 'rgba(148, 163, 184, 0.55)' : 'rgba(15, 23, 42, 0.22)';

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;

        // Subtle luminous tether to cursor
        const mdx = p.x - mouse.x;
        const mdy = p.y - mouse.y;
        const mDist = Math.hypot(mdx, mdy);
        if (mDist < 175) {
          const alpha = (1 - mDist / 175) * (isDark ? 0.32 : 0.18);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.strokeStyle = `rgba(129, 140, 248, ${alpha})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = dotColor;
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dist = Math.hypot(p.x - q.x, p.y - q.y);
          if (dist < 135) {
            const alpha = (1 - dist / 135) * (isDark ? 0.16 : 0.09);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener('resize', resize);
    requestAnimationFrame(draw);
  }

  function initMagneticButtons() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('.magnetic-btn').forEach((btn) => {
      btn.addEventListener('mousemove', (e) => {
        const rect = btn.getBoundingClientRect();
        const x = (e.clientX - rect.left - rect.width / 2) * 0.18;
        const y = (e.clientY - rect.top - rect.height / 2) * 0.22;
        btn.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.transform = '';
      });
    });
  }

  function initSpotlightAndTilt() {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let activeTiltCard = null;

    document.addEventListener('mousemove', (e) => {
      const spotCard = e.target.closest('.spotlight-card');
      if (spotCard) {
        const rect = spotCard.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        spotCard.style.setProperty('--mx', `${x}px`);
        spotCard.style.setProperty('--my', `${y}px`);

        if (!reducedMotion && spotCard.classList.contains('tilt-card')) {
          if (activeTiltCard && activeTiltCard !== spotCard) {
            activeTiltCard.style.transform = '';
          }
          activeTiltCard = spotCard;
          const rx = ((y / rect.height) - 0.5) * -5;
          const ry = ((x / rect.width) - 0.5) * 5;
          spotCard.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px)`;
        }
      } else if (activeTiltCard) {
        activeTiltCard.style.transform = '';
        activeTiltCard = null;
      }
    });

    document.addEventListener('mouseleave', () => {
      if (activeTiltCard) {
        activeTiltCard.style.transform = '';
        activeTiltCard = null;
      }
    });
  }

  function initScrollEffects() {
    window.addEventListener(
      'scroll',
      () => {
        const scrollTop = window.scrollY;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const pct = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
        dom.scrollProgress.style.width = `${pct}%`;

        if (dom.navbar) {
          dom.navbar.classList.toggle('scrolled', scrollTop > 24);
        }

        if (scrollTop > 420) {
          dom.scrollTopBtn.classList.remove('hidden');
        } else {
          dom.scrollTopBtn.classList.add('hidden');
        }
      },
      { passive: true }
    );

    dom.scrollTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    const reveals = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const el = entry.target;
              el.classList.add('visible');
              if (el.id && !state.mountedSections.has(el.id)) {
                state.mountedSections.add(el.id);
                renderSection(el.id);
              }
              observer.unobserve(el);
            }
          }
        },
        { rootMargin: '60px 0px', threshold: 0.04 }
      );
      reveals.forEach((el) => observer.observe(el));
    } else {
      reveals.forEach((el) => {
        el.classList.add('visible');
        if (el.id) {
          state.mountedSections.add(el.id);
          renderSection(el.id);
        }
      });
    }
  }

  // =========================================================================
  // Event Listeners
  // =========================================================================

  function selectLanguageFilter(lang, scrollToProjects = false) {
    state.filters.language = lang;
    state.mountedSections.add('projects-section');
    state.mountedSections.add('languages-section');
    renderLanguagesBreakdown();
    renderProjectsGrid();
    if (scrollToProjects) {
      document.getElementById('projects-section')?.scrollIntoView({ behavior: 'smooth' });
    }
  }

  function syncSortDropdownUI() {
    const val = state.filters.sort;
    dom.sortDropdown.dataset.value = val;
    const options = dom.sortMenu.querySelectorAll('.custom-select-option');
    options.forEach((opt) => {
      const isMatch = opt.dataset.value === val;
      opt.classList.toggle('active', isMatch);
      opt.setAttribute('aria-selected', isMatch ? 'true' : 'false');
      if (isMatch) {
        const labelSpan = opt.querySelector('span');
        if (labelSpan) {
          dom.sortCurrentLabel.setAttribute('data-i18n', labelSpan.getAttribute('data-i18n') || '');
          dom.sortCurrentLabel.textContent = labelSpan.textContent;
        }
      }
    });
  }

  function closeSortDropdown() {
    dom.sortDropdown.classList.remove('open');
    dom.sortMenu.classList.add('hidden');
    dom.sortTrigger.setAttribute('aria-expanded', 'false');
  }

  function toggleSortDropdown() {
    const isOpen = dom.sortDropdown.classList.toggle('open');
    dom.sortMenu.classList.toggle('hidden', !isOpen);
    dom.sortTrigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  }

  function initCustomTooltips() {
    document.addEventListener('mouseover', (e) => {
      const target = e.target.closest('[data-tooltip]');
      if (!target) return;
      const text = target.getAttribute('data-tooltip');
      if (!text) return;
      const rect = target.getBoundingClientRect();
      dom.customTooltip.textContent = text;
      dom.customTooltip.style.left = `${rect.left + rect.width / 2}px`;
      dom.customTooltip.style.top = `${rect.top}px`;
      dom.customTooltip.classList.remove('hidden');
    });

    document.addEventListener('mouseout', (e) => {
      if (e.target.closest('[data-tooltip]')) {
        dom.customTooltip.classList.add('hidden');
      }
    });

    window.addEventListener('scroll', () => {
      dom.customTooltip.classList.add('hidden');
    }, { passive: true });
  }

  function initEvents() {
    dom.filterIncludeForks.checked = state.filters.includeForks;
    syncSortDropdownUI();
    initCustomTooltips();

    dom.themeToggle.addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    dom.langToggle.addEventListener('click', () => {
      applyLanguage(state.lang === 'he' ? 'en' : 'he');
      syncSortDropdownUI();
    });

    dom.refreshBtn.addEventListener('click', () => {
      loadData({ forceRefresh: true });
    });

    dom.cmdTrigger.addEventListener('click', openCmdPalette);
    dom.cmdBackdrop.addEventListener('click', closeCmdPalette);

    dom.cmdInput.addEventListener('input', (e) => {
      state.cmdActiveIndex = 0;
      renderCmdResults(e.target.value);
    });

    dom.cmdResults.addEventListener('click', (e) => {
      const row = e.target.closest('.cmd-item[data-cmd-idx]');
      if (!row) return;
      const item = state.cmdItems[Number(row.dataset.cmdIdx)];
      if (item) {
        closeCmdPalette();
        item.action();
      }
    });

    dom.searchInput.addEventListener('input', (e) => {
      state.filters.search = e.target.value;
      dom.searchClearBtn.classList.toggle('hidden', !e.target.value);
      renderProjectsGrid();
    });

    dom.searchClearBtn.addEventListener('click', () => {
      state.filters.search = '';
      dom.searchInput.value = '';
      dom.searchClearBtn.classList.add('hidden');
      dom.searchInput.focus();
      renderProjectsGrid();
    });

    // Custom Sort Dropdown
    dom.sortTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSortDropdown();
    });

    dom.sortMenu.addEventListener('click', (e) => {
      const opt = e.target.closest('.custom-select-option[data-value]');
      if (!opt) return;
      state.filters.sort = opt.dataset.value;
      syncSortDropdownUI();
      closeSortDropdown();
      renderProjectsGrid();
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#sort-dropdown')) {
        closeSortDropdown();
      }
    });

    dom.filterPagesOnly.addEventListener('change', (e) => {
      state.filters.pagesOnly = e.target.checked;
      renderProjectsGrid();
    });

    dom.filterIncludeForks.addEventListener('change', (e) => {
      state.filters.includeForks = e.target.checked;
      renderLanguagesBreakdown();
      renderProjectsGrid();
    });

    dom.loadMoreBtn.addEventListener('click', () => {
      state.showAllProjects = !state.showAllProjects;
      renderProjectsGrid();
    });

    dom.resetFiltersBtn.addEventListener('click', () => {
      state.filters = {
        search: '',
        language: 'ALL',
        sort: 'relevance',
        pagesOnly: false,
        includeForks: CFG.showForksByDefault !== false,
      };
      dom.searchInput.value = '';
      dom.searchClearBtn.classList.add('hidden');
      dom.filterPagesOnly.checked = false;
      dom.filterIncludeForks.checked = state.filters.includeForks;
      syncSortDropdownUI();
      renderLanguagesBreakdown();
      renderProjectsGrid();
    });

    // Interactive Terminal
    if (dom.termForm && dom.termInput) {
      dom.termForm.addEventListener('submit', (e) => {
        e.preventDefault();
        handleTerminalCommand(dom.termInput.value);
        dom.termInput.value = '';
      });
    }

    if (dom.devTerminal && dom.termInput) {
      dom.devTerminal.addEventListener('click', () => {
        dom.termInput.focus();
      });
    }

    document.addEventListener('click', (e) => {
      const marqueeLang = e.target.closest('[data-marquee-lang]');
      if (marqueeLang) {
        selectLanguageFilter(marqueeLang.dataset.marqueeLang, true);
        return;
      }

      const pill = e.target.closest('.filter-pill[data-lang]');
      if (pill) {
        selectLanguageFilter(pill.dataset.lang, false);
        return;
      }

      const legendItem = e.target.closest('.lang-legend-item[data-lang], .lang-segment[data-lang]');
      if (legendItem) {
        selectLanguageFilter(legendItem.dataset.lang, true);
        return;
      }

      const previewBtn = e.target.closest('.preview-trigger');
      if (previewBtn) {
        openPreviewModal(previewBtn.dataset.name, previewBtn.dataset.url);
      }
    });

    // Modal controls
    dom.modalClose.addEventListener('click', closePreviewModal);
    dom.modalBackdrop.addEventListener('click', closePreviewModal);
    dom.previewIframe.addEventListener('load', () => {
      dom.iframeLoader.classList.add('loaded');
    });

    // Keyboard shortcuts (Ctrl+K, Escape, Command Palette navigation)
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (dom.cmdModal.classList.contains('hidden')) openCmdPalette();
        else closeCmdPalette();
        return;
      }

      if (e.key === 'Escape') {
        closeSortDropdown();
        if (!dom.cmdModal.classList.contains('hidden')) closeCmdPalette();
        if (!dom.modal.classList.contains('hidden')) closePreviewModal();
        return;
      }

      if (!dom.cmdModal.classList.contains('hidden') && state.cmdItems.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          state.cmdActiveIndex = (state.cmdActiveIndex + 1) % state.cmdItems.length;
          renderCmdResults(dom.cmdInput.value);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          state.cmdActiveIndex = (state.cmdActiveIndex - 1 + state.cmdItems.length) % state.cmdItems.length;
          renderCmdResults(dom.cmdInput.value);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const item = state.cmdItems[state.cmdActiveIndex];
          if (item) {
            closeCmdPalette();
            item.action();
          }
        }
      }
    });
  }

  // =========================================================================
  // Boot
  // =========================================================================

  if (USERNAME.toLowerCase() !== 'arieldaniely') {
    document.querySelectorAll('[data-portfolio-owner]').forEach((element) => element.classList.add('hidden'));
  }

  applyTheme(state.theme);
  applyLanguage(state.lang);
  initEvents();
  initSpotlightAndTilt();
  initMagneticButtons();
  initScrollEffects();
  initAmbientCanvas();
  loadData();
})();
