/**
 * Portfolio Configuration — Ariel Daniely
 * -------------------------------------------------------------------------
 * Edit this file to customize hidden repositories (blacklist), featured
 * repositories, or custom cover/avatar images for specific repositories.
 */
window.PORTFOLIO_CONFIG = {
  // Default GitHub username (auto-detected from <user>.github.io if hosted there)
  username: 'arieldaniely',

  // Blacklist: repositories that will NEVER be shown in Projects or GitHub Pages
  // Matching is case-insensitive. Add any repo name you want to hide here.
  blacklist: [
    'arieldaniely',
    'arieldaniely.github.io',
  ],

  // Optional regex patterns to automatically hide temporary/test repositories
  blacklistPatterns: [
    /^test[-_]/i,
    /[-_]test$/i,
    /^sandbox[-_]/i,
    /^temp[-_]/i,
  ],

  // Optional: force specific repositories to appear at the very top (in this order)
  featured: [
    // Example: 'Zayit', 'otzariaAI', 'Hspek'
  ],

  // Optional: custom cover/avatar image URLs per repository name (overrides auto-detection)
  // Note: Custom Social Preview images uploaded in GitHub Repo Settings are
  // automatically detected by the GitHub Action sync workflow!
  repoImages: {
    // Example: 'Zayit': 'https://raw.githubusercontent.com/arieldaniely/Zayit/main/assets/icon.png'
  },

  // Hide forked repositories by default (visitors can still toggle them on)
  showForksByDefault: false,

  // Hide archived repositories by default
  showArchivedByDefault: false,

  // Number of projects to show initially before clicking "Show More"
  initialProjectsCount: 12,
};
