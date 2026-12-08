/* ==========================================================================
   Ariel Daniely — Auto-Updating GitHub Portfolio & Live Pages Engine
   ========================================================================== */

(() => {
  'use strict';

  // Detect GitHub username automatically (supports ?user=..., <user>.github.io, or default)
  const DEFAULT_USERNAME = 'arieldaniely';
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
  const CACHE_KEY = `gh_portfolio_cache_v2_${USERNAME.toLowerCase()}`;
  const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
  const SNAPSHOT_URL = './data/github-snapshot.json';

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

  // Curated harmonious banner gradients for GitHub Pages showcase cards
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
      navStack: 'טכנולוגיות',
      syncing: 'מסנכרן נתונים מ-GitHub...',
      syncedLive: 'מסונכרן בזמן אמת מ-GitHub',
      syncedSnapshot: 'נטען מגיבוי אוטומטי (Snapshot)',
      syncedCache: 'מעודכן מהזיכרון המקומי',
      defaultBio: 'מפתח תוכנה וקוד פתוח — פרויקטים, כלים דיגיטליים ואתרים חיים המתעדכנים אוטומטית ישירות מ-GitHub.',
      ctaPages: 'דפי GitHub Pages חיים',
      ctaProjects: 'לכל הפרויקטים',
      ctaProfile: 'פרופיל GitHub',
      statPages: 'דפי GitHub Pages',
      statRepos: 'פרויקטים ציבוריים',
      statStars: 'כוכבים (Stars)',
      statForks: 'פיצולים (Forks)',
      statFollowers: 'עוקבים',
      pagesTag: 'מתעדכן אוטומטית',
      pagesTitle: 'דפי GitHub Pages פעילים',
      pagesSubtitle: 'כל האתרים והאפליקציות שמתארחים ב-GitHub Pages תחת הפרופיל — מזוהים אוטומטית עם תצוגה מקדימה חיה.',
      stackTag: 'התפלגות קוד',
      stackTitle: 'שפות תכנות בפרויקטים',
      stackHint: 'לחץ על שפה כדי לסנן את הפרויקטים למטה',
      projectsTag: 'קוד פתוח',
      projectsTitle: 'כל הפרויקטים',
      projectsSubtitle: 'חיפוש, סינון לפי שפת תכנות ומיון חי של כל המאגרים הציבוריים.',
      searchPlaceholder: 'חיפוש לפי שם פרויקט, תיאור או תגית...',
      sortLabel: 'מיון לפי',
      sortUpdated: 'עודכנו לאחרונה',
      sortStars: 'הכי הרבה כוכבים',
      sortForks: 'הכי הרבה פיצולים',
      sortName: 'שם (A-Z)',
      onlyPages: 'רק עם Pages',
      includeForks: 'כולל Forks',
      allLanguages: 'הכל',
      emptyTitle: 'לא נמצאו פרויקטים תואמים',
      emptySubtitle: 'נסה לשנות את מילות החיפוש או לאפס את הסינון.',
      resetFilters: 'איפוס סינון',
      openSite: 'פתח אתר',
      preview: 'תצוגה מקדימה',
      sourceCode: 'קוד מקור',
      liveBadge: 'GitHub Pages',
      forkBadge: 'Fork',
      archivedBadge: 'ארכיון',
      noDescription: 'פרויקט קוד פתוח ב-GitHub.',
      noPagesYet: 'עדיין לא זוהו דפי GitHub Pages נוספים בפרופיל. ברגע שיופעל GitHub Pages במאגר כלשהו, הוא יופיע כאן אוטומטית!',
      updatedPrefix: 'עודכן',
      loadingPreview: 'טוען תצוגה מקדימה...',
      autoSyncFooter: 'מתעדכן אוטומטית מ-GitHub API',
      backToTop: 'חזרה למעלה ↑',
      memberSince: 'ב-GitHub מאז',
      followersWord: 'עוקבים',
      followingWord: 'עוקב אחרי',
      rateLimitNotice: 'הגעת למגבלת הקריאות הזמנית של GitHub API. מוצגים הנתונים האחרונים שנשמרו.',
      errorNotice: 'לא ניתן להתחבר כרגע ל-GitHub API. בדוק את חיבור האינטרנט ונסה לרענן.',
      lastSyncedAt: 'סונכרן לאחרונה:',
    },
    en: {
      navPages: 'GitHub Pages',
      navProjects: 'Projects',
      navStack: 'Tech Stack',
      syncing: 'Syncing live from GitHub...',
      syncedLive: 'Live synced with GitHub',
      syncedSnapshot: 'Loaded from auto-sync snapshot',
      syncedCache: 'Loaded from fresh cache',
      defaultBio: 'Open-source developer — projects, tools, and live GitHub Pages auto-updating directly from GitHub.',
      ctaPages: 'Live GitHub Pages',
      ctaProjects: 'Explore Projects',
      ctaProfile: 'GitHub Profile',
      statPages: 'GitHub Pages',
      statRepos: 'Public Repos',
      statStars: 'Total Stars',
      statForks: 'Total Forks',
      statFollowers: 'Followers',
      pagesTag: 'Auto-Updating',
      pagesTitle: 'Live GitHub Pages',
      pagesSubtitle: 'Every active GitHub Pages site under this profile — automatically discovered with interactive live preview.',
      stackTag: 'Code Breakdown',
      stackTitle: 'Languages Across Projects',
      stackHint: 'Click any language to filter projects below',
      projectsTag: 'Open Source',
      projectsTitle: 'All Projects',
      projectsSubtitle: 'Search, filter by language, and sort all public repositories in real time.',
      searchPlaceholder: 'Search by project name, description, or topic...',
      sortLabel: 'Sort by',
      sortUpdated: 'Recently Updated',
      sortStars: 'Most Stars',
      sortForks: 'Most Forks',
      sortName: 'Name (A-Z)',
      onlyPages: 'Pages Only',
      includeForks: 'Include Forks',
      allLanguages: 'All',
      emptyTitle: 'No matching projects found',
      emptySubtitle: 'Try adjusting your search query or resetting filters.',
      resetFilters: 'Reset Filters',
      openSite: 'Open Site',
      preview: 'Preview',
      sourceCode: 'Source',
      liveBadge: 'GitHub Pages',
      forkBadge: 'Fork',
      archivedBadge: 'Archived',
      noDescription: 'Open-source repository on GitHub.',
      noPagesYet: 'No additional GitHub Pages sites detected yet. As soon as you enable GitHub Pages on any repo, it will appear here automatically!',
      updatedPrefix: 'Updated',
      loadingPreview: 'Loading live preview...',
      autoSyncFooter: 'Auto-updating via GitHub API',
      backToTop: 'Back to top ↑',
      memberSince: 'On GitHub since',
      followersWord: 'followers',
      followingWord: 'following',
      rateLimitNotice: 'GitHub API rate limit reached temporarily. Showing latest saved data.',
      errorNotice: 'Could not reach GitHub API right now. Please check your connection and try refreshing.',
      lastSyncedAt: 'Last synced:',
    },
  };

  // App State
  const state = {
    lang: localStorage.getItem('portfolio_lang') || 'he',
    theme: localStorage.getItem('portfolio_theme') || 'dark',
    profile: null,
    repos: [],
    source: 'loading', // 'live' | 'cache' | 'snapshot'
    syncedAt: null,
    filters: {
      search: '',
      language: 'ALL',
      sort: 'updated',
      pagesOnly: false,
      includeForks: true,
    },
  };

  // DOM Elements
  const $ = (id) => document.getElementById(id);

  const dom = {
    navBrandName: $('nav-brand-name'),
    navGithubLink: $('nav-github-link'),
    heroGithubBtn: $('hero-github-btn'),
    footerGithubLink: $('footer-github-link'),
    footerName: $('footer-name'),
    refreshBtn: $('refresh-btn'),
    langToggle: $('lang-toggle'),
    langLabel: $('lang-label'),
    themeToggle: $('theme-toggle'),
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
    languagePills: $('language-pills'),
    searchInput: $('search-input'),
    sortSelect: $('sort-select'),
    filterPagesOnly: $('filter-pages-only'),
    filterIncludeForks: $('filter-include-forks'),
    emptyState: $('empty-state'),
    resetFiltersBtn: $('reset-filters-btn'),
    lastUpdatedText: $('last-updated-text'),
    // Modal
    modal: $('preview-modal'),
    modalBackdrop: $('modal-backdrop'),
    modalClose: $('modal-close'),
    modalTitle: $('modal-title'),
    modalUrlLink: $('modal-url-link'),
    modalOpenExternal: $('modal-open-external'),
    previewIframe: $('preview-iframe'),
    iframeLoader: $('iframe-loader'),
  };

  const t = (key) => (I18N[state.lang] && I18N[state.lang][key]) || I18N.he[key] || key;

  // =========================================================================
  // Helpers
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
    const homepage = normalizeUrl(repo.homepage);
    const defaultPagesUrl = isProfileRootRepo(repo)
      ? `https://${USERNAME}.github.io/`
      : `https://${USERNAME}.github.io/${repo.name}/`;

    if (repo.has_pages) {
      // Prefer custom domain / explicit homepage if set, otherwise standard github.io URL
      return homepage || defaultPagesUrl;
    }

    // Also catch repos whose homepage explicitly points to a github.io site
    if (homepage && /\.github\.io(\/|$)/i.test(homepage)) {
      return homepage;
    }

    return null;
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

  function getMonogram(name) {
    const cleaned = name.replace(/[-_]+/g, ' ').trim();
    const parts = cleaned.split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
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
      metaTheme.setAttribute('content', theme === 'dark' ? '#050811' : '#f4f7fb');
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
  // Data Fetching (Live GitHub API + Cache + Auto-Sync Snapshot Fallback)
  // =========================================================================

  async function fetchAllReposFromGitHub(username) {
    const allRepos = [];
    let page = 1;
    const perPage = 100;

    while (page <= 10) {
      const res = await fetch(
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=${perPage}&page=${page}&sort=updated&type=owner`,
        {
          headers: { Accept: 'application/vnd.github+json' },
        }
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

  async function fetchLiveFromGitHub(username) {
    const [profileRes, repos] = await Promise.all([
      fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, {
        headers: { Accept: 'application/vnd.github+json' },
      }),
      fetchAllReposFromGitHub(username),
    ]);

    if (!profileRes.ok) {
      const err = new Error(`GitHub API error: ${profileRes.status}`);
      err.status = profileRes.status;
      throw err;
    }

    const profile = await profileRes.json();
    return {
      profile,
      repos,
      fetchedAt: new Date().toISOString(),
    };
  }

  async function fetchSnapshot() {
    if (USERNAME.toLowerCase() !== DEFAULT_USERNAME.toLowerCase()) return null;
    try {
      const res = await fetch(SNAPSHOT_URL, { cache: 'no-cache' });
      if (!res.ok) return null;
      const data = await res.json();
      if (data && data.profile && Array.isArray(data.repos)) {
        return data;
      }
    } catch {
      return null;
    }
    return null;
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
      dom.noticeBanner.textContent = '';
      return;
    }
    dom.noticeBanner.textContent = message;
    dom.noticeBanner.classList.remove('hidden');
  }

  async function loadData({ forceRefresh = false } = {}) {
    dom.refreshBtn.classList.add('spinning');
    dom.syncStatusText.textContent = t('syncing');
    showNotice('');

    // 1. Instant paint from cache or local snapshot if available
    const cached = readCache();
    const isCacheFresh = cached && Date.now() - new Date(cached.fetchedAt).getTime() < CACHE_TTL_MS;

    if (cached && !forceRefresh) {
      state.profile = cached.profile;
      state.repos = cached.repos;
      state.syncedAt = cached.fetchedAt;
      state.source = 'cache';
      renderAll();
      if (isCacheFresh) {
        dom.refreshBtn.classList.remove('spinning');
        return;
      }
    } else if (!state.profile) {
      const snapshot = await fetchSnapshot();
      if (snapshot) {
        state.profile = snapshot.profile;
        state.repos = snapshot.repos;
        state.syncedAt = snapshot.fetchedAt;
        state.source = 'snapshot';
        renderAll();
      }
    }

    // 2. Always fetch live from GitHub API when cache is stale or refresh is forced
    try {
      const live = await fetchLiveFromGitHub(USERNAME);
      state.profile = live.profile;
      state.repos = live.repos;
      state.syncedAt = live.fetchedAt;
      state.source = 'live';
      writeCache(live);
      renderAll();
    } catch (err) {
      console.warn('GitHub live sync failed:', err);
      if (state.profile) {
        showNotice(err.status === 403 ? t('rateLimitNotice') : t('errorNotice'));
        updateSyncLabels();
      } else {
        // Last attempt: snapshot
        const snapshot = await fetchSnapshot();
        if (snapshot) {
          state.profile = snapshot.profile;
          state.repos = snapshot.repos;
          state.syncedAt = snapshot.fetchedAt;
          state.source = 'snapshot';
          renderAll();
          showNotice(t('rateLimitNotice'));
        } else {
          showNotice(t('errorNotice'));
          dom.pagesGrid.innerHTML = '';
          dom.projectsGrid.innerHTML = '';
        }
      }
    } finally {
      dom.refreshBtn.classList.remove('spinning');
    }
  }

  // =========================================================================
  // Rendering
  // =========================================================================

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

    document.title = `${displayName} — GitHub Portfolio & Live Pages`;
    dom.navBrandName.textContent = p.login || USERNAME;
    dom.footerName.textContent = displayName;
    dom.navGithubLink.href = profileUrl;
    dom.heroGithubBtn.href = profileUrl;
    dom.footerGithubLink.href = profileUrl;

    if (p.avatar_url) {
      dom.profileAvatar.src = p.avatar_url;
      dom.profileAvatar.alt = displayName;
    }

    dom.profileHandle.textContent = `@${p.login || USERNAME}`;
    dom.profileName.textContent = displayName;
    dom.profileLocation.textContent = p.location || 'GitHub Open Source';
    dom.profileBio.textContent = p.bio || t('defaultBio');

    // Meta row chips
    const metaItems = [];
    if (p.company) {
      metaItems.push(`<span class="hero-meta-chip">🏢 ${escapeHtml(p.company)}</span>`);
    }
    const blogUrl = normalizeUrl(p.blog);
    if (blogUrl) {
      metaItems.push(
        `<span class="hero-meta-chip">🔗 <a href="${escapeHtml(blogUrl)}" target="_blank" rel="noopener noreferrer" dir="ltr">${escapeHtml(formatDisplayUrl(blogUrl))}</a></span>`
      );
    }
    if (p.created_at) {
      const year = new Date(p.created_at).getFullYear();
      metaItems.push(`<span class="hero-meta-chip">📅 ${t('memberSince')} ${year}</span>`);
    }
    if (typeof p.following === 'number') {
      metaItems.push(
        `<span class="hero-meta-chip">👥 ${p.followers} ${t('followersWord')} · ${p.following} ${t('followingWord')}</span>`
      );
    }
    dom.profileMetaRow.innerHTML = metaItems.join('');

    // Stats strip
    const pagesRepos = getShowcasePagesRepos();
    const totalStars = state.repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
    const totalForks = state.repos.reduce((sum, r) => sum + (r.forks_count || 0), 0);

    animateCounter(dom.statPages, pagesRepos.length);
    animateCounter(dom.statRepos, state.repos.length);
    animateCounter(dom.statStars, totalStars);
    animateCounter(dom.statForks, totalForks);
    animateCounter(dom.statFollowers, p.followers || 0);

    updateSyncLabels();
  }

  function getShowcasePagesRepos() {
    return state.repos
      .filter((repo) => {
        const pageUrl = getGitHubPageUrl(repo);
        if (!pageUrl) return false;
        // Skip the portfolio itself from the sub-pages showcase to avoid recursive iframe
        if (isProfileRootRepo(repo) && !normalizeUrl(repo.homepage)) return false;
        return true;
      })
      .sort((a, b) => {
        // Prioritize stars, then recent updates
        if ((b.stargazers_count || 0) !== (a.stargazers_count || 0)) {
          return (b.stargazers_count || 0) - (a.stargazers_count || 0);
        }
        return new Date(b.pushed_at || b.updated_at) - new Date(a.pushed_at || a.updated_at);
      });
  }

  function renderPagesShowcase() {
    const pagesRepos = getShowcasePagesRepos();
    dom.pagesCountBadge.textContent = String(pagesRepos.length);

    if (pagesRepos.length === 0) {
      dom.pagesGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-icon">🌐</div>
          <p>${escapeHtml(t('noPagesYet'))}</p>
        </div>
      `;
      return;
    }

    dom.pagesGrid.innerHTML = pagesRepos
      .map((repo, idx) => {
        const pageUrl = getGitHubPageUrl(repo);
        const displayUrl = formatDisplayUrl(pageUrl);
        const gradient = BANNER_GRADIENTS[hashString(repo.name) % BANNER_GRADIENTS.length];
        const monogram = getMonogram(repo.name);
        const lang = repo.language;
        const langDot = lang
          ? `<span class="stat-item"><span class="lang-dot" style="background:${getLangColor(lang)}"></span>${escapeHtml(lang)}</span>`
          : '';
        const updated = formatRelativeTime(repo.pushed_at || repo.updated_at);

        return `
          <article class="page-card spotlight-card" style="animation-delay: ${Math.min(idx * 65, 420)}ms">
            <div class="browser-chrome">
              <div class="chrome-dots" aria-hidden="true"><span></span><span></span><span></span></div>
              <div class="chrome-url" title="${escapeHtml(pageUrl)}">${escapeHtml(displayUrl)}</div>
              <span class="live-indicator">LIVE</span>
            </div>

            <div class="page-banner" style="background: ${gradient}">
              <span class="page-monogram" aria-hidden="true">${escapeHtml(monogram)}</span>
              <h3 class="page-banner-title" dir="auto">${escapeHtml(repo.name)}</h3>
            </div>

            <div class="page-body">
              <p class="page-desc" dir="auto">${escapeHtml(repo.description || t('noDescription'))}</p>

              <div class="page-meta">
                ${langDot}
                <span class="stat-item" title="Stars">★ ${repo.stargazers_count || 0}</span>
                <span class="stat-item">${t('updatedPrefix')} ${escapeHtml(updated)}</span>
              </div>

              <div class="page-actions">
                <a href="${escapeHtml(pageUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
                  <span>${t('openSite')}</span>
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M7 17L17 7M7 7h10v10" />
                  </svg>
                </a>
                <button type="button" class="btn btn-secondary preview-trigger" data-url="${escapeHtml(pageUrl)}" data-name="${escapeHtml(repo.name)}">
                  <span>${t('preview')}</span>
                </button>
                <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">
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
    const counts = new Map();
    for (const repo of state.repos) {
      if (!repo.language) continue;
      counts.set(repo.language, (counts.get(repo.language) || 0) + 1);
    }

    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((sum, [, c]) => sum + c, 0);

    if (total === 0) {
      dom.langBar.innerHTML = '';
      dom.langLegend.innerHTML = '';
      return;
    }

    dom.langBar.innerHTML = sorted
      .map(([lang, count]) => {
        const pct = ((count / total) * 100).toFixed(1);
        return `<div class="lang-segment" data-lang="${escapeHtml(lang)}" style="width:${pct}%; background:${getLangColor(lang)}" title="${escapeHtml(lang)}: ${count} (${pct}%)"></div>`;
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

    // Filter pills in projects section
    const pillsHtml = [
      `<button type="button" class="filter-pill ${state.filters.language === 'ALL' ? 'active' : ''}" data-lang="ALL">
        <span>${t('allLanguages')}</span>
        <span class="pill-count">${state.repos.length}</span>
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
    return state.repos
      .filter((repo) => {
        if (!state.filters.includeForks && repo.fork) return false;
        if (state.filters.pagesOnly && !getGitHubPageUrl(repo)) return false;
        if (state.filters.language !== 'ALL' && repo.language !== state.filters.language) return false;
        if (q) {
          const haystack = [
            repo.name,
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
          default:
            return new Date(b.pushed_at || b.updated_at) - new Date(a.pushed_at || a.updated_at);
        }
      });
  }

  function renderProjectsGrid() {
    const filtered = getFilteredRepos();
    dom.projectsCountBadge.textContent = String(filtered.length);

    if (filtered.length === 0) {
      dom.projectsGrid.innerHTML = '';
      dom.emptyState.classList.remove('hidden');
      return;
    }

    dom.emptyState.classList.add('hidden');

    dom.projectsGrid.innerHTML = filtered
      .map((repo, idx) => {
        const pageUrl = getGitHubPageUrl(repo);
        const lang = repo.language;
        const topics = Array.isArray(repo.topics) ? repo.topics.slice(0, 4) : [];
        const updated = formatRelativeTime(repo.pushed_at || repo.updated_at);

        const badges = [];
        if (pageUrl) badges.push(`<span class="badge badge-pages">● ${t('liveBadge')}</span>`);
        if (repo.fork) badges.push(`<span class="badge badge-fork">${t('forkBadge')}</span>`);
        if (repo.archived) badges.push(`<span class="badge badge-archived">${t('archivedBadge')}</span>`);

        return `
          <article class="project-card spotlight-card" style="animation-delay: ${Math.min(idx * 35, 320)}ms">
            <div class="project-top">
              <div class="project-title-group">
                <span class="repo-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                  </svg>
                </span>
                <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer" class="project-name" dir="auto">
                  ${escapeHtml(repo.name)}
                </a>
              </div>
              <div class="badge-group">${badges.join('')}</div>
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
                <span class="stat-item" title="Stars">★ ${repo.stargazers_count || 0}</span>
                <span class="stat-item" title="Forks">⑂ ${repo.forks_count || 0}</span>
                <span class="stat-item">${escapeHtml(updated)}</span>
              </div>

              <div class="project-links">
                ${
                  pageUrl
                    ? `<a href="${escapeHtml(pageUrl)}" target="_blank" rel="noopener noreferrer" class="mini-link mini-link-live">${t('openSite')} ↗</a>`
                    : ''
                }
                <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer" class="mini-link">${t('sourceCode')}</a>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderAll() {
    renderProfile();
    renderPagesShowcase();
    renderLanguagesBreakdown();
    renderProjectsGrid();
  }

  // =========================================================================
  // Live Preview Modal
  // =========================================================================

  function openPreviewModal(name, url) {
    dom.modalTitle.textContent = name;
    dom.modalUrlLink.textContent = formatDisplayUrl(url);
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
  // Interactive Background Canvas (Constellation Particles)
  // =========================================================================

  function initAmbientCanvas() {
    const canvas = document.getElementById('bg-canvas');
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let particles = [];

    function resize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      const count = Math.min(Math.floor((width * height) / 26000), 65);
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.32,
        vy: (Math.random() - 0.5) * 0.32,
        r: Math.random() * 1.6 + 0.7,
      }));
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);
      const isDark = state.theme === 'dark';
      const dotColor = isDark ? 'rgba(148, 163, 184, 0.55)' : 'rgba(15, 23, 42, 0.25)';

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = dotColor;
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 135) {
            const alpha = (1 - dist / 135) * (isDark ? 0.16 : 0.1);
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

  // =========================================================================
  // Spotlight Mouse Effect
  // =========================================================================

  function initSpotlightEffect() {
    document.addEventListener('mousemove', (e) => {
      const card = e.target.closest('.spotlight-card');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--my', `${e.clientY - rect.top}px`);
    });
  }

  // =========================================================================
  // Event Listeners
  // =========================================================================

  function selectLanguageFilter(lang, scrollToProjects = false) {
    state.filters.language = lang;
    renderLanguagesBreakdown();
    renderProjectsGrid();
    if (scrollToProjects) {
      document.getElementById('projects-section')?.scrollIntoView({ behavior: 'smooth' });
    }
  }

  function initEvents() {
    dom.themeToggle.addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    dom.langToggle.addEventListener('click', () => {
      applyLanguage(state.lang === 'he' ? 'en' : 'he');
    });

    dom.refreshBtn.addEventListener('click', () => {
      loadData({ forceRefresh: true });
    });

    dom.searchInput.addEventListener('input', (e) => {
      state.filters.search = e.target.value;
      renderProjectsGrid();
    });

    dom.sortSelect.addEventListener('change', (e) => {
      state.filters.sort = e.target.value;
      renderProjectsGrid();
    });

    dom.filterPagesOnly.addEventListener('change', (e) => {
      state.filters.pagesOnly = e.target.checked;
      renderProjectsGrid();
    });

    dom.filterIncludeForks.addEventListener('change', (e) => {
      state.filters.includeForks = e.target.checked;
      renderProjectsGrid();
    });

    dom.resetFiltersBtn.addEventListener('click', () => {
      state.filters = {
        search: '',
        language: 'ALL',
        sort: 'updated',
        pagesOnly: false,
        includeForks: true,
      };
      dom.searchInput.value = '';
      dom.sortSelect.value = 'updated';
      dom.filterPagesOnly.checked = false;
      dom.filterIncludeForks.checked = true;
      renderLanguagesBreakdown();
      renderProjectsGrid();
    });

    // Delegated clicks for language pills, legend items, bar segments, and preview buttons
    document.addEventListener('click', (e) => {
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
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !dom.modal.classList.contains('hidden')) {
        closePreviewModal();
      }
    });
  }

  // =========================================================================
  // Boot
  // =========================================================================

  applyTheme(state.theme);
  applyLanguage(state.lang);
  initEvents();
  initSpotlightEffect();
  initAmbientCanvas();
  loadData();
})();
