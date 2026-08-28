// =========================================================================
// CinemaHouse - Production App Main Controller
// =========================================================================

import {
  TMDB_KEY, TMDB_BASE, IMG_W342, IMG_W500, IMG_W780, IMG_ORI,
  EN_MONTHS, CATS, ALL_CATS, LANG_ROWS, NR_LANGS, MENU_LANGS,
  MENU_MOVIES_ITEMS, MENU_GENRES_ITEMS, MENU_SPECIAL_ITEMS,
  BG_COLORS, LANG_NAMES, AUDIO_LANG, ALL_LANG_CODES, SEARCH_GENRES, YEAR_FILTERS
} from './constants.js';

import { tmdb, fetchJsonRetry } from './services/tmdb.js';
import { triggerAd, nextAd, triggerAdOpenUrl, triggerAdInNewTab } from './services/ads.js';
import { setupWatchPlayer, stopNoticeRotation } from './services/player.js';
import {
  dlIco, startThanksRotator, openLightbox, showDlModal,
  showServerPage, showEmbedPage, closeDlModal
} from './services/download.js';

// --- Utility Functions ---
function fmtMonth(dateStr) {
  if (!dateStr) return '';
  const [y, m] = dateStr.split('-');
  return (EN_MONTHS[+m - 1] || '') + ' ' + y;
}
function monthKey(dateStr) { return dateStr ? dateStr.slice(0, 7) : '0000-00'; }
function todayISO() { return new Date().toISOString().slice(0, 10); }

let _memStore = {};

// Cached perf-lite flag — checked once, reused everywhere. classList.contains on every click is wasteful.
const _perfLite = document.documentElement.classList.contains('perf-lite');
function lsGet(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v;
  } catch (e) {
    return key in _memStore ? _memStore[key] : fallback;
  }
}
function lsSet(key, val) {
  try {
    localStorage.setItem(key, val);
  } catch (e) {
    _memStore[key] = val;
  }
}

// --- Title Sanitizer & Audio Logic ---
function cleanMovieTitle(title, origLang) {
  if (!title) return '';
  let t = String(title).trim();
  // Strip common noisy language / dubbing tags like [Hindi-Tamil], (Hi-Tamil), [Dual Audio], etc.
  t = t.replace(/\[\s*(Hindi|Tamil|Telugu|English|Bangla|Bengali|Multi|Dual|Hi-Tamil|Hi-Tel|Hi-Eng)[^\]]*\]/gi, '');
  t = t.replace(/\(\s*(Hindi|Tamil|Telugu|English|Bangla|Bengali|Multi|Dual|Hi-Tamil|Hi-Tel|Hi-Eng)[^\)]*\)/gi, '');
  t = t.replace(/\b(Hindi-Tamil|Hi-Tamil|Hindi-Telugu|Hi-Tel|Dual Audio|Multi Audio)\b/gi, '');
  t = t.replace(/\s{2,}/g, ' ').trim();
  return t;
}

// --- Card Format & Audio Logic ---
function getAudioLine(origLang, rating) {
  const r = parseFloat(rating) || 0;
  const orig = AUDIO_LANG[origLang] || (origLang ? origLang.toUpperCase() : 'Eng');

  if (origLang === 'bn') {
    return `Bangla Original [Bengali Audio] | ESub`;
  }
  if (origLang === 'hi') {
    if (r >= 7.0) return `Hindi • Multi Audio [Hindi•Eng•Ben] | ESub`;
    if (r >= 5.0) return `Hindi Original [Hindi•Eng] | ESub`;
    return `Hindi • WEB-DL | ESub`;
  }

  let others = [];
  if (origLang !== 'hi') others.push('Hindi');
  if (origLang !== 'en') others.push('Eng');
  if (origLang !== 'bn') others.push('Ben');
  const audioList = [orig, ...others].join('•');

  if (r === 0) return `Multi Audio [${audioList}] | ESub`;
  if (r >= 8.0) return `Multi Audio 10+ [${audioList}] | Multi Sub`;
  if (r >= 7.0) return `Multi Audio 8+ [${audioList}] | Multi Sub`;
  if (r >= 6.0) return `Dual Audio [${orig}•Hindi•Eng] | ESub`;
  if (r >= 5.0) return `Dual Audio [${orig}•Hindi] | ESub`;
  return `${orig} Dubbed | ESub`;
}

function getCardFormat(rating, origLang) {
  const r = parseFloat(rating) || 0;
  const audio = getAudioLine(origLang, r);
  if (origLang === 'bn') {
    if (r >= 7.5) return { fmt: 'WEB-DL | 4K • 1080p • 720p', audio };
    if (r >= 5.0) return { fmt: 'HDRip | 1080p • 720p • 480p', audio };
    return { fmt: 'Web-DL | 720p • 480p • HQ', audio };
  }
  if (r === 0) return { fmt: 'Web-DL | 1080p • 720p • 480p', audio };
  if (r >= 8.5) return { fmt: 'WEB-DL | 4K UHD • 4K • 1080p • 720p', audio };
  if (r >= 8.0) return { fmt: 'WEB-DL | 4K • 1080p • 720p • 480p', audio };
  if (r >= 7.0) return { fmt: 'WEB-DL | 1080p • 720p • 480p', audio };
  if (r >= 6.0) return { fmt: 'WEB-DL | 1080p • 720p • HQ', audio };
  if (r >= 5.0) return { fmt: 'HDRip | 720p • 480p • HQ', audio };
  return { fmt: 'Web-DL | 720p • 480p • HQ', audio };
}

function posterFallbackMarkup(movie) {
  const title = movie.title || movie.name || 'Movie';
  const year = movie.release_date ? movie.release_date.slice(0, 4) : '';
  const lang = (movie.original_language || '').toUpperCase();
  const meta = [year, lang].filter(Boolean).join(' • ');
  return `<div class="m-poster-placeholder" style="display:${movie.poster_path ? 'none' : 'flex'}">
    <div class="m-poster-fallback-inner">
      <div class="m-poster-fallback-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 8h18M8 4v4M16 4v4M8 13h.01M12 13h.01M16 13h.01M8 17h8"/>
        </svg>
      </div>
      <div class="m-poster-fallback-title">${title}</div>
      ${meta ? `<div class="m-poster-fallback-meta">${meta}</div>` : ''}
    </div>
  </div>`;
}

// --- Image Lazy Loader with Fallback CDNs ---
function buildImgUrls(src) {
  const path = src.replace('https://image.tmdb.org', '');
  return [
    src,
    'https://media.themoviedb.org' + path,
    'https://www.themoviedb.org/t/p' + path.replace('/t/p', ''),
  ];
}

function loadImgWithRetry(img, urls, idx) {
  if (img.dataset.loaded) return; // already loading/loaded
  if (idx >= urls.length) {
    img.style.display = 'none';
    const ph = img.closest('.m-poster')?.querySelector('.m-poster-placeholder');
    if (ph) ph.style.display = 'flex';
    return;
  }
  if (idx === 0) img.dataset.loaded = '1'; // mark to prevent double-load
  const i = new Image();
  i.decoding = 'async';
  i.onload = () => {
    img.src = urls[idx];
    img.classList.add('loaded');
    delete img.dataset.src;
  };
  i.onerror = () => {
    loadImgWithRetry(img, urls, idx + 1);
  };
  i.src = urls[idx];
}

// ── Scroll-speed aware image loader ──
// Fast scroll হলে load pause করে, slow হলে তখন load করে
let _lastScrollY = window.scrollY, _scrollSpeed = 0, _scrollSpeedTimer = null;
function _updateScrollSpeed() {
  const now = window.scrollY;
  _scrollSpeed = Math.abs(now - _lastScrollY);
  _lastScrollY = now;
  clearTimeout(_scrollSpeedTimer);
  _scrollSpeedTimer = setTimeout(() => { _scrollSpeed = 0; }, 150);
}
window.addEventListener('scroll', _updateScrollSpeed, { passive: true });

// Pending image queue — fast scroll এ defer করে, slow হলে load করে
let _imgQueue = [], _imgFlushTimer = null;
function _flushImgQueue() {
  _imgFlushTimer = null;
  if (_scrollSpeed > 800) {
    // এখনো fast scroll — আরো 120ms wait করো
    _imgFlushTimer = setTimeout(_flushImgQueue, 120);
    return;
  }
  const batch = _imgQueue.splice(0);
  batch.forEach(img => {
    if (img.dataset.src && !img.dataset.loaded) {
      const urls = buildImgUrls(img.dataset.src);
      loadImgWithRetry(img, urls, 0);
    }
  });
}

const imgObs = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      const img = e.target;
      imgObs.unobserve(img);
      if (!img.dataset.src || img.dataset.loaded) return;
      if (_scrollSpeed > 600) {
        // Fast scroll: queue করো, তারপর batch load করবো
        _imgQueue.push(img);
        if (!_imgFlushTimer) _imgFlushTimer = setTimeout(_flushImgQueue, 150);
      } else {
        // Normal/slow scroll: সাথে সাথে load করো
        const urls = buildImgUrls(img.dataset.src);
        loadImgWithRetry(img, urls, 0);
      }
    }
  });
}, { rootMargin: _perfLite ? '160px 0px' : '300px 0px', threshold: 0 });


function createSkeletonGrid(count = 12) {
  const grid = document.createElement('div');
  grid.className = 'movie-grid skeleton-grid-holder';
  let html = '';
  for (let i = 0; i < count; i++) {
    html += `
      <div class="skeleton-card">
        <div class="skeleton-poster">
          <div class="skeleton-shimmer"></div>
        </div>
        <div class="skeleton-info">
          <div class="skeleton-line skeleton-title-line"></div>
          <div class="skeleton-line skeleton-sub-line"></div>
        </div>
      </div>
    `;
  }
  grid.innerHTML = html;
  return grid;
}

let _lastClickedMovieId = null;

function makeCard(movie, isAdult, rank = null) {
  const card = document.createElement('div');
  card.className = 'm-card' + (rank ? ' ranked' : '');
  card.dataset.id = movie.id;
  const ratingRaw = movie.vote_average || 0;
  const rating = ratingRaw ? ratingRaw.toFixed(1) : '';
  const year = movie.release_date ? movie.release_date.slice(0, 4) : '';
  const posterUrl = movie.poster_path ? IMG_W342 + movie.poster_path : '';
  const origLang = movie.original_language || 'en';
  const { fmt, audio } = getCardFormat(ratingRaw, origLang);
  const qualLabel = ratingRaw >= 8.5 ? '4K UHD' : ratingRaw >= 8 ? '4K' : ratingRaw >= 7 ? '1080p HD' : ratingRaw >= 6 ? 'HD' : 'Web-DL';
  const audioTagLabel = origLang === 'bn' ? 'Bangla' : (ratingRaw >= 7.5 ? 'Multi Audio 10+' : ratingRaw >= 6 ? 'Dual Audio' : 'Multi Audio');
  const isAdultMovie = isAdult || movie.adult === true || (_activeCat === 'unrated' || _activeCat === 'adult');
  const displayTitle = cleanMovieTitle(movie.title || movie.name || 'অজানা', origLang);

  card.innerHTML = `
    <div class="m-poster">
      ${posterFallbackMarkup(movie)}
      ${posterUrl ? `<img data-src="${posterUrl}" src="" alt="${displayTitle}" decoding="async">` : ''}
      <div class="m-badges-left">
        ${rank ? `<div class="m-rank-num-badge">${rank}</div>` : ''}
        ${isAdultMovie ? `<div class="m-adult-tag">18+</div>` : `<div class="m-qual-badge">${qualLabel}</div>`}
      </div>
      ${rating ? `<div class="m-rating"><svg viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg><span>${rating}</span></div>` : ''}
      <div class="m-audio-tag">${audioTagLabel}</div>
    </div>
    <div class="m-info">
      <div class="m-title">${displayTitle}${year ? ` (${year})` : ''}</div>
      <div class="m-format">${fmt}</div>
      <div class="m-audio">${audio}</div>
    </div>
  `;

  if (posterUrl) imgObs.observe(card.querySelector('img'));
  card.addEventListener('click', () => {
    _lastClickedMovieId = movie.id;
    _savedScrollY = window.scrollY || window.pageYOffset || 0;
    if (_perfLite) {
      // Low-end: no animation, direct open
      openDetail(movie);
    } else {
      card.classList.remove('card-tap');
      void card.offsetWidth;
      card.classList.add('card-tap');
      setTimeout(() => {
        card.classList.remove('card-tap');
        openDetail(movie);
      }, 90);
    }
  }, { passive: false });
  return card;
}

// --- App State ---
let _currentView = 'home';
let _activeCat = CATS[0].id;
let _catDef = null;
let _catSort = 'recent';
let _catInfinity = false;
let _activeSort = 'trending';
let _infinityMode = false;
let _pgPage = 1;
let _pgTotalPages = 2500;
let _pgInfLoading = false;
let _pgInfDone = false;
let _pgApiCursor = 1;
let _homeLoadToken = 0;
let _langRowsToken = 0;
let _catRequestToken = 0;
let _catSeenIds = new Set();
let _homeInfSeenIds = new Set();
let _adultStrategyState = [];
let _catLoadGeneration = 0;
let _loading = false;
let _done = false;
let _catEmptyPageStreak = 0;
let _page = 1;
let _monthData = {};
let _monthOrder = [];

let _homeReturnSort = 'trending';
let _homeReturnScrollY = 0;
let _nrReturnSort = 'trending';
let _nrReturnScrollY = 0;
let _catFromMenu = false; // tracks if current cat page was opened from Menu
let _savedScrollY = 0;
let _detailParent = { view: 'home', scrollY: 0, cat: null, catSort: 'recent', nrLang: null, nrInfinity: false, infinity: false, activeSort: 'trending', lastMovieId: null };
let _detailMovie = null;
// Scroll lock state — declared early so showPage() can access it before Sort Popup section
let _bodyScrollLockCount = 0;
let _lockedBodyScrollY = 0;
let _restoringOverlayHistory = false;

// Centralized overlay unlock. The old implementation used body{position:fixed}
// plus delayed scroll restoration. On Android, navigating while that rAF was
// pending could leave the document visually unlocked but physically frozen.
// Overlays now lock only overflow; the page scroll position itself never moves.
function forceUnlockBodyScroll() {
  _bodyScrollLockCount = 0;
  document.body.classList.remove('sort-popup-lock', 'body-scroll-locked');
  document.body.style.position = '';
  document.body.style.top = '';
  document.body.style.left = '';
  document.body.style.right = '';
  document.body.style.width = '';
  document.body.style.overflow = '';
  document.body.style.touchAction = '';
}

// Page switcher
function showPage(id) {
  // ── FREEZE FIX: Every page transition must release ALL scroll locks ──
  // Any open overlay (menu, search, sort, NR popup) locks the body.
  // If navigation happens without going through the overlay's own close
  // handler (e.g. popstate, back button, detail→home restore), the lock
  // was never released → body stays position:fixed → looks frozen.
  // Solution: unconditionally nuke every scroll lock here, always.
  try {
    document.querySelectorAll('#sortPopup.open, #newReleasePop.open, #pgMenu.open, #pgSearch.open')
      .forEach(el => el.classList.remove('open'));
    _bodyScrollLockCount = 0;
    document.body.classList.remove('sort-popup-lock', 'body-scroll-locked');
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    document.body.style.width = '';
    document.body.style.overflow = '';
    document.body.style.touchAction = '';
  } catch (_) {}

  ['pgHome', 'pgDetail', 'pgLock', 'pgWatch', 'pgDownload', 'pgServer', 'pgEmbed'].forEach(p => {
    const el = document.getElementById(p);
    if (el) el.style.display = p === id ? 'block' : 'none';
  });
  if (id !== 'pgHome') stopHeroRotation();
  else if (_heroMovies.length && !document.hidden) startHeroRotation();
  if (id !== 'pgWatch') stopNoticeRotation();
  if (id === 'pgWatch') {
    document.getElementById('pgWatch').style.display = 'flex';
  } else {
    const pf = document.getElementById('playerFrame');
    if (pf) pf.src = 'about:blank';
  }
  const scrollBtn = document.getElementById('scrollTopBtn');
  if (scrollBtn) {
    if (id !== 'pgHome') scrollBtn.classList.remove('visible');
    scrollBtn.style.display = id === 'pgHome' ? '' : 'none';
  }
  const themeBtn = document.getElementById('themeToggle');
  if (themeBtn) themeBtn.style.display = id === 'pgHome' ? '' : 'none';
}

// --- Hero Section ---
let _heroMovies = [];
const _heroPreloadCache = new Map();
let _heroPreloadQueue = Promise.resolve();
let _heroRotationPaused = false;
let _heroLastManualChange = 0;
let _heroIdx = 0;
let _heroTimer = null;
let _heroImageToken = 0;
let _heroTouchStartX = 0;
let _heroTouchStartY = 0;

// Helper: get ISO date string for N months ago
function _monthsAgoISO(n) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - n);
  return d.toISOString().slice(0, 7); // "YYYY-MM"
}

// Helper: get first/last day of a "YYYY-MM" string
function _monthRange(ym) {
  const [y, m] = ym.split('-').map(Number);
  const first = `${ym}-01`;
  const lastDay = new Date(y, m, 0).getDate();
  const last = `${ym}-${String(lastDay).padStart(2, '0')}`;
  return { first, last };
}

// ─── Hero backdrop helpers ────────────────────────────────────────────────────

// Single TMDB discover call for a language inside a date window.
// `ratingGte` and `voteMin` can be relaxed across retries.
// `needBackdrop` = true for hero (backdrop_path), false for row cards (poster_path).
async function _discoverLangWindow(lang, first, last, ratingGte, voteMin, needBackdrop) {
  const params = {
    with_original_language: lang,
    'primary_release_date.gte': first,
    'primary_release_date.lte': last,
    sort_by: 'vote_average.desc',
    include_adult: false,
  };
  if (ratingGte > 0)  params['vote_average.gte'] = ratingGte;
  if (voteMin   > 0)  params['vote_count.gte']   = voteMin;
  const d = await tmdb('/discover/movie', params);
  const field = needBackdrop ? 'backdrop_path' : 'poster_path';
  return (d.results || []).filter(m => m && m.id && m[field]);
}

// Fetch up to `need` movies for a language, trying progressively wider filters
// until we find enough or exhaust all fallbacks. Never returns empty if TMDB
// has *any* movie for this language.
//
// Strategy — progressive relaxation guarantees EVERY language always returns movies:
//   Pass 1-3 – cur/prev/prev2 month,  rating≥5, votes≥3,  with image
//   Pass 4   – last 6 months,          rating≥4, votes≥1,  with image
//   Pass 5   – last 12 months,         no rating filter,    with image
//   Pass 6   – all-time, popularity,   no filter,           with image
//   Pass 7   – all-time, popularity,   no filter,           WITHOUT image req (row cards only)
//
// `needBackdrop` = true  → hero backdrop rotation (backdrop_path required up to Pass 6)
// `needBackdrop` = false → home row mini-cards   (poster_path preferred; Pass 7 takes anything)
async function _fetchLangBackdrops(lang, need, needBackdrop) {
  const today  = new Date().toISOString().slice(0, 10);
  const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  const seen      = new Set();
  const collected = [];

  const merge = (arr) => {
    for (const m of arr) {
      if (collected.length >= need) break;
      if (m && m.id && !seen.has(m.id)) { seen.add(m.id); collected.push(m); }
    }
  };

  // Passes 1-3: per-month windows with strict quality filter
  for (let mo = 0; mo < 3 && collected.length < need; mo++) {
    const { first, last } = _monthRange(_monthsAgoISO(mo));
    const res = await _discoverLangWindow(lang, first, last, 5, 3, needBackdrop).catch(() => []);
    merge(res);
  }
  if (collected.length >= need) return collected.slice(0, need);

  // Pass 4: last 6 months, relaxed quality
  const res4 = await _discoverLangWindow(lang, daysAgo(180), today, 4, 1, needBackdrop).catch(() => []);
  merge(res4);
  if (collected.length >= need) return collected.slice(0, need);

  // Pass 5: last 12 months, any rating
  const res5 = await _discoverLangWindow(lang, daysAgo(365), today, 0, 0, needBackdrop).catch(() => []);
  merge(res5);
  if (collected.length >= need) return collected.slice(0, need);

  // Pass 6: all-time, popularity sort, still requiring image
  try {
    const field = needBackdrop ? 'backdrop_path' : 'poster_path';
    const d6 = await tmdb('/discover/movie', { with_original_language: lang, sort_by: 'popularity.desc', include_adult: false });
    merge((d6.results || []).filter(m => m && m.id && m[field]));
  } catch (_) {}
  if (collected.length >= need || needBackdrop) return collected.slice(0, need);

  // Pass 7 (row cards only): all-time, no image requirement — makeMiniCard has a text fallback
  try {
    const d7 = await tmdb('/discover/movie', { with_original_language: lang, sort_by: 'popularity.desc', include_adult: false });
    merge((d7.results || []).filter(m => m && m.id));
  } catch (_) {}

  return collected.slice(0, need);
}

async function loadHero() {
  // Every language must appear — no exceptions
  const HERO_LANGS = ['hi', 'en', 'bn', 'ta', 'te', 'ko', 'ja', 'ml', 'zh', 'tr', 'es', 'th', 'kn', 'mr'];
  const MAX_PER_LANG = 5;

  // Trending (day + week) — always shown first for freshness
  const [trendDay, trendWeek] = await Promise.all([
    tmdb('/trending/movie/day',  { language: 'en-US' }).catch(() => ({ results: [] })),
    tmdb('/trending/movie/week', { language: 'en-US' }).catch(() => ({ results: [] })),
  ]);

  const seen = new Set();
  const trendMovies = [];
  const dayR  = (trendDay.results  || []).filter(m => m && m.id && m.backdrop_path);
  const weekR = (trendWeek.results || []).filter(m => m && m.id && m.backdrop_path);
  const maxT  = Math.max(dayR.length, weekR.length);
  for (let i = 0; i < maxT; i++) {
    if (dayR[i]  && !seen.has(dayR[i].id))  { seen.add(dayR[i].id);  trendMovies.push(dayR[i]); }
    if (weekR[i] && !seen.has(weekR[i].id)) { seen.add(weekR[i].id); trendMovies.push(weekR[i]); }
  }

  // Fetch per-language in parallel — progressive fallback guarantees results
  const langResults = await Promise.all(
    HERO_LANGS.map(lang => _fetchLangBackdrops(lang, MAX_PER_LANG, true))
  );

  // Round-robin interleave: hi[0],en[0],bn[0]...kn[0], hi[1],en[1]...
  const langSlots = langResults.filter(r => r.length > 0);
  const interleaved = [];
  const maxSlot = Math.max(...langSlots.map(r => r.length), 0);
  for (let i = 0; i < maxSlot; i++) {
    for (const slot of langSlots) {
      if (slot[i] && !seen.has(slot[i].id)) {
        seen.add(slot[i].id);
        interleaved.push(slot[i]);
      }
    }
  }

  // Trending first (up to 10), then all language movies — 100+ total is fine
  _heroMovies = [
    ...trendMovies.slice(0, 10),
    ...interleaved,
  ].filter(m => m && m.id && m.backdrop_path);

  if (_heroMovies.length) {
    renderHero(0);
    startHeroRotation();
  } else {
    // Absolute fallback
    try {
      const d = await tmdb('/trending/movie/week', { language: 'en-US' });
      _heroMovies = (d.results || []).filter(m => m && m.id && m.backdrop_path).slice(0, 30);
      if (_heroMovies.length) { renderHero(0); startHeroRotation(); }
    } catch (_e) {}
  }
}

function renderHero(idx) {
  if (!_heroMovies.length) return;
  // Skip any entry without backdrop_path — never show a broken/black slide
  let safeIdx = (idx + _heroMovies.length) % _heroMovies.length;
  let _tries = 0;
  while (_tries < _heroMovies.length && !_heroMovies[safeIdx]?.backdrop_path) {
    safeIdx = (safeIdx + 1) % _heroMovies.length;
    _tries++;
  }
  if (!_heroMovies[safeIdx]?.backdrop_path) return; // nothing with backdrop at all
  _heroIdx = safeIdx;
  const m = _heroMovies[_heroIdx];
  if (!m) return;
  const bg = document.getElementById('heroBg');
  const title = document.getElementById('heroTitle');
  const year = document.getElementById('heroYear');
  const rating = document.getElementById('heroRating');
  const badge = document.getElementById('heroBadge');
  const langBadge = document.getElementById('heroLangBadge');
  const curNum = document.getElementById('heroCurNum');
  const totalNum = document.getElementById('heroTotalNum');

  if (curNum) curNum.textContent = String(_heroIdx + 1).padStart(2, '0');
  if (totalNum) totalNum.textContent = String(_heroMovies.length).padStart(2, '0');

  const imageToken = ++_heroImageToken;
  bg.style.opacity = '0';
  const primary = `${IMG_W780}${m.backdrop_path}`;
  const fallback = m.poster_path ? `${IMG_W500}${m.poster_path}` : '';
  const loadImage = (src, allowFallback) => {
    if (!src || imageToken !== _heroImageToken) return;
    bg.onload = () => {
      if (imageToken === _heroImageToken) {
        bg.style.opacity = '1';
        // Reveal hero UI only after backdrop image is ready — no more black screen flash
        const hc = document.getElementById('heroContent');
        const hcb = document.getElementById('heroCounterBox');
        if (hc)  { hc.style.visibility  = 'visible'; hc.style.opacity  = '1'; }
        if (hcb) { hcb.style.visibility = 'visible'; hcb.style.opacity = '1'; }
      }
    };
    bg.onerror = () => {
      if (imageToken !== _heroImageToken) return;
      bg.onerror = null;
      if (allowFallback && fallback && src !== fallback) {
        loadImage(fallback, false);
      } else {
        bg.style.opacity = '0';
        // Even if backdrop fails, still reveal hero text/counter so the page isn't frozen
        const hc = document.getElementById('heroContent');
        const hcb = document.getElementById('heroCounterBox');
        if (hc)  { hc.style.visibility  = 'visible'; hc.style.opacity  = '1'; }
        if (hcb) { hcb.style.visibility = 'visible'; hcb.style.opacity = '1'; }
      }
    };
    const cached = _heroPreloadCache.get(src);
    if (cached && typeof cached !== 'string' && cached.complete) {
      bg.src = cached.src;
      bg.onload?.();
    } else {
      bg.src = src;
    }
  };
  // No delay — load immediately, opacity transition handles the fade
  loadImage(primary, true);
  // Preload only one upcoming hero image and keep a tiny cache.
  // Creating a new Image() on every rapid slide can build up decoded
  // bitmaps on low-memory phones and eventually make the page appear frozen.
  const nextIdx = (_heroIdx + 1) % _heroMovies.length;
  const nextM = _heroMovies[nextIdx];
  if (!_perfLite && nextM && nextM.backdrop_path) queueHeroPreload(`${IMG_W780}${nextM.backdrop_path}`);

  title.textContent = cleanMovieTitle(m.title || m.name || '', m.original_language);
  year.textContent = m.release_date ? m.release_date.slice(0, 4) : '';
  rating.textContent = m.vote_average ? `★ ${m.vote_average.toFixed(1)}` : '';
  const r = m.vote_average || 0;
  badge.textContent = r >= 8.5 ? '4K UHD' : r >= 8 ? '4K' : r >= 7 ? '1080p HD' : r >= 6 ? 'HD' : 'Web-DL';

  if (langBadge) {
    const langCode = m.original_language || '';
    const langName = LANG_NAMES[langCode] || (langCode ? langCode.toUpperCase() : '');
    if (langName) {
      langBadge.textContent = langName;
      langBadge.style.display = 'inline-block';
    } else {
      langBadge.style.display = 'none';
    }
  }

  // Prev / Next button listeners
  const prevBtn = document.getElementById('heroPrevBtn');
  const nextBtn = document.getElementById('heroNextBtn');
  if (prevBtn) {
    prevBtn.onclick = (e) => {
      e.stopPropagation();
      e.preventDefault();
      const now = performance.now();
      if (now - _heroLastManualChange < 260) return;
      _heroLastManualChange = now;
      clearInterval(_heroTimer);
      renderHero(_heroIdx - 1);
      startHeroRotation();
    };
  }
  if (nextBtn) {
    nextBtn.onclick = (e) => {
      e.stopPropagation();
      e.preventDefault();
      const now = performance.now();
      if (now - _heroLastManualChange < 260) return;
      _heroLastManualChange = now;
      clearInterval(_heroTimer);
      renderHero(_heroIdx + 1);
      startHeroRotation();
    };
  }

  const section = document.getElementById('heroSection');
  if (section && !section.dataset.swipeBound) {
    section.dataset.swipeBound = '1';
    section.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length) {
        _heroTouchStartX = e.touches[0].clientX;
        _heroTouchStartY = e.touches[0].clientY;
      }
    }, { passive: true });

    section.addEventListener('touchend', (e) => {
      if (e.changedTouches && e.changedTouches.length) {
        const dx = e.changedTouches[0].clientX - _heroTouchStartX;
        const dy = e.changedTouches[0].clientY - _heroTouchStartY;
        // Horizontal swipe detected
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          clearInterval(_heroTimer);
          if (dx > 0) {
            renderHero(_heroIdx - 1);
          } else {
            renderHero(_heroIdx + 1);
          }
          startHeroRotation();
        }
      }
    }, { passive: true });
  }

  // Hero no longer opens the detail page when tapping anywhere on the backdrop.
  // Keep actions explicit: Play opens the movie details, Download starts the existing download flow.
  const playBtn = document.getElementById('heroPlayBtn');
  const downloadBtn = document.getElementById('heroDownloadBtn');
  if (playBtn) {
    playBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const movie = _heroMovies[_heroIdx];
      if (movie) openDetail(movie);
    };
  }
  if (downloadBtn) {
    downloadBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const movie = _heroMovies[_heroIdx];
      if (movie) openLockTab(movie.id, 'download');
    };
  }
}

function queueHeroPreload(src) {
  if (_perfLite || !src || _heroPreloadCache.has(src)) return;
  // Do not allow a long promise chain to build when the user rapidly changes
  // the hero. One queued preload is enough for the next slide.
  if ([..._heroPreloadCache.values()].includes('queued')) return;
  _heroPreloadCache.set(src, 'queued');
  // Keep at most four URLs in memory; remove the oldest decoded entry.
  while (_heroPreloadCache.size > 4) {
    const first = _heroPreloadCache.keys().next().value;
    _heroPreloadCache.delete(first);
  }
  _heroPreloadQueue = _heroPreloadQueue.then(() => new Promise(resolve => {
    if (document.hidden) { _heroPreloadCache.delete(src); resolve(); return; }
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { _heroPreloadCache.set(src, img); resolve(); };
    img.onerror = () => { _heroPreloadCache.delete(src); resolve(); };
    img.src = src;
  }));
}

function stopHeroRotation() {
  if (_heroTimer) { clearInterval(_heroTimer); _heroTimer = null; }
}

function startHeroRotation() {
  stopHeroRotation();
  if (!_heroMovies.length || document.hidden) return;
  _heroTimer = setInterval(() => {
    if (document.hidden || _heroRotationPaused) return;
    renderHero((_heroIdx + 1) % _heroMovies.length);
  }, 5200);
}

// Browsers may keep JS timers alive while the tab is backgrounded. Pause the
// hero there so low-end phones do not keep decoding/animating artwork.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopHeroRotation();
  else if (_heroMovies.length && _currentView === 'home') startHeroRotation();
});

// --- Home Sort & Multi-Tier 10,000+ Page URL Generation ---
function getSortUrl(page) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const today = todayISO();

  if (_activeSort === 'trending') {
    if (p <= 500) {
      return `${TMDB_BASE}/trending/movie/week?api_key=${TMDB_KEY}&page=${p}`;
    } else if (p <= 1000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&vote_count.gte=50&include_adult=false&page=${p - 500}`;
    } else if (p <= 1500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=revenue.desc&include_adult=false&page=${p - 1000}`;
    } else if (p <= 2000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_count.desc&include_adult=false&page=${p - 1500}`;
    } else if (p <= 2500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&primary_release_date.gte=2025-01-01&include_adult=false&page=${p - 2000}`;
    } else if (p <= 3000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&primary_release_date.gte=2024-01-01&primary_release_date.lte=2024-12-31&include_adult=false&page=${p - 2500}`;
    } else if (p <= 3500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&primary_release_date.gte=2023-01-01&primary_release_date.lte=2023-12-31&include_adult=false&page=${p - 3000}`;
    } else if (p <= 4000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&primary_release_date.gte=2020-01-01&primary_release_date.lte=2022-12-31&include_adult=false&page=${p - 3500}`;
    } else if (p <= 4500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&primary_release_date.gte=2015-01-01&primary_release_date.lte=2019-12-31&include_adult=false&page=${p - 4000}`;
    } else if (p <= 5000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&primary_release_date.gte=2010-01-01&primary_release_date.lte=2014-12-31&include_adult=false&page=${p - 4500}`;
    } else if (p <= 5500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&primary_release_date.gte=2000-01-01&primary_release_date.lte=2009-12-31&include_adult=false&page=${p - 5000}`;
    } else if (p <= 6000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&primary_release_date.gte=1990-01-01&primary_release_date.lte=1999-12-31&include_adult=false&page=${p - 5500}`;
    } else if (p <= 6500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&primary_release_date.gte=1980-01-01&primary_release_date.lte=1989-12-31&include_adult=false&page=${p - 6000}`;
    } else if (p <= 7000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&primary_release_date.gte=1970-01-01&primary_release_date.lte=1979-12-31&include_adult=false&page=${p - 6500}`;
    } else if (p <= 7500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&with_genres=28|12&include_adult=false&page=${p - 7000}`;
    } else if (p <= 8000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&with_genres=878|14&include_adult=false&page=${p - 7500}`;
    } else if (p <= 8500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&with_genres=53|80&include_adult=false&page=${p - 8000}`;
    } else if (p <= 9000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&with_genres=16&include_adult=false&page=${p - 8500}`;
    } else if (p <= 9500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&with_genres=10749|35&include_adult=false&page=${p - 9000}`;
    } else {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=popularity.desc&vote_count.gte=10&include_adult=false&page=${((p - 9501) % 500) + 1}`;
    }
  } else if (_activeSort === 'top') {
    if (p <= 500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.5&vote_count.gte=100&include_adult=false&page=${p}`;
    } else if (p <= 1000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.2&vote_count.gte=50&include_adult=false&page=${p - 500}`;
    } else if (p <= 1500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=30&include_adult=false&page=${p - 1000}`;
    } else if (p <= 2000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=15&include_adult=false&page=${p - 1500}`;
    } else if (p <= 2500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=5&include_adult=false&page=${p - 2000}`;
    } else if (p <= 3000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=20&primary_release_date.gte=2024-01-01&include_adult=false&page=${p - 2500}`;
    } else if (p <= 3500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=20&primary_release_date.gte=2022-01-01&primary_release_date.lte=2023-12-31&include_adult=false&page=${p - 3000}`;
    } else if (p <= 4000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=20&primary_release_date.gte=2018-01-01&primary_release_date.lte=2021-12-31&include_adult=false&page=${p - 3500}`;
    } else if (p <= 4500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=20&primary_release_date.gte=2010-01-01&primary_release_date.lte=2017-12-31&include_adult=false&page=${p - 4000}`;
    } else if (p <= 5000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=20&primary_release_date.gte=2000-01-01&primary_release_date.lte=2009-12-31&include_adult=false&page=${p - 4500}`;
    } else if (p <= 5500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=20&primary_release_date.gte=1990-01-01&primary_release_date.lte=1999-12-31&include_adult=false&page=${p - 5000}`;
    } else if (p <= 6000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=20&primary_release_date.gte=1980-01-01&primary_release_date.lte=1989-12-31&include_adult=false&page=${p - 5500}`;
    } else if (p <= 6500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=20&primary_release_date.gte=1970-01-01&primary_release_date.lte=1979-12-31&include_adult=false&page=${p - 6000}`;
    } else if (p <= 7000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=15&with_genres=28|18&include_adult=false&page=${p - 6500}`;
    } else if (p <= 7500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=15&with_genres=878|53&include_adult=false&page=${p - 7000}`;
    } else if (p <= 8000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=15&with_genres=80|9648&include_adult=false&page=${p - 7500}`;
    } else if (p <= 8500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=15&with_genres=10749|35&include_adult=false&page=${p - 8000}`;
    } else if (p <= 9000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=15&with_genres=16&include_adult=false&page=${p - 8500}`;
    } else if (p <= 9500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=15&with_genres=36|10752&include_adult=false&page=${p - 9000}`;
    } else {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_average.gte=7.0&vote_count.gte=10&include_adult=false&page=${((p - 9501) % 500) + 1}`;
    }
  } else {
    if (p <= 500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=primary_release_date.desc&primary_release_date.lte=${today}&include_adult=false&page=${p}`;
    } else if (p <= 1000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=primary_release_date.desc&primary_release_date.lte=2024-12-31&include_adult=false&page=${p - 500}`;
    } else if (p <= 1500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=primary_release_date.desc&primary_release_date.lte=2023-12-31&include_adult=false&page=${p - 1000}`;
    } else if (p <= 2000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=primary_release_date.desc&primary_release_date.lte=2022-12-31&include_adult=false&page=${p - 1500}`;
    } else if (p <= 2500) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=primary_release_date.desc&primary_release_date.lte=2020-12-31&include_adult=false&page=${p - 2000}`;
    } else if (p <= 3000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=primary_release_date.desc&primary_release_date.lte=2018-12-31&include_adult=false&page=${p - 2500}`;
    } else if (p <= 4000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=primary_release_date.desc&primary_release_date.lte=2015-12-31&include_adult=false&page=${((p - 3000 - 1) % 500) + 1}`;
    } else if (p <= 5000) {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=primary_release_date.desc&primary_release_date.lte=2010-12-31&include_adult=false&page=${((p - 4000 - 1) % 500) + 1}`;
    } else {
      return `${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&sort_by=primary_release_date.desc&include_adult=false&page=${((p - 1) % 500) + 1}`;
    }
  }
}

function updatePagination() {
  const bar = document.getElementById('paginationBar');
  const info = document.getElementById('pageInfo');
  const prev = document.getElementById('pgPrev');
  const next = document.getElementById('pgNext');
  const infBtn = document.getElementById('pgInfBtn');

  if (_infinityMode) {
    bar.classList.remove('visible');
    return;
  }
  if (_pgTotalPages > 1) {
    bar.classList.add('visible');
    info.textContent = `Page ${_pgPage} / ${_pgTotalPages}`;
    prev.disabled = (_pgPage <= 1);
    next.disabled = (_pgPage >= _pgTotalPages);
    if (infBtn) infBtn.style.display = 'flex';
  } else {
    bar.classList.remove('visible');
    if (infBtn) infBtn.style.display = 'none';
  }
}

async function loadPagedMovies() {
  const token = ++_homeLoadToken;
  const uiPage = _pgPage;
  const apiStart = (uiPage - 1) * 2 + 1;
  _pgApiCursor = apiStart;
  _pgInfDone = false;
  _infinityMode = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
  const mc = document.getElementById('movieContainer');
  mc.classList.add('fading');
  
  // Show high quality skeleton loader cards
  mc.innerHTML = '';
  mc.appendChild(createSkeletonGrid(20));
  mc.classList.remove('fading');

  const spin = document.getElementById('loadSpin');
  if (spin) spin.style.display = 'block';

  try {
    const d1 = await fetchJsonRetry(getSortUrl(apiStart));
    if (token !== _homeLoadToken) return;
    _pgTotalPages = 10000;
    _pgApiCursor = apiStart + 1;
    const seen = new Set();
    const movies = (d1.results || []).filter(m => m && m.id && m.poster_path && (_activeSort !== 'top' || Number(m.vote_average || 0) >= 7) && !seen.has(String(m.id)) && seen.add(String(m.id))).slice(0, _perfLite ? 20 : 25);
    
    // Replace skeleton grid with real loaded movies
    mc.innerHTML = '';
    const grid = document.createElement('div');
    grid.className = 'movie-grid';
    const isTrendingPage1 = _activeSort === 'trending' && _pgPage === 1;
    // DocumentFragment দিয়ে batch append — একবার reflow
    const frag = document.createDocumentFragment();
    movies.forEach((m, idx) => frag.appendChild(makeCard(m, false, null)));
    grid.appendChild(frag);
    mc.appendChild(grid);
    updatePagination();
  } catch (e) {
    if (token === _homeLoadToken) {
      mc.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-title">${typeof navigator !== 'undefined' && !navigator.onLine ? 'No internet connection' : 'Failed to load movies'}</div>
          <div class="empty-state-sub">Please check your connection and try again</div>
          <button class="offline-retry-btn" style="margin-top:10px;padding:8px 20px;font-size:13px;cursor:pointer;background:#e50914;color:#fff;border:none;border-radius:4px;" onclick="window._retryCurrentFeed ? window._retryCurrentFeed() : location.reload()">🔄 Retry Now</button>
          <button class="offline-retry-btn" style="margin-top:10px;margin-left:10px;padding:8px 20px;font-size:13px;cursor:pointer;background:#333;color:#fff;border:none;border-radius:4px;" onclick="location.reload()">Refresh Page</button>
        </div>
      `;
      updatePagination();
    }
  } finally {
    if (token === _homeLoadToken && spin) spin.style.display = 'none';
  }
}

function resetAndLoad() {
  _pgPage = 1;
  _pgApiCursor = 1;
  _infinityMode = false;
  _pgInfDone = false;
  _pgInfLoading = false;
  _homeInfSeenIds = new Set();
  loadPagedMovies();
}

async function loadInfinityPage() {
  if (_pgInfLoading || _pgInfDone) return;
  _pgInfLoading = true;
  const requestPage = _pgApiCursor;
  const spin = document.getElementById('loadSpin');
  if (spin) spin.style.display = 'block';
  
  const mc = document.getElementById('movieContainer');
  let skeletonHolder = null;
  if (!mc.children.length) {
    skeletonHolder = createSkeletonGrid(12);
    mc.appendChild(skeletonHolder);
  }

  try {
    const d = await fetchJsonRetry(getSortUrl(requestPage));
    if (requestPage !== _pgApiCursor || !_infinityMode) return;
    const maxPages = 10000;
    let movies = (d.results || []).filter(m => m && m.id && m.poster_path);
    if (_activeSort === 'top') movies = movies.filter(m => Number(m.vote_average || 0) >= 7);
    const fresh = movies.filter(m => !_homeInfSeenIds.has(String(m.id)));
    fresh.forEach(m => _homeInfSeenIds.add(String(m.id)));
    
    if (skeletonHolder && skeletonHolder.parentNode) {
      skeletonHolder.remove();
    }

    if (fresh.length) {
      let grid = mc.querySelector('.movie-grid:last-child');
      if (!grid || grid.children.length >= 40) {
        grid = document.createElement('div');
        grid.className = 'movie-grid';
        mc.appendChild(grid);
      }
      const frag = document.createDocumentFragment();
      fresh.forEach(m => frag.appendChild(makeCard(m, false)));
      grid.appendChild(frag);
    }
    _pgApiCursor = requestPage + 1;
    if (requestPage >= maxPages || _pgApiCursor > maxPages) {
      _pgInfDone = true;
    } else if (!movies.length) {
      _pgInfLoading = false;
      if (spin) spin.style.display = 'none';
      await new Promise(r => setTimeout(r, 40));
      return loadInfinityPage();
    }
    const fb = document.getElementById('loadMoreFallback');
    const doneText = document.getElementById('loadDoneText');
    if (fb) fb.classList.remove('visible');
    if (doneText) doneText.classList.toggle('visible', _pgInfDone);
  } catch (e) {
    if (skeletonHolder && skeletonHolder.parentNode) skeletonHolder.remove();
    const fb = document.getElementById('loadMoreFallback');
    const doneText = document.getElementById('loadDoneText');
    if (doneText) doneText.classList.remove('visible');
    if (fb) { fb.classList.add('visible'); fb.disabled = false; }
  } finally {
    _pgInfLoading = false;
    if (spin) spin.style.display = 'none';
  }
}

function enableInfinityMode() {
  if (_nrLang && _catDef?.type === 'nr') {
    // NR infinity mode: already in NR scroll, just continue loading
    _nrInfinity = true;
    loadNRMovies();
    return;
  }
  _homeReturnScrollY = window.scrollY || window.pageYOffset || 0;
  _homeReturnSort = _activeSort || 'trending';
  _infinityMode = true;
  _currentView = 'infinity';
  _pgInfLoading = false;
  _pgInfDone = false;
  _homeInfSeenIds = new Set();
  history.pushState({ view: 'infinity', activeSort: _activeSort, homeScrollY: _homeReturnScrollY, lastMovieId: _lastClickedMovieId }, '', location.pathname);
  document.getElementById('heroSection').style.display = 'none';
  document.getElementById('langRowsSection').style.display = 'none';
  document.getElementById('paginationBar').classList.remove('visible');

  let bb = document.getElementById('nrBackBar');
  if (!bb) {
    bb = document.createElement('div');
    bb.id = 'nrBackBar';
    document.getElementById('pgHome').insertBefore(bb, document.getElementById('movieContainer'));
  }
  const sortLabel = _activeSort === 'trending' ? 'Trending' : _activeSort === 'top' ? 'IMDb 7+' : 'New Release';
  bb.style.display = 'flex';
  bb.innerHTML = `
    <button id="nrBackBtn" aria-label="Back">
      <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
    </button>
    <div id="nrBackTitle">${sortLabel} — Infinite Scroll</div>
  `;
  document.getElementById('nrBackBtn').onclick = () => history.back();
  loadInfinityPage();
}

// --- Home Horizontal Rows ---
// Home rows intentionally render a lightweight 5-card preview window.
// "See All" remains the entry point to the existing infinite-scroll view.
function makeMiniCard(m, rank = null) {
  const card = document.createElement('div');
  card.className = 'lang-mini-card' + (rank ? ' ranked' : '');
  const posterSrc = m.poster_path ? `${IMG_W342}${m.poster_path}` : '';
  const ratingRaw = m.vote_average || 0;
  const rating = ratingRaw ? ratingRaw.toFixed(1) : '';
  const qualLabel = ratingRaw >= 8.5 ? '4K UHD' : ratingRaw >= 8 ? '4K' : ratingRaw >= 7 ? '1080p HD' : ratingRaw >= 6 ? 'HD' : 'Web-DL';
  const isBn = m.original_language === 'bn';
  const miniAudioTag = isBn ? 'Bangla' : 'Multi Audio';
  const displayTitle = cleanMovieTitle(m.title || m.name || '', m.original_language);

  card.innerHTML = `
    <div class="lang-mini-poster-wrap">
      ${posterSrc
        ? `<img class="lang-mini-poster" src="${posterSrc}" alt="${displayTitle}" decoding="async" loading="lazy">`
        : `<div class="lang-mini-poster" style="display:flex;align-items:center;justify-content:center;background:#141420;color:rgba(255,255,255,.3);font-size:10px;text-align:center;padding:8px">${displayTitle || 'Movie'}</div>`
      }
      <div class="m-badges-left">
        <div class="m-qual-badge">${qualLabel}</div>
      </div>
      ${rating ? `<div class="m-rating"><svg viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg><span>${rating}</span></div>` : ''}
      ${rank ? `<div class="m-rank-watermark">${rank}</div>` : ''}
      <div class="m-audio-tag">${miniAudioTag}</div>
    </div>
`;

  card.onclick = () => openDetail(m);
  return card;
}

async function buildLangRows() {
  const section = document.getElementById('langRowsSection');
  if (!section) return;
  const token = ++_langRowsToken;
  section.innerHTML = '';

  // Home rows are intentionally lazy: create lightweight shells first and
  // fetch the 5-card preview only when a row approaches the viewport.
  if (window._homeRowObserver) window._homeRowObserver.disconnect();
  const rowObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      rowObserver.unobserve(entry.target);
      const fn = entry.target._loadHomeRow;
      if (fn) fn();
    }
  }, { rootMargin: '280px 0px', threshold: 0.01 });
  window._homeRowObserver = rowObserver;

  const ICON_TRENDING = `<svg viewBox="0 0 24 24" fill="#e50914" width="16" height="16" style="display:inline-block;vertical-align:-2px;margin-right:6px"><path d="M8.5 14.5A2.5 2.5 0 0011 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 11-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 002.5 2.5z"/></svg>`;
  const ICON_STAR = `<svg viewBox="0 0 24 24" fill="#f5c518" width="16" height="16" style="display:inline-block;vertical-align:-2px;margin-right:6px"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>`;
  const ICON_NEW = `<svg viewBox="0 0 24 24" fill="none" stroke="#e50914" stroke-width="2" width="16" height="16" style="display:inline-block;vertical-align:-2px;margin-right:6px"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
  const ICON_4K = `<svg viewBox="0 0 24 24" fill="none" stroke="#f5c518" stroke-width="2" width="16" height="16" style="display:inline-block;vertical-align:-2px;margin-right:6px"><polygon points="6 2 18 2 22 8 12 22 2 8 6 2"/></svg>`;
  const ICON_FILM = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16" style="display:inline-block;vertical-align:-2px;margin-right:6px"><rect x="2" y="2" width="20" height="20" rx="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/></svg>`;

  const addSection = ({ id, title, icon, fetchFn, seeAllFn, isRanked = false, priority = false }) => {
    if (token !== _langRowsToken || section.style.display === 'none') return;
    const rowEl = document.createElement('div');
    rowEl.className = 'lang-row home-lazy-row';
    rowEl.dataset.loaded = '0';
    rowEl.innerHTML = `
      <div class="lang-row-head">
        <div class="lang-row-title"><span>${icon}</span>${title}</div>
        <div class="lang-row-more" id="more-${id}">See All →</div>
      </div>
      <div class="lang-row-scroll" id="lrs-${id}"></div>
      <div class="lang-row-divider"></div>`;
    const scroll = rowEl.querySelector(`#lrs-${id}`);
    if (seeAllFn) rowEl.querySelector(`#more-${id}`).onclick = seeAllFn;

    let loading = false;
    rowEl._loadHomeRow = async () => {
      if (loading || rowEl.dataset.loaded === '1') return;
      loading = true;
      try {
        const d = await fetchFn(1);
        if (token !== _langRowsToken || section.style.display === 'none') return;
        // _fetchLangBackdrops already guarantees valid results with progressive fallback;
        // only basic null-guard here — no poster_path filter that would drop small-lang movies
        const movies = (d.results || []).filter(m => m && m.id).slice(0, 5);
        movies.forEach((m, idx) => scroll.appendChild(makeMiniCard(m, isRanked ? idx + 1 : null)));
        rowEl.dataset.loaded = '1';
      } catch (e) {
        // Keep the row shell usable; retry once it re-enters the viewport.
        rowEl.dataset.loaded = '0';
      } finally {
        loading = false;
      }
    };

    section.appendChild(rowEl);
    if (priority) rowEl._loadHomeRow();
    else rowObserver.observe(rowEl);
  };

  const today = new Date().toISOString().slice(0, 10);
  const threeMonthsAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  addSection({
    id: 'home-trending', title: 'Trending This Week', icon: ICON_TRENDING,
    fetchFn: pg => tmdb('/trending/movie/week', { page: pg }), limit: 20, isRanked: false, priority: true,
    seeAllFn: () => { _activeSort='trending'; _infinityMode=false; _pgPage=1; document.querySelectorAll('.sort-btn').forEach(b=>b.classList.toggle('active',b.dataset.sort==='trending')); loadPagedMovies(); window.scrollTo({top:0,behavior:'smooth'}); }
  });
  addSection({
    id: 'home-top', title: 'IMDb 7+ Top Rated', icon: ICON_STAR,
    fetchFn: pg => tmdb('/discover/movie', {'vote_average.gte':7,'vote_count.gte':150,sort_by:'popularity.desc',include_adult:false,page:pg}),
    seeAllFn: () => { _activeSort='top'; _infinityMode=false; _pgPage=1; document.querySelectorAll('.sort-btn').forEach(b=>b.classList.toggle('active',b.dataset.sort==='top')); loadPagedMovies(); window.scrollTo({top:0,behavior:'smooth'}); }
  });
  addSection({
    id: 'home-new', title: 'New Releases (Last 3 Months)', icon: ICON_NEW,
    fetchFn: pg => tmdb('/discover/movie', {sort_by:'primary_release_date.desc','primary_release_date.lte':today,'primary_release_date.gte':threeMonthsAgo,include_adult:false,'with_runtime.gte':50,page:pg}),
    seeAllFn: () => openNewReleaseLangPopup()
  });
  addSection({
    id: 'home-4k', title: '4K Premium Quality', icon: ICON_4K,
    fetchFn: pg => tmdb('/discover/movie', {'vote_average.gte':7.0,'vote_count.gte':300,sort_by:'vote_average.desc',include_adult:false,page:pg}),
    seeAllFn: () => { const c=ALL_CATS.find(x=>x.id==='4k'); if(c) openCatPage(c,'recent'); }
  });
  for (const row of LANG_ROWS) {
    if (token !== _langRowsToken || section.style.display === 'none') return;
    // Capture `lang` in closure for async fetchFn
    const _lang = row.lang;
    addSection({
      id: 'home-lang-' + _lang, title: row.label, icon: ICON_FILM,
      fetchFn: async (_pg) => {
        const movies = await _fetchLangBackdrops(_lang, 5, false);
        return { results: movies };
      },
      seeAllFn: () => { const cat=ALL_CATS.find(c=>c.lang===_lang)||{id:_lang,label:row.label,type:'lang',lang:_lang}; openSortPopup(cat); }
    });
  }
}

// --- Category & Month Rendering ---
function renderMonths(newMovies) {
  const container = document.getElementById('movieContainer');
  const activeCat = getActiveCat();
  const isAdult = ['unrated', 'adult'].includes(activeCat?.id) || ['unrated', 'adult'].includes(activeCat?.type);
  const newMonthKeys = [...new Set(newMovies.map(m => monthKey(m.release_date)))];

  newMonthKeys.forEach(mk => {
    let sec = document.getElementById('ms-' + mk);
    if (!sec) {
      sec = document.createElement('div');
      sec.id = 'ms-' + mk;
      sec.innerHTML = `
        <div class="month-head" data-mk="${mk}">
          <span class="month-label">${_monthData[mk].label}</span>
          <div class="month-line"></div>
        </div>
        <div class="movie-grid" id="mg-${mk}"></div>
      `;
      const sorted = _monthOrder;
      const myIdx = sorted.indexOf(mk);
      let inserted = false;
      const all = [...container.querySelectorAll('[id^="ms-"]')];
      for (let i = 0; i < all.length; i++) {
        const sk = all[i].id.replace('ms-', '');
        if (sorted.indexOf(sk) > myIdx) {
          container.insertBefore(sec, all[i]);
          inserted = true;
          break;
        }
      }
      if (!inserted) container.appendChild(sec);
    }
    const grid = document.getElementById('mg-' + mk);
    const existing = new Set([...grid.querySelectorAll('.m-card')].map(c => c.dataset.id));
    newMovies.filter(m => monthKey(m.release_date) === mk && !existing.has(String(m.id)))
      .forEach(m => { grid.appendChild(makeCard(m, isAdult)); });
  });
}

function renderFlat(newMovies, isAdult) {
  const container = document.getElementById('movieContainer');
  let grid = container.querySelector('#ratingFlatGrid');
  if (!grid) {
    container.innerHTML = '';
    grid = document.createElement('div');
    grid.className = 'movie-grid';
    grid.id = 'ratingFlatGrid';
    container.appendChild(grid);
  }
  const existing = new Set([...grid.querySelectorAll('.m-card')].map(c => c.dataset.id));
  newMovies.filter(m => !existing.has(String(m.id)))
    .forEach(m => { grid.appendChild(makeCard(m, isAdult)); });
}

function getActiveCat() {
  if (_catDef && _catDef.id === _activeCat) return _catDef;
  return (typeof MENU_SPECIAL_ITEMS !== 'undefined' && MENU_SPECIAL_ITEMS.find(c => c.id === _activeCat))
    || (typeof MENU_MOVIES_ITEMS !== 'undefined' && MENU_MOVIES_ITEMS.find(c => c.id === _activeCat))
    || (typeof MENU_GENRES_ITEMS !== 'undefined' && MENU_GENRES_ITEMS.find(c => c.id === _activeCat))
    || CATS.find(c => c.id === _activeCat)
    || (typeof ALL_CATS !== 'undefined' && ALL_CATS.find(c => c.id === _activeCat))
    || _catDef
    || CATS[0];
}

async function loadMovies() {
  if (_loading || _done) return;
  _loading = true;
  const token = ++_catRequestToken;
  const requestedPage = _page;
  const generation = _catLoadGeneration;
  const spin = document.getElementById('loadSpin');
  if (spin) spin.style.display = 'block';

  try {
    const cat = getActiveCat();
    const isRating = _catSort === 'rating';

    // Build filter params from active _catFilter
    const filterParams = {};
    if (_catFilter.year !== null) {
      if (typeof _catFilter.year === 'number') {
        filterParams['primary_release_year'] = _catFilter.year;
      } else if (_catFilter.year === '2010s') {
        filterParams['primary_release_date.gte'] = '2010-01-01';
        filterParams['primary_release_date.lte'] = '2019-12-31';
      } else if (_catFilter.year === '2000s') {
        filterParams['primary_release_date.gte'] = '2000-01-01';
        filterParams['primary_release_date.lte'] = '2009-12-31';
      } else if (_catFilter.year === '90s') {
        filterParams['primary_release_date.gte'] = '1990-01-01';
        filterParams['primary_release_date.lte'] = '1999-12-31';
      }
    }
    if (_catFilter.rating !== null) {
      filterParams['vote_average.gte'] = _catFilter.rating;
      // Use lower vote_count threshold when a specific language is filtered (niche languages have fewer votes)
      filterParams['vote_count.gte'] = _catFilter.lang !== null ? 5 : 20;
    }
    if (_catFilter.lang !== null && cat.type !== 'lang') {
      filterParams['with_original_language'] = _catFilter.lang;
    }
    const hasFilter = Object.keys(filterParams).length > 0;

    const base = { include_adult: false, 'with_runtime.gte': 60, ...filterParams };
    let data;

    if (cat.id === 'unrated' || cat.type === 'unrated' || cat.id === 'adult' || cat.type === 'adult') {
      const today = todayISO();
      // True 18+ adult / erotic cinema across all world languages
      data = await tmdb('/discover/movie', {
        include_adult: true,
        with_keywords: '190370|155477|158718|222243|155700|207317|18035|572|13084|209714|12028|9799',
        sort_by: isRating ? 'vote_average.desc' : 'popularity.desc',
        'primary_release_date.lte': today,
        ...(isRating ? { 'vote_count.gte': 5, 'vote_average.gte': 5.0 } : {}),
        page: requestedPage
      });
      if (!data || !data.results || data.results.length < 5) {
        data = await tmdb('/discover/movie', {
          include_adult: true,
          with_genres: '10749,18',
          sort_by: isRating ? 'vote_average.desc' : 'popularity.desc',
          'primary_release_date.lte': today,
          page: requestedPage
        });
      }
      if (!data || !data.results || !data.results.length) {
        data = await tmdb('/discover/movie', {
          include_adult: true,
          sort_by: 'primary_release_date.desc',
          'primary_release_date.lte': today,
          page: requestedPage
        });
      }
    } else if (cat.id === '1080p' || cat.type === '1080p') {
      // 1080p: All world cinema languages mixed, crisp full HD movies
      data = await tmdb('/discover/movie', {
        ...base,
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        'vote_count.gte': isRating ? 40 : 15,
        'vote_average.gte': isRating ? 6.0 : 4.5,
        ...(isRating ? {} : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
    } else if (cat.id === '4k' || cat.type === '4k') {
      // 4K UHD: High-bitrate 4K blockbusters across all languages
      data = await tmdb('/discover/movie', {
        ...base,
        sort_by: isRating ? 'vote_average.desc' : 'popularity.desc',
        'vote_count.gte': isRating ? 60 : 25,
        'vote_average.gte': isRating ? 6.5 : 5.0,
        ...(isRating ? {} : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
    } else if (cat.id === 'bangla_dub' || cat.type === 'dub_bn') {
      // Bangla Dubbed: Global & Indian blockbusters with Bangla tracks
      data = await tmdb('/discover/movie', {
        ...base,
        with_original_language: 'en|hi|ta|te|ko|ja|zh|ml|kn|es|tr',
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        'vote_count.gte': isRating ? 30 : 10,
        'vote_average.gte': isRating ? 6.0 : 0,
        ...(isRating ? {} : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
    } else if (cat.id === 'hindi_dub' || cat.type === 'dub_hi') {
      // Hindi Dubbed: Hollywood, South Indian & Foreign movies with Hindi tracks
      data = await tmdb('/discover/movie', {
        ...base,
        with_original_language: 'en|ta|te|ml|kn|ko|zh|ja|ru|tr|es',
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        'vote_count.gte': isRating ? 30 : 10,
        'vote_average.gte': isRating ? 6.0 : 0,
        ...(isRating ? {} : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
    } else if (cat.id === 'multi_audio' || cat.type === 'multi_audio') {
      // Dual & Multi Audio Movies
      data = await tmdb('/discover/movie', {
        ...base,
        sort_by: isRating ? 'vote_average.desc' : 'popularity.desc',
        'vote_count.gte': isRating ? 40 : 15,
        'vote_average.gte': isRating ? 6.2 : 0,
        ...(isRating ? {} : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
    } else if (cat.id === 'top250' || cat.type === 'top250') {
      // IMDb Top 250 Movies
      data = await tmdb('/discover/movie', {
        ...base,
        sort_by: 'vote_average.desc',
        'vote_average.gte': 7.8,
        'vote_count.gte': 800,
        page: requestedPage
      });
    } else if (cat.id === 'oscar' || cat.type === 'oscar') {
      // Oscar Winners — highly acclaimed, award-winning films
      data = await tmdb('/discover/movie', {
        ...base,
        sort_by: 'vote_average.desc',
        'vote_average.gte': 7.5,
        'vote_count.gte': 2000,
        page: requestedPage
      });
      if (!data || !data.results || !data.results.length) {
        data = await tmdb('/discover/movie', {
          ...base,
          sort_by: 'vote_average.desc',
          'vote_average.gte': 7.0,
          'vote_count.gte': 500,
          page: requestedPage
        });
      }
    } else if (cat.id === 'classic' || cat.type === 'classic') {
      // Classic Movies — released before 1990
      data = await tmdb('/discover/movie', {
        ...base,
        'primary_release_date.lte': '1989-12-31',
        sort_by: isRating ? 'vote_average.desc' : 'popularity.desc',
        'vote_count.gte': isRating ? 100 : 50,
        page: requestedPage
      });
    } else if (cat.id === 'marvel_dc' || cat.type === 'marvel_dc') {
      // All Marvel & DC Movies
      data = await tmdb('/discover/movie', {
        ...base,
        with_companies: '420|7505|9993|128064|429',
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        'vote_count.gte': 10,
        page: requestedPage
      });
      if (!data || !data.results || !data.results.length) {
        data = await tmdb('/discover/movie', {
          ...base,
          with_keywords: '180547|849|9715|209714|248674|13084|9717',
          sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
          'vote_count.gte': 10,
          page: requestedPage
        });
      }
    } else if (cat.id === 'web_movies' || cat.type === 'web_movies') {
      // Web Movies & Streaming Originals
      data = await tmdb('/discover/movie', {
        ...base,
        with_watch_providers: '8|119|384|350|15|122',
        watch_region: 'US|IN',
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        'vote_count.gte': isRating ? 25 : 10,
        ...(isRating ? {} : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
    } else if (cat.id === 'netflix') {
      data = await tmdb('/discover/movie', {
        ...base,
        with_watch_providers: '8',
        watch_region: 'IN|US|GB',
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        'vote_count.gte': isRating ? 30 : 5,
        ...(isRating ? {} : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
      if (!data || !data.results || !data.results.length) {
        data = await tmdb('/discover/movie', {
          ...base,
          with_networks: '213',
          sort_by: 'popularity.desc',
          page: requestedPage
        });
      }
    } else if (cat.id === 'primevideo') {
      data = await tmdb('/discover/movie', {
        ...base,
        with_watch_providers: '119|9',
        watch_region: 'IN|US|GB',
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        'vote_count.gte': isRating ? 25 : 5,
        ...(isRating ? {} : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
      if (!data || !data.results || !data.results.length) {
        data = await tmdb('/discover/movie', {
          ...base,
          with_companies: '20580|1024|1080',
          sort_by: 'popularity.desc',
          page: requestedPage
        });
      }
    } else if (cat.id === 'hotstar') {
      data = await tmdb('/discover/movie', {
        ...base,
        with_watch_providers: '122|390',
        watch_region: 'IN',
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        'vote_count.gte': isRating ? 15 : 2,
        ...(isRating ? {} : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
      if (!data || !data.results || !data.results.length) {
        data = await tmdb('/discover/movie', {
          ...base,
          with_companies: '2|3|420',
          sort_by: 'popularity.desc',
          page: requestedPage
        });
      }
    } else if (cat.id === 'zee5') {
      data = await tmdb('/discover/movie', {
        ...base,
        with_companies: '11073|1569|6814|13240',
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        page: requestedPage
      });
      if (!data || !data.results || !data.results.length) {
        data = await tmdb('/discover/movie', {
          ...base,
          with_watch_providers: '232',
          watch_region: 'IN',
          sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
          'vote_count.gte': isRating ? 10 : 1,
          ...(isRating ? {} : { 'primary_release_date.lte': todayISO() }),
          page: requestedPage
        });
      }
    } else if (cat.id === 'hoichoi') {
      data = await tmdb('/discover/movie', {
        ...base,
        with_original_language: 'bn',
        with_companies: '94883|3153',
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        page: requestedPage
      });
      if (!data || !data.results || !data.results.length) {
        data = await tmdb('/discover/movie', {
          ...base,
          with_original_language: 'bn',
          'primary_release_date.gte': '2017-01-01',
          sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
          page: requestedPage
        });
      }
    } else if (cat.id === 'chorki') {
      data = await tmdb('/discover/movie', {
        ...base,
        with_original_language: 'bn',
        'primary_release_date.gte': '2020-01-01',
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        'vote_count.gte': 0,
        ...(isRating ? {} : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
    } else if (['bongobd', 'addatimes', 'klikk', 'bioscope', 'binge'].includes(cat.id)) {
      data = await tmdb('/discover/movie', {
        ...base,
        with_original_language: 'bn',
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        'vote_count.gte': 0,
        ...(isRating ? {} : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
    } else if (cat.id === 'ullu' || cat.id === 'primeshots' || cat.type === 'adult_network') {
      data = await tmdb('/discover/movie', {
        ...base,
        with_original_language: 'hi',
        with_genres: '18|10749|53',
        include_adult: true,
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        'vote_count.gte': 0,
        ...(isRating ? {} : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
    } else if (cat.id === 'altbalaji' || cat.id === 'atrangii') {
      data = await tmdb('/discover/movie', {
        ...base,
        with_original_language: 'hi',
        with_genres: '18|10749|53|35',
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        'vote_count.gte': 0,
        ...(isRating ? {} : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
    } else if (cat.type === 'network') {
      data = await tmdb('/discover/movie', {
        ...base,
        with_original_language: cat.lang || 'bn',
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        ...(isRating ? { 'vote_count.gte': 1 } : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
    } else if (cat.type === 'provider') {
      data = await tmdb('/discover/movie', {
        ...base,
        with_watch_providers: cat.watch_provider_id,
        watch_region: 'IN',
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        ...(isRating ? { 'vote_count.gte': 10 } : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
      if (!data || !data.results || !data.results.length) {
        data = await tmdb('/discover/movie', {
          ...base,
          sort_by: isRating ? 'vote_average.desc' : 'popularity.desc',
          ...(isRating ? { 'vote_count.gte': 50, 'vote_average.gte': 6 } : { 'primary_release_date.lte': todayISO() }),
          page: requestedPage
        });
      }
    } else if (cat.type === 'biography') {
      const hasYearFilter = _catFilter.year !== null;
      data = await tmdb('/discover/movie', {
        ...base,
        with_genres: 36,
        sort_by: isRating ? 'vote_average.desc' : (hasYearFilter ? 'popularity.desc' : 'primary_release_date.desc'),
        ...(isRating ? { 'vote_count.gte': 15 } : (!hasYearFilter ? { 'primary_release_date.lte': todayISO() } : {})),
        page: requestedPage
      });
    } else if (cat.type === 'sports') {
      const hasYearFilter = _catFilter.year !== null;
      data = await tmdb('/discover/movie', {
        ...base,
        with_keywords: '6075|2702|570|9717',
        sort_by: isRating ? 'vote_average.desc' : (hasYearFilter ? 'popularity.desc' : 'primary_release_date.desc'),
        ...(isRating ? { 'vote_count.gte': 10 } : (!hasYearFilter ? { 'primary_release_date.lte': todayISO() } : {})),
        page: requestedPage
      });
    } else if (cat.type === 'lang') {
      const minVotes = (cat.lang === 'pa' || cat.lang === 'tl' || cat.lang === 'mr' || cat.lang === 'kn' || cat.lang === 'bn') ? 0 : 20;
      data = await tmdb('/discover/movie', {
        ...base,
        with_original_language: cat.lang,
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        ...(isRating ? { 'vote_count.gte': minVotes, 'vote_average.gte': 0 } : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
    } else if (cat.type === 'top') {
      data = await tmdb('/discover/movie', {
        ...base,
        sort_by: 'vote_average.desc',
        'vote_average.gte': 7,
        'vote_count.gte': 100,
        page: requestedPage
      });
    } else if (cat.type === 'quality') {
      data = await tmdb('/discover/movie', {
        ...base,
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        'vote_average.gte': cat.vote_gte || 6.5,
        ...(isRating ? { 'vote_count.gte': 10 } : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
    } else if (cat.type === 'genre_id') {
      const hasYearFilter = _catFilter.year !== null;
      data = await tmdb('/discover/movie', {
        ...base,
        with_genres: cat.genre_id,
        sort_by: isRating ? 'vote_average.desc' : (hasYearFilter ? 'popularity.desc' : 'primary_release_date.desc'),
        ...(isRating ? { 'vote_count.gte': 10 } : (!hasYearFilter ? { 'primary_release_date.lte': todayISO() } : {})),
        page: requestedPage
      });
    } else if (cat.type === 'anime') {
      data = await tmdb('/discover/movie', {
        ...base, with_genres: 16,
        // Respect user language filter; fall back to Japanese for anime
        ...(_catFilter.lang === null ? { with_original_language: 'ja' } : {}),
        sort_by: isRating ? 'vote_average.desc' : 'primary_release_date.desc',
        ...(isRating ? { 'vote_count.gte': 10 } : {}),
        page: requestedPage
      });
    } else if (cat.type === 'genre') {
      const kw = cat.keyword_ids || '180547|849';
      const hasYearFilter = _catFilter.year !== null;
      data = await tmdb('/discover/movie', {
        ...base,
        with_keywords: kw,
        sort_by: isRating ? 'vote_average.desc' : (hasYearFilter ? 'popularity.desc' : 'primary_release_date.desc'),
        ...(isRating ? { 'vote_count.gte': 10 } : (!hasYearFilter ? { 'primary_release_date.lte': todayISO() } : {})),
        page: requestedPage
      });
    } else if (cat.type === 'year') {
      data = await tmdb('/discover/movie', {
        ...base,
        primary_release_year: cat.year,
        sort_by: isRating ? 'vote_average.desc' : 'popularity.desc',
        ...(isRating ? { 'vote_count.gte': 20 } : { 'primary_release_date.lte': todayISO() }),
        page: requestedPage
      });
    } else if (cat.type === 'decade') {
      data = await tmdb('/discover/movie', {
        ...base,
        'primary_release_date.gte': cat.startDate,
        'primary_release_date.lte': cat.endDate,
        sort_by: isRating ? 'vote_average.desc' : 'popularity.desc',
        ...(isRating ? { 'vote_count.gte': 20 } : {}),
        page: requestedPage
      });
    } else {
      data = await tmdb('/discover/movie', {
        ...base, sort_by: 'popularity.desc', page: requestedPage
      });
    }

    if (token !== _catRequestToken || generation !== _catLoadGeneration) return;

    let results = (data?.results || []).filter(m => m && m.id && m.poster_path);

    // Strict post-filtering by category logic to eliminate any incorrect language leaks
    if (cat.type === 'lang') {
      const wanted = String(cat.lang || '').trim().toLowerCase();
      results = results.filter(m => String(m.original_language || '').trim().toLowerCase() === wanted);
    } else if (['bn', 'hoichoi', 'chorki', 'bongobd', 'addatimes', 'klikk', 'bioscope', 'binge'].includes(cat.id)) {
      results = results.filter(m => String(m.original_language || '').trim().toLowerCase() === 'bn');
    } else if (['ullu', 'primeshots', 'altbalaji', 'atrangii'].includes(cat.id)) {
      results = results.filter(m => String(m.original_language || '').trim().toLowerCase() === 'hi');
    } else if (_catFilter.lang !== null) {
      // When user applies a language filter on a non-lang category, post-filter to enforce accuracy
      const wantedLang = String(_catFilter.lang).trim().toLowerCase();
      results = results.filter(m => String(m.original_language || '').trim().toLowerCase() === wantedLang);
    }

    results = results.filter(m => !m.runtime || m.runtime >= 60);

    const totalPages = Math.min(data?.total_pages || 1, 500);
    const fresh = results.filter(m => !_catSeenIds.has(String(m.id)));
    fresh.forEach(m => _catSeenIds.add(String(m.id)));

    if (requestedPage >= totalPages || requestedPage >= 500 || totalPages <= 0) {
      _done = true;
    } else {
      _page = requestedPage + 1;
    }

    if (!fresh.length && !_done) {
      _catEmptyPageStreak = (_catEmptyPageStreak || 0) + 1;
      if (_catEmptyPageStreak >= 6) {
        _done = true;
      } else {
        _loading = false;
        if (spin) spin.style.display = 'none';
        await new Promise(r => setTimeout(r, 50));
        return loadMovies();
      }
    } else {
      _catEmptyPageStreak = 0;
    }

    if (!fresh.length && requestedPage === 1 && _done) {
      document.getElementById('movieContainer').innerHTML = '<div class="empty-state"><div class="empty-state-title">No movies found</div><div class="empty-state-sub">Try a different filter or category</div></div>';
    } else if (isRating) {
      const isAdultCat = ['unrated', 'adult'].includes(cat?.id) || ['unrated', 'adult'].includes(cat?.type);
      renderFlat(fresh, isAdultCat);
    } else {
      fresh.forEach(m => {
        const mk = monthKey(m.release_date);
        if (!_monthData[mk]) {
          _monthData[mk] = { label: fmtMonth(m.release_date), movies: [] };
          _monthOrder = Object.keys(_monthData).sort((a, b) => b.localeCompare(a));
        }
        _monthData[mk].movies.push(m);
      });
      renderMonths(fresh);
    }
  } catch (e) {
    if (token === _catRequestToken && generation === _catLoadGeneration) {
      _page = requestedPage;
      _done = false;
      const fb = document.getElementById('loadMoreFallback');
      if (fb) fb.classList.add('visible');
    }
  } finally {
    if (token === _catRequestToken) {
      _loading = false;
      if (spin) spin.style.display = 'none';
      const doneText = document.getElementById('loadDoneText');
      if (doneText) doneText.classList.toggle('visible', _done);
    }
  }
}

function openCatPage(cat, sortMode, fromMenu = false) {
  _savedScrollY = window.scrollY || window.pageYOffset || 0;
  _homeReturnScrollY = _savedScrollY;
  _homeReturnSort = _activeSort;
  _catFromMenu = !!fromMenu; // remember if opened from Menu
  _activeCat = cat.id;
  _catDef = cat;
  _catSort = sortMode || 'recent';
  _catInfinity = true;
  _catRequestToken++;
  _page = 1; _loading = false; _done = false;
  _monthData = {}; _monthOrder = [];
  _catSeenIds = new Set();
  _adultStrategyState = [];
  _catLoadGeneration++;
  _catEmptyPageStreak = 0;
  _currentView = 'catInfinity';

  history.pushState({
    view: 'catInfinity', catId: cat.id, catSort: _catSort, cat: cat,
    homeSort: _homeReturnSort, homeScrollY: _homeReturnScrollY, fromMenu: fromMenu
  }, '', location.pathname);

  const mc = document.getElementById('movieContainer');
  document.getElementById('heroSection').style.display = 'none';
  document.getElementById('sortBar').style.display = 'none';
  document.getElementById('paginationBar').classList.remove('visible');
  const catInfBtn = document.getElementById('pgInfBtn');
  if (catInfBtn) catInfBtn.style.display = 'none';
  document.getElementById('langRowsSection').style.display = 'none';
  mc.innerHTML = '';
  window.scrollTo({ top: 0, behavior: 'instant' });

  let bb = document.getElementById('nrBackBar');
  if (!bb) {
    bb = document.createElement('div');
    bb.id = 'nrBackBar';
    document.getElementById('pgHome').insertBefore(bb, document.getElementById('movieContainer'));
  }
  const isSpecialCollection = MENU_SPECIAL_ITEMS.some(s => s.id === cat.id);
  const hasActiveFilter = _catFilter.year !== null || _catFilter.rating !== null || _catFilter.lang !== null;
  const sortLabel = hasActiveFilter ? 'Filtered' : (_catSort === 'rating' ? 'Top Rated' : 'Recent First');
  bb.style.display = 'flex';
  bb.innerHTML = `
    <button id="nrBackBtn" aria-label="Back">
      <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
    </button>
    <div id="nrBackTitle">${cat.icon ? cat.icon + ' ' : ''}${cat.label}${isSpecialCollection ? '' : ' — ' + sortLabel}</div>
  `;
  document.getElementById('nrBackBtn').onclick = () => history.back();
  // Render active filter chips below back bar
  renderActiveFilterBar();
  loadMovies();
}

function leaveFeedToHome() {
  const sort = _homeReturnSort || _nrReturnSort || _activeSort || 'trending';
  const y = Number.isFinite(_homeReturnScrollY) ? _homeReturnScrollY : (Number.isFinite(_nrReturnScrollY) ? _nrReturnScrollY : 0);
  goHome(sort, true, y);
}

function goHome(homeSort, replaceHistory = false, restoreScrollY = null) {
  // If the user is already on Home (e.g. Menu → Home), do not destroy and
  // reload the existing Home DOM. Rebuilding it here was a major source of
  // duplicate requests and intermittent freezes on low-memory phones.
  if (_currentView === 'home' && homeSort == null) {
    forceUnlockBodyScroll();
    document.querySelectorAll('#sortPopup.open, #newReleasePop.open, #pgMenu.open, #pgSearch.open')
      .forEach(el => el.classList.remove('open'));
    const target = Number.isFinite(restoreScrollY) ? restoreScrollY : 0;
    window.scrollTo({ top: target, behavior: _perfLite ? 'auto' : 'smooth' });
    return;
  }

  // Safety: navigation back to Home must never inherit a stale modal/menu
  // scroll-lock. A missed close event used to leave <body> fixed + touch-action:none,
  // which made the whole Home screen look frozen on some phones.
  // FIX: Force-reset ALL scroll lock state unconditionally before anything else.
  // This prevents the race where closeMenu() → unlockBodyScroll() happens
  // asynchronously (via rAF) and goHome() runs before it completes.
  try {
    document.querySelectorAll('#sortPopup.open, #newReleasePop.open, #pgMenu.open, #pgSearch.open').forEach(el => el.classList.remove('open'));
    _bodyScrollLockCount = 0; // Reset counter first so unlockBodyScroll skips its own path
    document.body.classList.remove('sort-popup-lock', 'body-scroll-locked');
    document.body.style.cssText = document.body.style.cssText
      .replace(/\bposition\s*:[^;]+;?/gi, '')
      .replace(/\btop\s*:[^;]+;?/gi, '')
      .replace(/\bleft\s*:[^;]+;?/gi, '')
      .replace(/\bright\s*:[^;]+;?/gi, '')
      .replace(/\bwidth\s*:[^;]+;?/gi, '')
      .replace(/\boverflow\s*:[^;]+;?/gi, '')
      .replace(/\btouch-action\s*:[^;]+;?/gi, '');
    // Hard-set the critical ones to guarantee they are cleared
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    document.body.style.width = '';
    document.body.style.overflow = '';
    document.body.style.touchAction = '';
  } catch (_) {}
  // Confirm scroll is truly unlocked on next frame (handles async rAF from prior unlockBodyScroll calls)
  requestAnimationFrame(() => {
    if (document.body.classList.contains('body-scroll-locked') || document.body.style.overflow === 'hidden' || document.body.style.position === 'fixed') {
      forceUnlockBodyScroll();
    }
  });
  closeSortPopup(false);

  // Fast Home return (especially Download/Watch -> Home):
  // keep the already-rendered Home DOM instead of clearing the cards and
  // starting another TMDB request. This removes the blank Home state on
  // slow/low-RAM phones. Explicit feed returns still rebuild Home normally.
  const mcBefore = document.getElementById('movieContainer');
  const canKeepHome = homeSort == null
    && mcBefore
    && !!mcBefore.querySelector('.m-card')
    && _currentView !== 'home';

  const targetSort = (homeSort === 'top' || homeSort === 'new' || homeSort === 'trending')
    ? homeSort
    : (_activeSort || 'trending');
  _currentView = 'home';
  const homeState = { view: 'home', activeSort: targetSort, scrollY: restoreScrollY === null ? 0 : restoreScrollY };
  if (replaceHistory) history.replaceState(homeState, '', location.pathname);
  else history.pushState(homeState, '', location.pathname);

  showPage('pgHome');
  document.getElementById('heroSection').style.display = '';
  document.getElementById('sortBar').style.display = '';
  document.getElementById('langRowsSection').style.display = '';
  const nrBb = document.getElementById('nrBackBar');
  if (nrBb) nrBb.style.display = 'none';
  const afBar = document.getElementById('activeFilterBar');
  if (afBar) { afBar.classList.remove('visible'); afBar.innerHTML = ''; }
  _catFilter = { year: null, rating: null, lang: null };
  _pendingFilter = { year: null, rating: null, lang: null };

  // Hero fix: back করলে hero image reload হয় না — এখানে explicitly re-render করতে হবে
  if (_heroMovies && _heroMovies.length) {
    // Data আছে — শুধু re-render করো, API call নেই
    renderHero(_heroIdx);
    startHeroRotation(); // always restart — clearInterval ভেতরে আছেই
  } else {
    // Data নেই — fresh load করো
    loadHero();
  }
  _activeCat = null;
  _catDef = null;
  _catInfinity = false;
  _activeSort = targetSort;
  document.querySelectorAll('.sort-btn').forEach(b => b.classList.toggle('active', b.dataset.sort === targetSort));
  _catRequestToken++; _homeLoadToken++; _langRowsToken++;

  _nrInfinity = false; _nrLang = null; _nrRequestToken++;

  if (!canKeepHome) {
    document.getElementById('movieContainer').innerHTML = '';
    _pgPage = 1; _pgTotalPages = 1; _infinityMode = false;
    resetAndLoad();
  } else {
    // Keep the existing cards, observers and click handlers alive.
    _infinityMode = false;
    _pgInfLoading = false;
    _pgInfDone = false;
    updatePagination();
    const spin = document.getElementById('loadSpin');
    if (spin) spin.style.display = 'none';
  }

  const section = document.getElementById('langRowsSection');
  if (section && section.innerHTML.trim() === '') buildLangRows();
  else if (section && section.style.display === 'none') { section.style.display = ''; buildLangRows(); }

  if (restoreScrollY !== null) {
    const targetY = Math.max(0, Number(restoreScrollY) || 0);
    function tryRestore(attemptsLeft) {
      requestAnimationFrame(() => {
        const maxScroll = Math.max(0, document.body.scrollHeight - window.innerHeight);
        const clampedY = Math.min(targetY, maxScroll);
        window.scrollTo({ top: clampedY, behavior: 'instant' });
        if (attemptsLeft > 0 && Math.abs(window.scrollY - clampedY) > 10) {
          setTimeout(() => tryRestore(attemptsLeft - 1), 150);
        }
      });
    }
    tryRestore(5);
  } else {
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  }
}

// --- Sort Popup & Filter State ---
let _popupCat = null;
let _popupSort = 'recent';
let _popupFromMenu = false;

// Active filter state for current category page
let _catFilter = { year: null, rating: null, lang: null };

// Language options for filter panel (code → label)
const FILTER_LANGS = [
  { code: 'hi', label: 'Hindi' },
  { code: 'en', label: 'English' },
  { code: 'bn', label: 'Bengali' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'ko', label: 'Korean' },
  { code: 'ja', label: 'Japanese' },
  { code: 'zh', label: 'Chinese' },
  { code: 'tr', label: 'Turkish' },
  { code: 'es', label: 'Spanish' },
];

// Pending filter from popup (applied on confirm)
let _pendingFilter = { year: null, rating: null, lang: null };

function buildFilterPanel(cat) {
  const panel = document.getElementById('filterPanel');
  if (!panel) return;

  const currentYear = new Date().getFullYear();
  const years = [];
  for (let y = currentYear; y >= 2015; y--) years.push(y);
  years.push('2010s', '2000s', '90s');

  // Year chips
  const yearChips = document.getElementById('fpYearChips');
  if (yearChips) {
    yearChips.innerHTML = '';
    // "All" chip
    const allChip = document.createElement('div');
    allChip.className = 'fp-chip' + (_pendingFilter.year === null ? ' active' : '');
    allChip.textContent = 'All';
    allChip.onclick = () => { _pendingFilter.year = null; refreshChipState(yearChips, allChip); };
    yearChips.appendChild(allChip);
    years.forEach(y => {
      const chip = document.createElement('div');
      chip.className = 'fp-chip' + (_pendingFilter.year === y ? ' active' : '');
      chip.textContent = String(y);
      chip.onclick = () => { _pendingFilter.year = y; refreshChipState(yearChips, chip); };
      yearChips.appendChild(chip);
    });
  }

  // Rating chips — hidden for adult/unrated categories
  const ratingSection = document.getElementById('fpRatingSection');
  const isAdult = cat && (cat.type === 'adult' || cat.type === 'unrated' || cat.id === 'adult' || cat.id === 'unrated');
  if (ratingSection) ratingSection.style.display = isAdult ? 'none' : 'block';
  const ratingChips = document.getElementById('fpRatingChips');
  if (ratingChips && !isAdult) {
    ratingChips.innerHTML = '';
    const ratings = [{ val: null, label: 'Any' }, { val: 5, label: '5+' }, { val: 6, label: '6+' }, { val: 7, label: '7+' }, { val: 8, label: '8+' }];
    ratings.forEach(r => {
      const chip = document.createElement('div');
      chip.className = 'fp-chip' + (_pendingFilter.rating === r.val ? ' active' : '');
      chip.textContent = r.label;
      chip.onclick = () => { _pendingFilter.rating = r.val; refreshChipState(ratingChips, chip); };
      ratingChips.appendChild(chip);
    });
  }

  // Language chips — show only for genre/special categories, not for language-specific ones
  const langSection = document.getElementById('fpLangSection');
  const isLangCat = cat && cat.type === 'lang';
  if (langSection) langSection.style.display = isLangCat ? 'none' : 'block';
  const langChips = document.getElementById('fpLangChips');
  if (langChips && !isLangCat) {
    langChips.innerHTML = '';
    const allLang = document.createElement('div');
    allLang.className = 'fp-chip' + (_pendingFilter.lang === null ? ' active' : '');
    allLang.textContent = 'All Languages';
    allLang.onclick = () => { _pendingFilter.lang = null; refreshChipState(langChips, allLang); };
    langChips.appendChild(allLang);
    FILTER_LANGS.forEach(l => {
      const chip = document.createElement('div');
      chip.className = 'fp-chip' + (_pendingFilter.lang === l.code ? ' active' : '');
      chip.textContent = l.label;
      chip.onclick = () => { _pendingFilter.lang = l.code; refreshChipState(langChips, chip); };
      langChips.appendChild(chip);
    });
  }
}

function refreshChipState(container, activeChip) {
  container.querySelectorAll('.fp-chip').forEach(c => c.classList.remove('active'));
  activeChip.classList.add('active');
}

function renderActiveFilterBar() {
  let bar = document.getElementById('activeFilterBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'activeFilterBar';
    const bb = document.getElementById('nrBackBar');
    if (bb && bb.parentNode) bb.parentNode.insertBefore(bar, bb.nextSibling);
  }

  const { year, rating, lang } = _catFilter;
  const hasFilter = year !== null || rating !== null || lang !== null;
  bar.innerHTML = '';
  if (!hasFilter) { bar.classList.remove('visible'); return; }
  bar.classList.add('visible');

  const makeChip = (label, clearKey) => {
    const chip = document.createElement('div');
    chip.className = 'af-chip';
    chip.innerHTML = `${label}<span class="af-chip-x">×</span>`;
    chip.onclick = () => {
      _catFilter[clearKey] = null;
      _pendingFilter[clearKey] = null;
      renderActiveFilterBar();
      // Reload with updated filter
      _page = 1; _loading = false; _done = false;
      _monthData = {}; _monthOrder = [];
      _catSeenIds = new Set();
      _catLoadGeneration++;
      _catRequestToken++;
      const mc = document.getElementById('movieContainer');
      if (mc) mc.innerHTML = '';
      loadMovies();
    };
    return chip;
  };

  if (year !== null) bar.appendChild(makeChip(typeof year === 'number' ? String(year) : year, 'year'));
  if (rating !== null) bar.appendChild(makeChip(`IMDb ${rating}+`, 'rating'));
  if (lang !== null) {
    const lObj = FILTER_LANGS.find(l => l.code === lang);
    bar.appendChild(makeChip(lObj ? lObj.label : lang, 'lang'));
  }
}

function lockBodyScroll() {
  // Never fix the body or change scrollY. This is much safer on mobile and
  // avoids the navigation freeze caused by position:fixed + delayed restore.
  _bodyScrollLockCount++;
  document.body.classList.add('body-scroll-locked');
  document.body.style.overflow = 'hidden';
}

function unlockBodyScroll() {
  _bodyScrollLockCount = Math.max(0, _bodyScrollLockCount - 1);
  if (_bodyScrollLockCount === 0) forceUnlockBodyScroll();
}

function lockSortPopupBody() { lockBodyScroll(); }
function unlockSortPopupBody() { unlockBodyScroll(); }

function closeSortPopup() {
  const pop = document.getElementById('sortPopup');
  if (!pop) return;
  pop.classList.remove('open');
  document.body.classList.remove('sort-popup-lock');
  unlockBodyScroll();
}

function openSortPopup(cat, defaultSort, fromMenu = false) {
  _popupCat = cat;
  _popupSort = defaultSort || 'recent';
  _popupFromMenu = fromMenu;
  // Sync pending filter from current active filter
  _pendingFilter = { ..._catFilter };
  document.querySelectorAll('.sort-opt').forEach(o => o.classList.remove('selected'));
  const selOpt = document.querySelector(`.sort-opt[data-val="${_popupSort}"]`)
    || document.querySelector('.sort-opt[data-val="recent"]');
  if (selOpt) selOpt.classList.add('selected');
  document.getElementById('sortPopupTitle').textContent = `Sort — ${cat.label}`;
  // Show/hide filter panel based on current sort
  const panel = document.getElementById('filterPanel');
  if (panel) panel.classList.toggle('visible', _popupSort === 'filter');
  if (_popupSort === 'filter') buildFilterPanel(cat);
  document.getElementById('sortPopup').classList.add('open');
  document.body.classList.add('sort-popup-lock');
  lockBodyScroll();
}

// --- New Release Feed Logic ---
let _nrLang = null;
let _nrLoading = false;
let _nrDone = false;
let _nrInfinity = false;
let _nrMonthCursor = null;
let _nrMonthPage = 1;
let _nrMonthTotalPages = 1;
let _nrSeenIds = new Set();
let _nrRequestToken = 0;

function nrMonthStart(d) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)); }
function nrMonthEnd(d) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)); }
function nrDateStr(d) { return d.toISOString().slice(0, 10); }
function nrPrevMonth(d) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)); }

function buildNRLangList() {
  const list = document.getElementById('newReleaseLangList');
  if (!list || list.children.length) return;

  NR_LANGS.forEach(l => {
    const item = document.createElement('div');
    item.className = 'nr-lang-card';
    item.setAttribute('data-search', `${l.name} ${l.sub} ${l.lang}`.toLowerCase());
    item.innerHTML = `
      <div class="nr-lang-icon-wrap" style="color:${l.theme || 'var(--accent)'};border-color:${l.theme ? l.theme + '40' : 'var(--border)'}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20">
          <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"></rect>
          <line x1="7" y1="2" x2="7" y2="22"></line>
          <line x1="17" y1="2" x2="17" y2="22"></line>
          <line x1="2" y1="12" x2="22" y2="12"></line>
          <line x1="2" y1="7" x2="7" y2="7"></line>
          <line x1="2" y1="17" x2="7" y2="17"></line>
          <line x1="17" y1="17" x2="22" y2="17"></line>
          <line x1="17" y1="7" x2="22" y2="7"></line>
        </svg>
      </div>
      <div class="nr-lang-details">
        <div class="nr-lang-title">${l.name}</div>
        <div class="nr-lang-subtitle">${l.sub}</div>
      </div>
      <div class="nr-lang-chev">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
      </div>
    `;
    item.onclick = () => {
      closeNRPop();
      openNRScroll(l);
    };
    list.appendChild(item);
  });

  const nrSearchInput = document.getElementById('nrSearchInput');
  const nrSearchClear = document.getElementById('nrSearchClear');
  if (nrSearchInput && !nrSearchInput._hasBound) {
    nrSearchInput._hasBound = true;
    nrSearchInput.addEventListener('input', (e) => {
      const q = (e.target.value || '').trim().toLowerCase();
      if (nrSearchClear) nrSearchClear.style.display = q ? 'flex' : 'none';
      const cards = list.querySelectorAll('.nr-lang-card');
      cards.forEach(c => {
        const text = c.getAttribute('data-search') || '';
        c.style.display = !q || text.includes(q) ? 'flex' : 'none';
      });
    });
    if (nrSearchClear) {
      nrSearchClear.addEventListener('click', () => {
        nrSearchInput.value = '';
        nrSearchClear.style.display = 'none';
        const cards = list.querySelectorAll('.nr-lang-card');
        cards.forEach(c => { c.style.display = 'flex'; });
        nrSearchInput.focus();
      });
    }
  }
}

function openNewReleaseLangPopup() {
  _nrReturnSort = _activeSort || 'trending';
  _nrReturnScrollY = window.scrollY || window.pageYOffset || 0;
  document.getElementById('newReleasePop').classList.add('open');
  lockBodyScroll();
  buildNRLangList();
}

function closeNRPop() {
  const pop = document.getElementById('newReleasePop');
  if (pop && pop.classList.contains('open')) {
    pop.classList.remove('open');
    unlockBodyScroll(true);
  }
}

function openNRScroll(langObj) {
  _nrLang = langObj;
  _currentView = 'nrInfinity';
  _nrInfinity = true;
  _nrLoading = false; _nrDone = false;
  _nrMonthCursor = nrMonthStart(new Date());
  _nrMonthPage = 1; _nrMonthTotalPages = 1;
  _nrSeenIds = new Set();
  _nrRequestToken++;
  _catDef = { id: 'nr_' + langObj.lang, label: langObj.name, type: 'nr', lang: langObj.lang };

  history.pushState({
    view: 'nrInfinity', nrLang: langObj, cat: _catDef,
    returnSort: _nrReturnSort, returnScrollY: _nrReturnScrollY
  }, '', location.pathname);

  document.querySelectorAll('.sort-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.sort === _nrReturnSort)
  );
  document.getElementById('heroSection').style.display = 'none';
  document.getElementById('sortBar').style.display = 'none';
  document.getElementById('paginationBar').classList.remove('visible');
  const nrNormalInfBtn = document.getElementById('pgInfBtn');
  if (nrNormalInfBtn) nrNormalInfBtn.style.display = 'none';
  document.getElementById('langRowsSection').style.display = 'none';

  let bb = document.getElementById('nrBackBar');
  if (!bb) {
    bb = document.createElement('div');
    bb.id = 'nrBackBar';
    document.getElementById('pgHome').insertBefore(bb, document.getElementById('movieContainer'));
  }
  bb.style.display = 'flex';
  bb.innerHTML = `
    <button id="nrBackBtn" aria-label="Back">
      <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
    </button>
    <div id="nrBackTitle">${langObj.name} — Infinity Scroll</div>
  `;
  document.getElementById('nrBackBtn').onclick = () => history.back();

  const mc = document.getElementById('movieContainer');
  mc.innerHTML = '';
  window.scrollTo({ top: 0, behavior: 'instant' });
  loadNRMovies();
}

async function loadNRMovies() {
  if (_nrLoading || _nrDone || !_nrLang) return;
  _nrLoading = true;
  const token = ++_nrRequestToken;
  const spin = document.getElementById('loadSpin');
  if (spin) spin.style.display = 'block';
  const STOP_YEAR = 2000;
  const MAX_CALLS = 8;
  let callCount = 0;

  try {
    let batchAdded = 0;
    while (batchAdded < 20 && !_nrDone && callCount < MAX_CALLS) {
      if (token !== _nrRequestToken || !_nrLang) return;
      if (!_nrMonthCursor) { _nrMonthCursor = nrMonthStart(new Date()); }
      if (_nrMonthCursor.getUTCFullYear() < STOP_YEAR) { _nrDone = true; break; }
      const monthStart = nrMonthStart(_nrMonthCursor);
      const now = new Date();
      const isCurrentMonth = monthStart.getUTCFullYear() === now.getUTCFullYear() && monthStart.getUTCMonth() === now.getUTCMonth();
      const monthEnd = isCurrentMonth ? now : nrMonthEnd(_nrMonthCursor);
      callCount++;
      const d = await tmdb('/discover/movie', {
        with_original_language: _nrLang.lang,
        'with_runtime.gte': 60,
        sort_by: 'primary_release_date.desc',
        'primary_release_date.gte': nrDateStr(monthStart),
        'primary_release_date.lte': nrDateStr(monthEnd),
        include_adult: false,
        page: _nrMonthPage
      });
      if (token !== _nrRequestToken || !_nrLang) return;
      const results = (d.results || []).filter(m => m && m.id && m.original_language === _nrLang.lang && (!m.runtime || m.runtime >= 60));
      _nrMonthTotalPages = Math.min(d.total_pages || 1, 500);
      const fresh = results.filter(m => !_nrSeenIds.has(String(m.id)));
      fresh.forEach(m => _nrSeenIds.add(String(m.id)));
      if (fresh.length) {
        const mc = document.getElementById('movieContainer');
        let grid = mc.querySelector('.movie-grid');
        if (!grid) {
          grid = document.createElement('div');
          grid.className = 'movie-grid';
          mc.appendChild(grid);
        }
        const mKey = monthStart.toISOString().slice(0, 7);
        const headId = 'nrmh-' + mKey;
        if (!document.getElementById(headId)) {
          const head = document.createElement('div');
          head.id = headId;
          head.style.cssText = 'grid-column:1/-1;padding:16px 4px 6px';
          head.innerHTML = `<div style="display:flex;align-items:center;gap:10px"><span style="font-size:11px;font-weight:800;color:#fff;background:linear-gradient(135deg,#e50914,#b0060f);padding:4px 14px;border-radius:20px;white-space:nowrap;box-shadow:0 2px 8px rgba(229,9,20,.35)">${fmtMonth(monthStart.toISOString())}</span><div style="flex:1;height:1px;background:linear-gradient(to right,rgba(229,9,20,.4),transparent)"></div></div>`;
          grid.appendChild(head);
        }
        const take = fresh.slice(0, 20 - batchAdded);
        take.forEach(m => grid.appendChild(makeCard(m, false)));
        batchAdded += take.length;
      }
      if (_nrMonthPage < _nrMonthTotalPages) {
        _nrMonthPage++;
        if (batchAdded >= 20) break;
      } else {
        _nrMonthCursor = nrPrevMonth(_nrMonthCursor);
        _nrMonthPage = 1;
        if (batchAdded >= 20) break;
        if (_nrMonthCursor.getUTCFullYear() < STOP_YEAR) { _nrDone = true; break; }
      }
    }
    if (_nrDone) {
      const doneText = document.getElementById('loadDoneText');
      if (doneText) doneText.classList.add('visible');
    }
  } catch (e) {
    const fb = document.getElementById('loadMoreFallback');
    if (fb) fb.classList.add('visible');
  } finally {
    _nrLoading = false;
    if (spin) spin.style.display = 'none';
  }
}

// --- Cinedoze Menu System ---
let _menuBuilt = false;

function openMenu() {
  const menu = document.getElementById('pgMenu');
  if (menu) {
    menu.classList.add('open');
    lockBodyScroll();
    buildMenuGrid();
  }
}

function closeMenu() {
  const menu = document.getElementById('pgMenu');
  if (menu && menu.classList.contains('open')) {
    menu.classList.remove('open');
    const otherOverlayOpen = !!document.querySelector('#sortPopup.open, #newReleasePop.open, #pgSearch.open, #newReleasePop.open');
    if (!otherOverlayOpen) forceUnlockBodyScroll();
    else unlockBodyScroll();
  }
}

function renderMenuList(containerId, items, isSpecial = false) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = '';

  if (!isSpecial) {
    // Flat 2-col grid for Movies & Genres
    items.forEach(item => {
      const el = document.createElement('div');
      el.className = 'cinedoze-item';
      el.innerHTML = `<span class="cinedoze-bullet">-</span><span class="cinedoze-label">${item.label}</span>`;
      el.onclick = () => { closeMenu(); openSortPopup(item, 'recent', true); };
      container.appendChild(el);
    });
    return;
  }

  // Special: grouped rendering with divider headers
  container.classList.remove('cinedoze-grid');
  container.classList.add('sp-grouped-container');

  let currentGrid = null;
  let isFirst = true;

  items.forEach(item => {
    if (item.type === 'group_header') {
      const hdr = document.createElement('div');
      hdr.className = 'sp-group-hdr' + (isFirst ? ' sp-group-hdr--first' : '');
      hdr.innerHTML = `<span class="sp-group-line"></span><span class="sp-group-lbl">${item.label}</span><span class="sp-group-line"></span>`;
      container.appendChild(hdr);
      currentGrid = document.createElement('div');
      currentGrid.className = 'cinedoze-grid sp-sub-grid';
      container.appendChild(currentGrid);
      isFirst = false;
    } else {
      if (!currentGrid) {
        currentGrid = document.createElement('div');
        currentGrid.className = 'cinedoze-grid sp-sub-grid';
        container.appendChild(currentGrid);
      }
      const el = document.createElement('div');
      el.className = 'cinedoze-item';
      el.innerHTML = `<span class="cinedoze-bullet">-</span><span class="cinedoze-label">${item.label}</span>`;
      el.onclick = () => { closeMenu(); openCatPage(item, 'recent', true); };
      currentGrid.appendChild(el);
    }
  });
}

function buildMenuGrid() {
  if (_menuBuilt) return;
  _menuBuilt = true;

  renderMenuList('menuMoviesList', MENU_MOVIES_ITEMS, false);
  renderMenuList('menuGenresList', MENU_GENRES_ITEMS, false);
  renderMenuList('menuSpecialList', MENU_SPECIAL_ITEMS, true);

  // menuHomeBtn removed — Close (X) button already handles closing the menu
}

// --- Advanced Search Drawer Logic ---
let _searchSelectedGenre = 'all';
let _searchDebounceTimer = null;
let _searchRequestToken = 0;
let _searchCurrentQuery = '';
let _searchMoviesList = [];

function openSearchDrawer() {
  const drawer = document.getElementById('pgSearch');
  if (drawer) {
    drawer.classList.add('open');
    lockBodyScroll();
    initSearchDrawer();
    const input = document.getElementById('advSearchInput');
    if (input) {
      setTimeout(() => input.focus(), 80);
    }
  }
}

function closeSearchDrawer() {
  const drawer = document.getElementById('pgSearch');
  if (drawer && drawer.classList.contains('open')) {
    drawer.classList.remove('open');
    // Cancel any late search response that belongs to the closed drawer.
    _searchRequestToken++;
    const otherOverlayOpen = !!document.querySelector('#sortPopup.open, #newReleasePop.open, #pgMenu.open');
    if (!otherOverlayOpen) forceUnlockBodyScroll();
    else unlockBodyScroll();
  }
}

function initSearchDrawer() {
  buildSearchGenreChips();
  setupSearchEvents();
  if (!_searchCurrentQuery.trim() && _searchSelectedGenre === 'all') {
    renderSearchInitialState();
  } else {
    executeSearch();
  }
}

function buildSearchGenreChips() {
  const container = document.getElementById('searchGenreChips');
  if (!container || container.children.length > 0) return;

  container.innerHTML = '';
  SEARCH_GENRES.forEach(g => {
    const chip = document.createElement('button');
    chip.className = `search-chip ${g.id === _searchSelectedGenre ? 'active' : ''}`;
    chip.textContent = g.name;
    chip.dataset.genreId = String(g.id);
    chip.onclick = () => {
      if (_searchSelectedGenre === g.id && g.id !== 'all') {
        _searchSelectedGenre = 'all';
      } else {
        _searchSelectedGenre = g.id;
      }
      container.querySelectorAll('.search-chip').forEach(c => {
        c.classList.toggle('active', c.dataset.genreId === String(_searchSelectedGenre));
      });
      const clearBtn = document.getElementById('advGenreClear');
      if (clearBtn) clearBtn.style.display = _searchSelectedGenre !== 'all' ? 'inline-block' : 'none';
      executeSearch();
    };
    container.appendChild(chip);
  });

  const clearBtn = document.getElementById('advGenreClear');
  if (clearBtn) {
    clearBtn.onclick = () => {
      _searchSelectedGenre = 'all';
      container.querySelectorAll('.search-chip').forEach(c => {
        c.classList.toggle('active', c.dataset.genreId === 'all');
      });
      clearBtn.style.display = 'none';
      executeSearch();
    };
  }
}

let _searchEventsBound = false;
function setupSearchEvents() {
  if (_searchEventsBound) return;
  _searchEventsBound = true;

  const input = document.getElementById('advSearchInput');
  const clearBtn = document.getElementById('advSearchClear');
  const closeBtn = document.getElementById('searchClose');
  const drawer = document.getElementById('pgSearch');

  if (closeBtn) closeBtn.onclick = closeSearchDrawer;

  if (input) {
    input.addEventListener('input', (e) => {
      _searchCurrentQuery = e.target.value;
      if (clearBtn) clearBtn.style.display = _searchCurrentQuery ? 'flex' : 'none';
      clearTimeout(_searchDebounceTimer);
      _searchDebounceTimer = setTimeout(() => {
        executeSearch();
      }, 260);
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        input.blur();
        clearTimeout(_searchDebounceTimer);
        executeSearch();
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      if (input) input.value = '';
      _searchCurrentQuery = '';
      clearBtn.style.display = 'none';
      if (_searchSelectedGenre === 'all') {
        renderSearchInitialState();
      } else {
        executeSearch();
      }
      if (input) input.focus();
    });
  }
}

function renderSearchInitialState() {
  const container = document.getElementById('searchResultsContainer');
  if (!container) return;

  container.innerHTML = `
    <div class="search-state-box">
      <div class="search-state-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="28" height="28">
          <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
      </div>
      <div class="search-state-title">Explore Cinema Collection</div>
      <div class="search-state-desc">Type any movie title, actor, or choose a genre filter above to instantly discover cinema.</div>
      <div class="search-tags-row">
        <span class="search-quick-tag" data-q="Avengers">Avengers</span>
        <span class="search-quick-tag" data-q="Spider-Man">Spider-Man</span>
        <span class="search-quick-tag" data-q="Batman">Batman</span>
        <span class="search-quick-tag" data-q="Pathaan">Pathaan</span>
        <span class="search-quick-tag" data-q="Avatar">Avatar</span>
        <span class="search-quick-tag" data-q="Anime">Anime</span>
      </div>
    </div>
  `;

  container.querySelectorAll('.search-quick-tag').forEach(tag => {
    tag.addEventListener('click', () => {
      const q = tag.getAttribute('data-q') || '';
      const input = document.getElementById('advSearchInput');
      const clearBtn = document.getElementById('advSearchClear');
      if (input) input.value = q;
      if (clearBtn) clearBtn.style.display = 'flex';
      _searchCurrentQuery = q;
      executeSearch();
    });
  });
}

async function executeSearch() {
  const container = document.getElementById('searchResultsContainer');
  if (!container) return;

  const query = _searchCurrentQuery.trim();
  const genreId = _searchSelectedGenre;

  if (!query && genreId === 'all') {
    renderSearchInitialState();
    return;
  }

  const token = ++_searchRequestToken;

  // Render Skeleton while loading
  container.innerHTML = `
    <div class="search-status-bar">
      <span>Searching collection...</span>
    </div>
  `;
  container.appendChild(createSkeletonGrid(8));

  try {
    let movies = [];
    if (query) {
      // Search by text query
      const res = await tmdb('/search/movie', {
        query: query,
        include_adult: false,
        page: 1
      });
      movies = res.results || [];
      if (movies.length < 15 && res.total_pages > 1) {
        try {
          const res2 = await tmdb('/search/movie', {
            query: query,
            include_adult: false,
            page: 2
          });
          movies = movies.concat(res2.results || []);
        } catch (err) {}
      }

      // Filter by genre if selected
      if (genreId !== 'all') {
        const targetGid = Number(genreId);
        movies = movies.filter(m => Array.isArray(m.genre_ids) && m.genre_ids.includes(targetGid));
      }
    } else {
      // Discover by genre directly
      const params = {
        sort_by: 'popularity.desc',
        include_adult: false,
        page: 1,
        'vote_count.gte': 8
      };
      if (genreId !== 'all') {
        params.with_genres = String(genreId);
      }
      const res = await tmdb('/discover/movie', params);
      movies = res.results || [];
    }

    if (token !== _searchRequestToken) return;

    if (!movies || movies.length === 0) {
      container.innerHTML = `
        <div class="search-state-box">
          <div class="search-state-icon" style="color:var(--sub)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="28" height="28">
              <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              <line x1="8" y1="11" x2="14" y2="11"></line>
            </svg>
          </div>
          <div class="search-state-title">No Movies Found</div>
          <div class="search-state-desc">We couldn't find any titles matching "${query || 'selected filter'}". Try different keywords or select a different genre.</div>
        </div>
      `;
      return;
    }

    const genreObj = SEARCH_GENRES.find(g => g.id === genreId);
    const genreName = (genreObj && genreObj.id !== 'all') ? ` in ${genreObj.name}` : '';
    const queryLabel = query ? `"${query}"${genreName}` : `${genreObj?.name || 'Movies'}`;

    container.innerHTML = `
      <div class="search-status-bar">
        <span>Found <span class="search-count-badge">${movies.length}+</span> movies for <b>${queryLabel}</b></span>
      </div>
    `;

    const grid = document.createElement('div');
    grid.className = 'movie-grid';
    movies.forEach(m => {
      const card = makeCard(m, false);
      // Enhance click to close search drawer and open detail
      card.addEventListener('click', () => {
        closeSearchDrawer();
      }, { capture: true });
      grid.appendChild(card);
    });
    container.appendChild(grid);

  } catch (error) {
    if (token !== _searchRequestToken) return;
    container.innerHTML = `
      <div class="search-state-box">
        <div class="search-state-icon" style="color:#ff4d4f">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="28" height="28">
            <circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
        </div>
        <div class="search-state-title">Search Error</div>
        <div class="search-state-desc">Failed to load search results. Please check your connection and try again.</div>
      </div>
    `;
  }
}

// --- Detail Page ---
async function openDetail(movie, options = {}) {
  // Keep a real detail-to-detail chain for Similar Movies, but never make a
  // movie its own parent when a detail page is opened directly from a URL.
  const previousDetailMovie = (_currentView === 'detail' && _detailMovie && _detailMovie.id !== movie.id)
    ? { ..._detailMovie }
    : null;
  const previousDetailParent = (_currentView === 'detail' && previousDetailMovie && _detailParent)
    ? JSON.parse(JSON.stringify(_detailParent))
    : null;

  // Similar cards on the Download page are also real detail navigation.
  // Keep the exact Download page as the parent so its Back button can return
  // there without rebuilding/reloading the page or falling through to Home.
  const previousDownloadParent = (_currentView === 'download' && !previousDetailMovie)
    ? {
        view: 'download',
        downloadMovieId: window.__cinemaDownloadMovieId || null,
        downloadMovieData: window.__cinemaDownloadMovieData ? { ...window.__cinemaDownloadMovieData } : null,
        downloadUrl: location.href,
        scrollY: window.scrollY || window.pageYOffset || 0
      }
    : null;

  _detailMovie = movie;
  _savedScrollY = window.scrollY || window.pageYOffset || 0;
  _detailParent = {
    view: previousDetailMovie ? 'detail' : _currentView,
    parentDetailMovie: previousDetailMovie,
    parentDetailParent: previousDetailParent,
    scrollY: _savedScrollY,
    cat: _catDef ? JSON.parse(JSON.stringify(_catDef)) : null,
    catSort: _catSort,
    nrLang: _nrLang,
    nrInfinity: _nrInfinity,
    infinity: _infinityMode,
    activeSort: _activeSort,
    homeScrollY: _homeReturnScrollY,
    homeSort: _homeReturnSort,
    downloadMovieId: _currentView === 'download' ? window.__cinemaDownloadMovieId || null : null,
    downloadMovieData: _currentView === 'download' ? (window.__cinemaDownloadMovieData ? { ...window.__cinemaDownloadMovieData } : null) : null,
    downloadUrl: _currentView === 'download' ? location.href : null
  };

  // A Download-page Similar card must remember Download itself as its parent.
  if (previousDownloadParent) _detailParent = previousDownloadParent;
  _currentView = 'detail';

  // Normal card navigation keeps the movie id in the URL.
  // Direct `?m=` links are special: after the movie is loaded we keep the
  // clean site URL in the address bar while still creating a real detail
  // history entry. This gives Android/Chrome a real Home entry to return to
  // instead of closing the tab.
  const url = new URL(location.href);
  let state;
  if (options.directDetailCleanUrl) {
    url.searchParams.delete('m');
    url.searchParams.delete('w');
    url.searchParams.delete('mode');
    state = { m: movie.id, view: 'detail', directDetail: true, cleanUrl: true };
  } else {
    url.searchParams.set('m', movie.id);
    state = { m: movie.id, view: 'detail' };
  }
  if (options.replaceHistory) history.replaceState(state, '', url.toString());
  else history.pushState(state, '', url.toString());

  buildDetailPage(movie, null, null);
  showPage('pgDetail');
  window.scrollTo({ top: 0, behavior: 'instant' });
  try {
    const [details, videos] = await Promise.all([
      tmdb(`/movie/${movie.id}`),
      tmdb(`/movie/${movie.id}/videos`),
    ]);
    const trailer = (videos.results || []).find(v => v.type === 'Trailer' && v.site === 'YouTube')
      || (videos.results || []).find(v => v.site === 'YouTube');
    buildDetailPage(details, details, trailer?.key || null);
  } catch (e) {
    buildDetailPage(movie, null, null);
  }
}

// In-page Back for Similar Movies is deliberately explicit. It restores the
// previous detail immediately and replaces the current URL instead of
// relying on a second history transition. This avoids Android WebView/Chrome
// cases where history.back() can appear to do nothing while the async detail
// page is being rebuilt. The next browser Back then naturally returns Home.
async function backFromDetail() {
  const p = _detailParent || { view: 'home' };

  if (p.view === 'detail' && p.parentDetailMovie) {
    const parentMovie = { ...p.parentDetailMovie };
    const grandParent = p.parentDetailParent || { view: 'home' };

    _detailParent = grandParent;
    _detailMovie = parentMovie;
    _currentView = 'detail';

    const url = new URL(location.href);
    url.searchParams.set('m', parentMovie.id);
    history.replaceState({ m: parentMovie.id, view: 'detail' }, '', url.toString());

    showPage('pgDetail');
    buildDetailPage(parentMovie, null, null);
    window.scrollTo({ top: 0, behavior: 'instant' });

    try {
      const [details, videos] = await Promise.all([
        tmdb(`/movie/${parentMovie.id}`),
        tmdb(`/movie/${parentMovie.id}/videos`),
      ]);
      const trailer = (videos.results || []).find(v => v.type === 'Trailer' && v.site === 'YouTube')
        || (videos.results || []).find(v => v.site === 'YouTube');
      buildDetailPage(details, details, trailer?.key || null);
    } catch (e) {
      buildDetailPage(parentMovie, null, null);
    }
    return;
  }

  // Download -> Similar Detail -> Back: restore the already-rendered Download
  // page in place. Do not call showDownloadPage() here because that would
  // refetch TMDB data, rebuild the DOM and make low-end phones flash/freeze.
  if (p.view === 'download' && p.downloadMovieId) {
    _currentView = 'download';
    window.__cinemaDownloadMovieId = p.downloadMovieId;
    window.__cinemaDownloadMovieData = p.downloadMovieData ? { ...p.downloadMovieData } : window.__cinemaDownloadMovieData || null;

    const parentUrl = p.downloadUrl || (location.origin + location.pathname + '?w=' + encodeURIComponent(p.downloadMovieId) + '&mode=download');
    try {
      const u = new URL(parentUrl, location.href);
      u.searchParams.delete('m');
      history.replaceState({ view: 'download', w: p.downloadMovieId, mode: 'download' }, '', u.toString());
    } catch (_) {}

    showPage('pgDownload');
    window.scrollTo({ top: Number.isFinite(p.scrollY) ? p.scrollY : 0, behavior: 'auto' });
    return;
  }

  // Normal Home/category detail: preserve the existing browser navigation.
  if (history.length > 1) history.back();
  else goHome();
}

function buildDetailPage(movie, details, trailerKey) {
  const pg = document.getElementById('pgDetail');
  const genres = details?.genres || [];
  const runtime = details?.runtime || 0;
  const ratingRaw = movie.vote_average || 0;
  const rating = ratingRaw ? ratingRaw.toFixed(1) : '';
  const year = movie.release_date ? movie.release_date.slice(0, 4) : '';
  const origLang = movie.original_language || 'en';
  const isBangla = origLang === 'bn';
  const title = cleanMovieTitle(movie.title || movie.name || '', origLang);
  const overview = details?.overview || movie.overview || '';
  const backdropUrl = movie.backdrop_path ? IMG_W780 + movie.backdrop_path : '';
  const posterUrl = movie.poster_path ? IMG_W342 + movie.poster_path : '';
  const audioText = getAudioLine(origLang, ratingRaw);
  const audioLabelText = isBangla ? 'Audio:' : 'Multi-Audio:';
  const qualLabel = ratingRaw >= 8 ? '4K UHD' : ratingRaw >= 6 ? '1080p HD' : 'HD WEB-DL';
  const runtimeText = runtime ? ((Math.floor(runtime / 60) ? Math.floor(runtime / 60) + 'h ' : '') + (runtime % 60 ? (runtime % 60) + 'm' : '')) : '';

  pg.innerHTML = `
    <div class="detail-back">
      <button class="back-btn" id="detailBack" aria-label="Back">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>
        Back
      </button>
    </div>
    <div class="detail-hero">
      ${backdropUrl ? `<img class="detail-backdrop" src="${backdropUrl}" alt="">` : `<div style="width:100%;height:150px;background:#0d0d1a"></div>`}
      <div class="detail-hero-overlay"></div>
      <div class="detail-hero-content">
        <div class="detail-poster-wrap">
          ${posterUrl ? `<img class="detail-poster" src="${posterUrl}" alt="">` : `<div class="detail-poster-ph"><svg viewBox="0 0 24 24" fill="#333" width="24" height="24"><path d="M18 4H6C4.9 4 4 4.9 4 6v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2z"/></svg></div>`}
        </div>
        <div class="detail-meta">
          <div class="detail-title">${title}</div>
          <div class="detail-badges">
            ${year ? `<span class="badge year">${year}</span><span class="badge-dot">•</span>` : ''}
            ${rating ? `<span class="badge rating">★ ${rating}</span><span class="badge-dot">•</span>` : ''}
            ${runtimeText ? `<span class="badge runtime">${runtimeText}</span><span class="badge-dot">•</span>` : ''}
            <span class="badge qual">${qualLabel}</span>
          </div>
        </div>
      </div>
    </div>
    ${genres.length ? `<div class="detail-genres-inline">${genres.map(g => `<span class="genre-item">${g.name}</span>`).join('<span class="badge-dot">•</span>')}</div>` : ''}
    <div class="detail-audio-line">
      <span class="audio-label">${audioLabelText}</span>
      <span class="audio-val">${audioText}</span>
    </div>
    ${overview ? `
    <div class="detail-storyline">
      <span class="detail-storyline-tag">Storyline:</span>
      <span class="detail-storyline-text">${overview}</span>
    </div>` : ''}
    <div class="action-btn-row">
      <button class="watch-btn" id="watchBtn">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
        Play
        <div class="watch-btn-ripple"></div>
      </button>
      <button class="download-btn" id="downloadBtn">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/></svg>
        Download
      </button>
    </div>
    <div class="trailer-section">
      <div class="section-label"><div class="section-label-bar"></div>Official Trailer</div>
      <div class="trailer-frame">
        ${trailerKey
          ? `<iframe src="https://www.youtube.com/embed/${trailerKey}?rel=0&modestbranding=1" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`
          : `<div class="trailer-none"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 3H3c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-2 11H5V5h14v9zm-4-4.5l-4 2.5V8l4 2.5z"/></svg>${trailerKey === null && details ? 'Trailer not available' : 'Loading trailer...'}</div>`
        }
      </div>
    </div>
  `;

  document.getElementById('detailBack').onclick = () => backFromDetail();
  document.getElementById('watchBtn').onclick = () => openLockTab(movie.id, 'watch');
  document.getElementById('downloadBtn').onclick = () => openLockTab(movie.id, 'download');
}

function openLockTab(movieId, mode) {
  mode = mode || 'watch';
  lsSet('lockRemain', '5');
  lsSet('lockMovieId', String(movieId) + ':' + mode);
  if (mode === 'watch' && _currentView === 'detail' && _detailParent) {
    try {
      lsSet('watchReturn:' + String(movieId), JSON.stringify({ ..._detailParent, savedAt: Date.now() }));
    } catch (e) {}
  }
  const u = location.origin + location.pathname + '?w=' + movieId + '&mode=' + mode;
  // Keep the play/download unlock transition identical to the current
  // working HTML: open the continuation page in a new tab first, then
  // send the current tab through the normal ad trigger.
  window.open(u, '_blank');
  triggerAd();
}

// Centralized server/embed navigation: keeps the Back button wired all the
// way through Server -> Embed -> Server -> Download. This avoids duplicated
// nested callback chains that can leave the Embed Back button without a handler.
function openDownloadServerFlow(movieId, qualityIndex, movieData, onBackToDownload, onGoHome) {
  _currentView = 'server';
  // Save scroll position before opening server page
  const _serverPageScrollY = window.scrollY || window.pageYOffset || 0;
  return showServerPage(
    movieId,
    qualityIndex,
    movieData,
    () => {
      // Restore scroll position when going back to download page
      onBackToDownload();
      setTimeout(() => {
        window.scrollTo({ top: _serverPageScrollY, behavior: 'instant' });
      }, 0);
    },
    onGoHome,
    (url, serverName, movieTitle) => {
      _currentView = 'embed';
      return showEmbedPage(
      url,
      serverName,
      movieTitle,
      movieId,
      qualityIndex,
      movieData,
      () => openDownloadServerFlow(movieId, qualityIndex, movieData, onBackToDownload, onGoHome)
      );
    }
  );
}

async function restoreDetailParent() {
  const p = _detailParent || { view: 'home' };

  // Detail -> Similar Detail: restore the previous detail directly.
  // Do NOT call openDetail() here because that would push a new history
  // entry and make the Back button appear stuck.
  if (p.view === 'detail' && p.parentDetailMovie) {
    const parentMovie = { ...p.parentDetailMovie };
    const grandParent = p.parentDetailParent || { view: 'home' };
    _detailParent = grandParent;
    _detailMovie = parentMovie;
    _currentView = 'detail';
    showPage('pgDetail');
    buildDetailPage(parentMovie, null, null);
    window.scrollTo({ top: 0, behavior: 'instant' });
    try {
      const [details, videos] = await Promise.all([
        tmdb(`/movie/${parentMovie.id}`),
        tmdb(`/movie/${parentMovie.id}/videos`),
      ]);
      const trailer = (videos.results || []).find(v => v.type === 'Trailer' && v.site === 'YouTube')
        || (videos.results || []).find(v => v.site === 'YouTube');
      buildDetailPage(details, details, trailer?.key || null);
    } catch (e) {
      buildDetailPage(parentMovie, null, null);
    }
    return;
  }

  showPage('pgHome');
  const bb = document.getElementById('nrBackBar');

  if (p.view === 'download' && p.downloadMovieId) {
    _currentView = 'download';
    showDownloadPage(p.downloadMovieId, p.downloadMovieData || window.__cinemaDownloadMovieData || null);
    return;
  } else if (p.view === 'catInfinity') {
    _currentView = 'catInfinity';
    _catDef = p.cat; _catSort = p.catSort || 'recent'; _catInfinity = true;
    document.getElementById('heroSection').style.display = 'none';
    document.getElementById('sortBar').style.display = 'none';
    document.getElementById('langRowsSection').style.display = 'none';
    document.getElementById('paginationBar').classList.remove('visible');
    const infBtn = document.getElementById('pgInfBtn'); if (infBtn) infBtn.style.display = 'none';
    if (bb) {
      bb.style.display = 'flex';
      const sortLabel = _catSort === 'rating' ? 'Top Rated — High → Low' : 'Recent First';
      bb.innerHTML = `<button id="nrBackBtn"><svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg></button><div id="nrBackTitle">${_catDef?.label || 'Movies'} — ${sortLabel} — Infinity Scroll</div>`;
      bb.querySelector('#nrBackBtn').onclick = () => history.back();
    }
  } else if (p.view === 'nrInfinity') {
    _currentView = 'nrInfinity';
    _nrLang = p.nrLang; _nrInfinity = true; _catDef = p.cat || _catDef;
    document.getElementById('heroSection').style.display = 'none';
    document.getElementById('sortBar').style.display = 'none';
    document.getElementById('langRowsSection').style.display = 'none';
    document.getElementById('paginationBar').classList.remove('visible');
    if (bb) {
      bb.style.display = 'flex';
      bb.innerHTML = `<button id="nrBackBtn"><svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg></button><div id="nrBackTitle">${p.nrLang?.name || 'Movies'} — Infinity Scroll</div>`;
      bb.querySelector('#nrBackBtn').onclick = () => history.back();
    }
  } else if (p.view === 'infinity') {
    _currentView = 'infinity';
    _infinityMode = true; _activeSort = p.activeSort || 'trending';
    document.getElementById('heroSection').style.display = 'none';
    document.getElementById('sortBar').style.display = 'none';
    document.getElementById('langRowsSection').style.display = 'none';
    document.getElementById('paginationBar').classList.remove('visible');
    if (bb) {
      bb.style.display = 'flex';
      bb.innerHTML = `<button id="nrBackBtn"><svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg></button><div id="nrBackTitle">${_activeSort === 'trending' ? 'Trending' : _activeSort === 'top' ? 'IMDb 7+' : 'New Release'} — Scroll Mode</div>`;
      bb.querySelector('#nrBackBtn').onclick = () => history.back();
    }
  } else {
    _currentView = 'home'; _catDef = null;
    _activeSort = p.activeSort || 'trending';
    document.querySelectorAll('.sort-btn').forEach(b => b.classList.toggle('active', b.dataset.sort === _activeSort));
    document.getElementById('heroSection').style.display = '';
    document.getElementById('sortBar').style.display = '';
    document.getElementById('langRowsSection').style.display = '';
    if (bb) bb.style.display = 'none';
    // Hero fix: detail থেকে back আসলে hero re-render করো
    if (_heroMovies && _heroMovies.length) {
      renderHero(_heroIdx);
      startHeroRotation();
    } else {
      loadHero();
    }

    // Continuation tabs (?w=... / download) can reach Home without ever
    // loading the Home feed in that tab. Never leave movieContainer empty.
    const homeCards = document.querySelector('#movieContainer .m-card');
    if (!homeCards) {
      const mc = document.getElementById('movieContainer');
      if (mc) mc.innerHTML = '';
      _pgPage = 1;
      _pgTotalPages = 1;
      _infinityMode = false;
      resetAndLoad();
      const section = document.getElementById('langRowsSection');
      if (section && section.innerHTML.trim() === '') {
        setTimeout(() => buildLangRows(), _perfLite ? 250 : 80);
      }
    }
  }

  const targetMovieId = _lastClickedMovieId || (_detailMovie && _detailMovie.id);
  const restoreY = Math.max(0, Number(p.scrollY) || 0);

  function executeScrollRestoration() {
    if (targetMovieId) {
      const cardEl = document.querySelector(`.m-card[data-id="${targetMovieId}"]`);
      if (cardEl) {
        cardEl.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        cardEl.classList.remove('card-return-highlight');
        void cardEl.offsetWidth; // trigger reflow
        cardEl.classList.add('card-return-highlight');
        setTimeout(() => cardEl.classList.remove('card-return-highlight'), 520);
        return;
      }
    }
    window.scrollTo({ top: restoreY, behavior: 'instant' });
  }

  requestAnimationFrame(() => {
    executeScrollRestoration();
    setTimeout(executeScrollRestoration, 60);
    setTimeout(executeScrollRestoration, 150);
  });
}

// --- Lock Page ---
async function initLockPage(movieId, mode) {
  mode = mode || 'watch';
  const pg = document.getElementById('pgLock');
  showPage('pgLock');
  let thumbUrl = '', titleText = 'Content Locked', movieData = null;
  try {
    movieData = await tmdb(`/movie/${movieId}`);
    titleText = movieData.title || titleText;
    thumbUrl = movieData.backdrop_path ? IMG_W780 + movieData.backdrop_path : (movieData.poster_path ? IMG_ORI + movieData.poster_path : '');
  } catch (e) {}

  const lockKey = String(movieId) + ':' + mode;
  if (lsGet('lockMovieId', '') !== lockKey) {
    lsSet('lockRemain', '5');
    lsSet('lockMovieId', lockKey);
  }
  let remaining = parseInt(lsGet('lockRemain', '5'), 10);
  const TOTAL = 5;
  const isDlq = mode.indexOf('dlq-') === 0;
  const isDownloadType = (mode === 'download' || isDlq);

  const LOCK_SVG = `<svg class="lock-mini-icon" viewBox="0 0 24 24" fill="#fff"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
  const UNLOCK_SVG = `<svg class="lock-mini-icon" viewBox="0 0 24 24" fill="#fff"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.42-1.5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
  const MAIN_ICON = isDownloadType
    ? `<svg class="lock-main-icon" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v12"/><path d="M6 12l6 6 6-6"/><path d="M4 20h16"/></svg>`
    : `<svg class="lock-main-icon" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z"/></svg>`;
  const SHIELD_CHECK_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5z"/><path d="M9 12l2 2 4-4"/></svg>`;
  const mainBtnIcon = isDownloadType
    ? `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.42-1.5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`
    : `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>`;
  const altBtnIcon = isDownloadType
    ? `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>`
    : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/></svg>`;

  const accessLabel = isDownloadType ? 'Download' : 'Watch';
  const accessPhrase = isDownloadType ? 'download access' : 'watch access';
  const subText = isDownloadType ? 'Complete the steps below to download' : 'Complete the steps below to watch';
  const mainBtnText = isDownloadType ? 'Unlock Download' : 'Unlock Video';
  const altBtnText = isDownloadType ? 'Watch Video Instead' : 'Download Video Instead';
  const footNote = isDownloadType ? 'Secure • Fast • Ad Supported' : 'This helps us keep the content free for you.';

  pg.innerHTML = `
    <div class="lock-bg">
      ${thumbUrl ? `<img class="lock-bg-img" src="${thumbUrl}" alt="">` : '<div style="width:100%;height:100%;background:#0d0d1a"></div>'}
      <div class="lock-bg-ov"></div>
    </div>
    <div class="lock-body">
      <div class="lock-ring-wrap" id="lockCircle">
        ${MAIN_ICON}
        <div class="lock-mini-badge" id="lockMiniBadge">${LOCK_SVG}</div>
      </div>
      <div class="lock-title2">${accessLabel} Access is <span>Locked</span></div>
      <div class="lock-sub2">${subText}</div>
      <div class="step-track" id="stepTrack"></div>
      <div class="lock-emoji-line" id="lockCounter">Complete <b>${remaining}</b> steps to unlock ${accessPhrase}</div>
      <button class="unlock-btn" id="unlockBtn">${mainBtnIcon}${mainBtnText}</button>
      <button class="lock-alt-btn" id="lockAltBtn">${altBtnIcon}${altBtnText}</button>
      <div class="lock-footnote">${SHIELD_CHECK_SVG}<span>${footNote}</span></div>
    </div>
    <div class="lock-movie-bar">${titleText}</div>
  `;

  function renderSteps() {
    const row = document.getElementById('stepTrack');
    if (!row) return;
    const done = TOTAL - remaining;
    row.innerHTML = '';
    for (let i = 1; i <= TOTAL; i++) {
      const isDone = i <= done;
      const isActive = !isDone && i === done + 1;
      const item = document.createElement('div');
      item.className = 'step-item';
      item.innerHTML = `<div class="step-num${isDone ? ' done' : ''}${isActive ? ' active' : ''}">${isDone ? '✓' : i}</div><div class="step-label${isActive ? ' active' : ''}${isDone ? ' done' : ''}">Step ${i}</div>`;
      row.appendChild(item);
    }
  }
  renderSteps();

  const lockAltBtn = document.getElementById('lockAltBtn');
  if (lockAltBtn) lockAltBtn.onclick = () => openLockTab(movieId, isDlq ? 'watch' : (mode === 'download' ? 'watch' : 'download'));

  function doRipple() {
    const c = document.getElementById('lockCircle');
    const r = document.createElement('div');
    r.className = 'lock-ripple';
    c.appendChild(r);
    setTimeout(() => r.remove(), 600);
  }

  let _busy = false;
  document.getElementById('unlockBtn').onclick = function () {
    if (_busy) return;
    _busy = true;
    remaining--;
    lsSet('lockRemain', String(remaining));
    doRipple();
    if (remaining <= 0) {
      const miniBadge = document.getElementById('lockMiniBadge');
      if (miniBadge) { miniBadge.innerHTML = UNLOCK_SVG; miniBadge.classList.add('badge-unlocked'); }
      const lockCircleEl = document.getElementById('lockCircle');
      if (lockCircleEl) lockCircleEl.classList.add('unlocked-ring');
      renderSteps();
      document.getElementById('lockCounter').innerHTML = `Unlocked Successfully ✓`;
      this.disabled = true; this.style.opacity = '.35';
      // Faster unlock transition — 400ms is enough for the ripple to fade
      setTimeout(() => {
        if (isDlq) {
          const qIdx = parseInt(mode.split('-')[1], 10);
          openDownloadServerFlow(movieId, qIdx, movieData, () => showDownloadPage(movieId, movieData), () => restoreDetailParent());
        } else if (mode === 'download') {
          showDownloadPage(movieId, movieData);
        } else {
          showWatchPage(movieId, movieData);
        }
      }, 400);
    } else {
      renderSteps();
      document.getElementById('lockCounter').innerHTML = `Complete <b>${remaining}</b> steps to unlock ${accessPhrase}`;
      window.open(location.href, '_blank');
      setTimeout(() => { _busy = false; location.href = nextAd(); }, 15);
    }
  };
}

// --- Watch Page ---
function showWatchPage(movieId, movieData) {
  showPage('pgWatch');
  window.scrollTo({ top: 0, behavior: 'instant' });
  setupWatchPlayer(
    movieId,
    movieData,
    () => restoreDetailParent(),
    () => openLockTab(movieId, 'download')
  );
}

// --- Download Page ---
async function showDownloadPage(movieId, movieData) {
  _currentView = 'download';
  window.__cinemaDownloadMovieId = movieId;
  window.__cinemaDownloadMovieData = movieData ? { ...movieData } : null;
  const pg = document.getElementById('pgDownload');
  showPage('pgDownload');
  window.scrollTo({ top: 0, behavior: 'instant' });

  const posterInit = movieData && movieData.poster_path ? IMG_W500 + movieData.poster_path : '';
  const bgInit = movieData && movieData.backdrop_path ? IMG_W780 + movieData.backdrop_path : '';
  pg.innerHTML = `
    <div class="dl-poster-hero" id="dlHero">
      ${bgInit ? `<div class="dl-poster-hero-bg" id="dlHeroBg" style="background-image:url('${bgInit}')"></div>` : ''}
      <div class="dl-hero-nav" id="dlHeroNav">
        <button class="dl-poster-hero-home" id="dlHome" aria-label="Home"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg></button>
      </div>
      <div class="dl-title-in-hero" id="dlLogoWrap">
        ${movieData && movieData.title ? `<div class="dl-title-text">${movieData.title}</div>${movieData.release_date ? `<div class="dl-title-year">${movieData.release_date.slice(0, 4)}</div>` : ''}` : ''}
      </div>
    </div>
    <div class="dl-wrap" id="dlBody">
      <div class="dl-loading">
        <svg viewBox="0 0 24 24" fill="none" stroke="rgba(229,9,20,0.6)" stroke-width="2"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
        <span>Loading...</span>
      </div>
    </div>
  `;
  document.getElementById('dlHome').onclick = () => {
    // Card click er moto: new tab e home page, current tab e ad
    const _homeUrl = location.origin + location.pathname;
    window.open(_homeUrl, '_blank');
    setTimeout(() => { location.href = nextAd(); }, 80);
  };

  let credits = null, images = null, details = movieData;
  window._detailSimilarMovies = [];
  try {
    if (!details) details = await tmdb(`/movie/${movieId}`);
    const [creditsRes, imagesRes] = await Promise.all([
      tmdb(`/movie/${movieId}/credits`),
      tmdb(`/movie/${movieId}/images`, { include_image_language: `${ALL_LANG_CODES},null` })
    ]);
    credits = creditsRes; images = imagesRes;
    try {
      const similarRes = await tmdb(`/movie/${movieId}/similar`, { page: 1 });
      window._detailSimilarMovies = Array.isArray(similarRes?.results) ? similarRes.results : [];
    } catch (e) {
      window._detailSimilarMovies = [];
    }
  } catch (e) {}

  const title = (details && details.title) || '';
  const ratingRaw = details && details.vote_average ? details.vote_average : 0;
  const rating = ratingRaw ? ratingRaw.toFixed(1) : '';
  const year = details && details.release_date ? details.release_date.slice(0, 4) : '';
  const runtime = details && details.runtime ? details.runtime : 0;
  const runtimeText = runtime ? ((Math.floor(runtime / 60) ? Math.floor(runtime / 60) + 'h ' : '') + (runtime % 60 ? runtime % 60 + 'm' : '')).trim() : '';
  const genres = (details && details.genres || []).map(g => g.name).join(', ');
  const director = credits ? (credits.crew || []).find(c => c.job === 'Director') : null;
  const writers = credits ? (credits.crew || []).filter(c => c.job === 'Screenplay' || c.job === 'Writer' || c.department === 'Writing').slice(0, 3) : [];
  const stars = credits ? (credits.cast || []).slice(0, 5) : [];
  const overview = (details && details.overview) || '';
  const origLangCode = details && details.original_language;

  const origLangName = origLangCode && (LANG_NAMES[origLangCode] || (details.spoken_languages || []).find(l => l.iso_639_1 === origLangCode)?.english_name);
  const langList = (details && details.spoken_languages || [])
    .map(l => l.english_name || LANG_NAMES[l.iso_639_1] || l.name)
    .filter(Boolean);
  const DUB_PRESET = ['Hindi', 'Tamil', 'Bengali'];
  const langNames = [...new Set([...(origLangName ? [origLangName] : []), ...langList, ...DUB_PRESET])];

  const backdrops = (images && images.backdrops || []).slice().sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
  const posterUrl = (details && details.poster_path) ? IMG_W500 + details.poster_path : posterInit;

  const logoCandidates = (images && images.logos || []).filter(l => l.file_path && /\.(png|svg)$/i.test(l.file_path));
  const logo =
    logoCandidates.find(l => l.iso_639_1 === 'en') ||
    logoCandidates.find(l => l.iso_639_1 === origLangCode) ||
    logoCandidates.slice().sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0))[0] ||
    null;
  const logoHtml = logo
    ? `<img class="dl-title-logo" src="${IMG_W500}${logo.file_path}" alt="${title}" loading="eager" decoding="async">`
    : `<div class="dl-title-text">${title}</div>`;
  const dlLogoWrap = document.getElementById('dlLogoWrap');
  if (dlLogoWrap) {
    dlLogoWrap.innerHTML = `${logoHtml}${year ? `<div class="dl-title-year">${year}</div>` : ''}<button class="dl-quick-links" id="dlQuickLinks" type="button" aria-label="Jump to download links">${dlIco('download', '')}<span>Download Links</span></button>`;
  }

  const MIN_SHOTS = 12;
  const shots = backdrops.slice(0, MIN_SHOTS).map(b => ({ thumb: IMG_W780 + b.file_path, full: IMG_ORI + b.file_path }));
  if (!shots.length && details && details.backdrop_path) shots.push({ thumb: IMG_W780 + details.backdrop_path, full: IMG_ORI + details.backdrop_path });

  const body = document.getElementById('dlBody');
  body.innerHTML = `
    <div class="dl-info-title">${dlIco('info', '')}Movie / Film Info</div>
    <div class="dl-info-row dl-info-row-title">${dlIco('title')}<span class="dl-info-label">Movie Name:</span> <span class="dl-info-red">${title}${year ? ' (' + year + ')' : ''}${langNames.length ? ' [' + langNames.join('-') + ']' : ''}<br><span class="dl-name-format">${getCardFormat(ratingRaw, origLangCode).fmt} | ${getCardFormat(ratingRaw, origLangCode).audio}</span></span></div>
    <div class="dl-info-row">${dlIco('rating')}<span class="dl-info-label">IMDb Rating:</span> <b>${rating ? rating + '/10' : 'N/A'}</b></div>
    ${runtime ? `<div class="dl-info-row">${dlIco('runtime')}<span class="dl-info-label">Duration:</span> <b>${runtimeText || 'N/A'}</b></div>` : ''}
    ${genres ? `<div class="dl-info-row">${dlIco('genre')}<span class="dl-info-label">Genre:</span> <b>${genres}</b></div>` : ''}
    ${director ? `<div class="dl-info-row">${dlIco('director')}<span class="dl-info-label">Director:</span> <b>${director.name}</b></div>` : ''}
    ${writers.length ? `<div class="dl-info-row">${dlIco('writer')}<span class="dl-info-label">Writer:</span> <b>${writers.map(w => w.name).join(', ')}</b></div>` : ''}
    ${stars.length ? `<div class="dl-info-row">${dlIco('cast')}<span class="dl-info-label">Stars:</span> <b>${stars.map(s => s.name).join(', ')}</b></div>` : ''}
    ${langNames.length ? `<div class="dl-info-row">${dlIco('language')}<span class="dl-info-label">Language:</span> <b>${langNames.join(', ')}</b> <span class="dl-info-sub">(Multi Dubbed)</span></div>` : ''}
    <div class="dl-info-row">${dlIco('quality')}<span class="dl-info-label">Quality:</span> <b>HD, HQ, HDTC</b></div>
    <div class="dl-info-row">${dlIco('format')}<span class="dl-info-label">Format:</span> <b>MKV, MP4</b></div>

    ${posterUrl ? `<div class="dl-main-poster"><img src="${posterUrl}" alt="${title} poster" loading="eager"></div>` : ''}

    ${overview ? `
    <div class="dl-section-title">${dlIco('story', '')}Storyline</div>
    <div class="dl-storyline-text"><b>${title}${year ? ' (' + year + ')' : ''}</b> ${overview}</div>
    ` : ''}

    ${shots.length ? `
    <div class="dl-section-title">${dlIco('shots', '')}Screen-Shots</div>
    <div class="dl-shots" id="dlShots">
      ${shots.map(s => `<div class="dl-shot" data-full="${s.full}"><img src="${s.thumb}" alt="screenshot" loading="lazy"></div>`).join('')}
    </div>
    ${backdrops.length > MIN_SHOTS ? `<div class="dl-shots-count">+${backdrops.length - MIN_SHOTS} আরও স্ক্রিনশট উপলব্ধ</div>` : ''}
    ` : ''}

    <div class="dl-links-panel" id="dlLinksPanel">
      <div class="dl-links-header">${dlIco('download', '')}DOWNLOAD LINKS</div>
      <div class="dl-qual-title-block">
        <span class="dl-qual-movie">${title}${year ? ' (' + year + ')' : ''}</span>
        ${langNames.length ? `<span class="dl-qual-lang">[${langNames.join(' – ')}]</span>` : ''}
      </div>
      <div class="dl-qual-grid">
        ${[
          { label: '360p', sub: 'SD Quality' },
          { label: '480p', sub: 'SD Quality' },
          { label: '720p HEVC', sub: 'HD Quality' },
          { label: '720p x264', sub: 'HD Quality' },
          { label: '1080p HEVC', sub: 'Full HD' },
          { label: '1080p x264', sub: 'Full HD' },
          { label: '4K UHD', sub: 'Ultra HD' },
        ].map((q, i) => `
          <div class="dl-link-row" id="dlq-${i}">
            <div class="dl-link-top">${q.label}</div>
            <div class="dl-link-dlbtn">${dlIco('download', '')}Download</div>
            <div class="dl-link-sub">${q.sub || ''}</div>
          </div>
        `).join('')}
      </div>
    </div>

    ${(() => {
      const similar = (window._detailSimilarMovies || []).filter(m => m && m.id && m.id !== movieId).slice(0, 5);
      if (!similar.length) return '';
      return `
        <div class="dl-similar-section">
          <div class="dl-similar-head">
            <div class="dl-similar-title">${dlIco('film', '')}<span>Similar Movies</span></div>
          </div>
          <div class="dl-similar-scroll" id="dlSimilarMovies"></div>
        </div>`;
    })()}

    <div class="dl-thanks-card">
      <div class="dl-thanks-icon">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-6.7-4.35-9.3-8.1C1.02 10.5 1.8 7 4.9 5.7 7 4.8 9 5.4 12 8c3-2.6 5-3.2 7.1-2.3 3.1 1.3 3.88 4.8 2.2 7.2C18.7 16.65 12 21 12 21z"/></svg>
      </div>
      <div class="dl-thanks-fade" id="dlThanksFade">
        <div class="dl-thanks-title" id="dlThanksTitle"></div>
        <div class="dl-thanks-text" id="dlThanksText"></div>
      </div>
      <div class="dl-thanks-dots" id="dlThanksDots">
        <span></span><span></span><span></span>
      </div>
    </div>
  `;
  startThanksRotator();

  const quickLinks = document.getElementById('dlQuickLinks');
  if (quickLinks) {
    quickLinks.onclick = () => {
      const target = document.getElementById('dlLinksPanel');
      if (!target) return;
      target.scrollIntoView({ behavior: _perfLite ? 'auto' : 'smooth', block: 'start' });
    };
  }

  // Clean up any previous carousel timer before building this page again.
  if (window._dlSimilarTimer) { clearInterval(window._dlSimilarTimer); window._dlSimilarTimer = null; }
  if (window._dlSimilarCleanup) { window._dlSimilarCleanup(); window._dlSimilarCleanup = null; }

  const similarWrap = document.getElementById('dlSimilarMovies');
  if (similarWrap) {
    const similar = (window._detailSimilarMovies || []).filter(m => m && m.id && m.id !== movieId).slice(0, 5);
    similar.forEach((m, idx) => {
      const card = makeMiniCard(m, null);
      card.classList.add('dl-similar-card');
      similarWrap.appendChild(card);
    });

    // Very light auto-scroll: one card every ~3.2s, with a simple reset at
    // the end. Native smooth scrolling does the animation without a RAF loop.
    if (similar.length > 1) {
      let pausedUntil = 0;
      const pause = () => { pausedUntil = Date.now() + 5000; };
      similarWrap.addEventListener('touchstart', pause, { passive: true });
      similarWrap.addEventListener('pointerdown', pause, { passive: true });
      similarWrap.addEventListener('wheel', pause, { passive: true });

      const cleanup = () => {
        similarWrap.removeEventListener('touchstart', pause);
        similarWrap.removeEventListener('pointerdown', pause);
        similarWrap.removeEventListener('wheel', pause);
      };
      window._dlSimilarCleanup = cleanup;

      window._dlSimilarTimer = setInterval(() => {
        if (document.hidden || document.getElementById('pgDownload')?.style.display === 'none') return;
        if (Date.now() < pausedUntil) return;
        const first = similarWrap.querySelector('.dl-similar-card');
        if (!first) return;
        const step = first.getBoundingClientRect().width + 10;
        const max = similarWrap.scrollWidth - similarWrap.clientWidth;
        if (max <= 2) return;
        if (similarWrap.scrollLeft + step >= max - 4) {
          similarWrap.scrollTo({ left: 0, behavior: 'auto' });
        } else {
          similarWrap.scrollBy({ left: step, behavior: 'smooth' });
        }
      }, 3200);
    }
  }

  for (let i = 0; i < 7; i++) {
    const row = document.getElementById('dlq-' + i);
    if (!row) continue;
    const thisLockKey = String(movieId) + ':dlq-' + i;
    const rem = parseInt(lsGet('lockRemain') || '5', 10);
    if (lsGet('lockMovieId', '') === thisLockKey && rem <= 0) {
      row.classList.add('unlocked');
      const ico = row.querySelector('.dl-link-dlbtn');
      if (ico) ico.innerHTML = dlIco('download', '') + 'Download';
      const sub = row.querySelector('.dl-link-sub');
      if (sub) sub.classList.add('unlocked-sub');
    }
    // Quality row click now triggers ads same way as download/watch button
    row.onclick = () => {
      const mode = 'dlq-' + i;
      lsSet('lockRemain', '5');
      lsSet('lockMovieId', String(movieId) + ':' + mode);
      lsSet('dlQualityIndex', String(i));
      lsSet('dlMovieData', JSON.stringify(details));
      const u = location.origin + location.pathname + '?w=' + movieId + '&mode=' + mode;
      window.open(u, '_blank');
      triggerAd();
    };
  }

  const shotsWrap = document.getElementById('dlShots');
  if (shotsWrap) {
    shotsWrap.addEventListener('click', e => {
      const cell = e.target.closest('.dl-shot');
      if (cell) openLightbox(cell.dataset.full);
    });
  }
}

// --- Network Online / Offline Detection & Auto-Recovery ---
function dismissSplashScreen() {
  const splash = document.getElementById('infinitySplash');
  if (!splash || splash.classList.contains('fade-out')) return;

  if (_perfLite) {
    // Low-end: no fade animation, immediate remove
    if (splash.parentNode) splash.parentNode.removeChild(splash);
    return;
  }

  splash.classList.add('fade-out');

  // Trigger intro landing spin on the top-left infinity icon
  const brandBtn = document.querySelector('#heroSiteName .infinity-brand');
  if (brandBtn) {
    setTimeout(() => {
      brandBtn.classList.add('intro-land');
      setTimeout(() => brandBtn.classList.remove('intro-land'), 600);
    }, 150);
  }

  setTimeout(() => {
    if (splash.parentNode) splash.parentNode.removeChild(splash);
  }, 480);
}

function initNetworkWatcher() {
  const notice = document.getElementById('offlineNotice');
  const textEl = document.getElementById('offlineText');
  const iconEl = document.getElementById('offlineIcon');
  const retryBtn = document.getElementById('offlineRetryBtn');

  window._retryCurrentFeed = function() {
    if (_currentView === 'home') {
      if (!_heroMovies || !_heroMovies.length) loadHero();
      resetAndLoad();
    } else if (_currentView === 'catInfinity' && _catDef) {
      _loading = false; _done = false;
      loadMovies();
    } else if (_currentView === 'nrInfinity' && _nrLang) {
      _nrLoading = false; _nrDone = false;
      loadNRMovies();
    } else if (_currentView === 'infinity') {
      _pgInfLoading = false; _pgInfDone = false;
      loadInfinityPage();
    }
  };

  if (!notice) return;

  function updateStatus(isOnline) {
    if (!isOnline) {
      notice.classList.remove('online-restored');
      notice.classList.add('visible');
      if (textEl) textEl.textContent = 'No Internet Connection';
      if (iconEl) iconEl.textContent = '⚠️';
      if (retryBtn) retryBtn.style.display = 'inline-block';
    } else {
      notice.classList.add('online-restored', 'visible');
      if (textEl) textEl.textContent = 'Connection Restored';
      if (iconEl) iconEl.textContent = '✅';
      if (retryBtn) retryBtn.style.display = 'none';
      setTimeout(() => {
        notice.classList.remove('visible', 'online-restored');
      }, 3000);

      // Auto retry / refresh pending or failed contents
      window._retryCurrentFeed();
    }
  }

  window.addEventListener('offline', () => updateStatus(false), { passive: true });
  window.addEventListener('online', () => updateStatus(true), { passive: true });
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    updateStatus(false);
  }

  if (retryBtn) {
    retryBtn.onclick = () => {
      if (navigator.onLine) {
        updateStatus(true);
      } else {
        retryBtn.textContent = 'Checking...';
        setTimeout(() => {
          retryBtn.textContent = 'Retry';
          if (!navigator.onLine) {
            updateStatus(false);
          } else {
            updateStatus(true);
          }
        }, 500);
      }
    };
  }
}

// --- Event Listeners & Initialization ---
function initApp() {
  const params = new URLSearchParams(location.search);
  const mParam = params.get('m');
  const wParam = params.get('w');
  const modeParam = params.get('mode') || 'watch';

  // Sort bar listeners
  document.querySelectorAll('.sort-btn').forEach(btn => {
    btn.onclick = () => {
      const sort = btn.dataset.sort;
      if (sort === 'new') {
        openNewReleaseLangPopup();
        return;
      }
      if (sort === _activeSort && _currentView === 'home') return;
      _activeSort = sort;
      _infinityMode = false;
      _pgInfDone = false;
      _pgInfLoading = false;
      _homeInfSeenIds = new Set();
      _nrInfinity = false;
      _nrRequestToken++;
      _nrLang = null;
      _catDef = null;
      _currentView = 'home';
      document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('heroSection').style.display = '';
      document.getElementById('sortBar').style.display = '';
      document.getElementById('langRowsSection').style.display = '';
      const bb = document.getElementById('nrBackBar');
      if (bb) bb.style.display = 'none';
      _pgPage = 1;
      loadPagedMovies();
      const section = document.getElementById('langRowsSection');
      if (section && section.innerHTML.trim() === '') buildLangRows();
    };
  });

  // Pagination buttons
  document.getElementById('pgPrev').onclick = () => {
    if (_pgPage > 1) { _pgPage--; loadPagedMovies(); }
  };
  document.getElementById('pgNext').onclick = () => {
    if (_pgPage < _pgTotalPages) { _pgPage++; loadPagedMovies(); }
  };

  const pgInfSwitch = document.getElementById('pgInfSwitch');
  if (pgInfSwitch) pgInfSwitch.onclick = () => enableInfinityMode();

  const loadMoreFallback = document.getElementById('loadMoreFallback');
  if (loadMoreFallback) {
    loadMoreFallback.onclick = () => {
      if (_currentView === 'catInfinity') {
        if (_loading || _done) return;
        loadMovies();
      } else if (_currentView === 'infinity') {
        if (_pgInfLoading || _pgInfDone) return;
        loadMoreFallback.classList.remove('visible');
        loadInfinityPage();
      }
    };
  }

  // Scroll sentinel observer
  const scrollObs = new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting) return;
    if (_currentView === 'nrInfinity' && _nrLang && _catDef?.type === 'nr' && _nrInfinity && !_nrLoading && !_nrDone) {
      loadNRMovies(); return;
    }
    if (_currentView === 'catInfinity' && _catDef && _catDef.type !== 'nr' && _catInfinity && !_loading && !_done) {
      loadMovies(); return;
    }
    if (_currentView === 'infinity' && _infinityMode && !_pgInfLoading && !_pgInfDone) {
      loadInfinityPage();
    }
  }, { rootMargin: '500px', threshold: 0.01 });
  scrollObs.observe(document.getElementById('loadSentinel'));

  // Popups setup
  document.querySelectorAll('.sort-opt').forEach(opt => {
    opt.onclick = () => {
      _popupSort = opt.dataset.val;
      document.querySelectorAll('.sort-opt').forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      const panel = document.getElementById('filterPanel');
      if (panel) {
        const isFilter = _popupSort === 'filter';
        panel.classList.toggle('visible', isFilter);
        if (isFilter) buildFilterPanel(_popupCat);
      }
    };
  });

  document.getElementById('sortConfirmBtn').onclick = () => {
    const cat = _popupCat, sort = _popupSort, fromMenu = _popupFromMenu;
    if (sort === 'filter') {
      // Apply pending filter and use 'recent' as base sort
      _catFilter = { ..._pendingFilter };
    } else {
      // Clear filters when switching to non-filter sort
      _catFilter = { year: null, rating: null, lang: null };
      _pendingFilter = { year: null, rating: null, lang: null };
    }
    closeSortPopup(false);
    if (cat) openCatPage(cat, sort === 'filter' ? 'recent' : sort, fromMenu);
  };

  document.getElementById('sortPopup').onclick = (e) => {
    if (e.target === document.getElementById('sortPopup')) closeSortPopup();
  };

  document.getElementById('newReleaseClose').onclick = closeNRPop;
  document.getElementById('newReleasePop').onclick = (e) => {
    if (e.target === document.getElementById('newReleasePop')) closeNRPop();
  };

  const headerSearchBtn = document.getElementById('headerSearchBtn');
  if (headerSearchBtn) headerSearchBtn.onclick = openSearchDrawer;

  // Infinity Logo Refresh Action
  document.querySelectorAll('.infinity-brand').forEach(brandBtn => {
    brandBtn.onclick = (e) => {
      e.stopPropagation();
      brandBtn.classList.remove('spinning');
      void brandBtn.offsetWidth;
      brandBtn.classList.add('spinning');
      setTimeout(() => brandBtn.classList.remove('spinning'), 700);
      
      // Full soft refresh to top of home
      if (_currentView !== 'home' || _activeCat || _nrInfinity || _infinityMode) {
        goHome('trending', false, 0);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        loadHero();
        resetAndLoad();
      }
    };
  });

  document.getElementById('menuBtn').onclick = openMenu;
  document.getElementById('menuClose').onclick = closeMenu;

  // Scroll to top — debounced for low-end smoothness
  const scrollTopBtn = document.getElementById('scrollTopBtn');
  if (scrollTopBtn) {
    let _scrollBtnRaf = null;
    window.addEventListener('scroll', () => {
      if (_scrollBtnRaf) return;
      _scrollBtnRaf = requestAnimationFrame(() => {
        _scrollBtnRaf = null;
        if (document.documentElement.scrollTop > 300) {
          scrollTopBtn.classList.add('visible');
        } else {
          scrollTopBtn.classList.remove('visible');
        }
      });
    }, { passive: true });
    scrollTopBtn.addEventListener('click', () => {
      // Visual feedback stays on the button only. Nothing is reloaded or rebuilt,
      // so the already-rendered cards remain in place and mobile devices stay light.
      scrollTopBtn.classList.remove('top-jump');
      void scrollTopBtn.offsetWidth;
      scrollTopBtn.classList.add('top-jump');
      window.setTimeout(() => scrollTopBtn.classList.remove('top-jump'), 380);
      window.scrollTo({ top: 0, behavior: _perfLite ? 'auto' : 'smooth' });
    });
  }

  // Back popup
  let backShown = false;
  document.getElementById('popupClose')?.addEventListener('click', () => {
    document.getElementById('backPopup').classList.remove('show');
    backShown = false;
    triggerAd();
  });
  document.getElementById('popupStay')?.addEventListener('click', () => {
    document.getElementById('backPopup').classList.remove('show');
    backShown = false;
  });

  // Defensive mobile scroll-lock watchdog. If an overlay was removed by
  // navigation/history without its close handler running, release the lock.
  let _scrollLockWatchdogTimer = null;
  const checkStaleScrollLock = () => {
    const overlayOpen = !!document.querySelector('#sortPopup.open, #newReleasePop.open, #pgMenu.open, #pgSearch.open');
    // FIX v3: Check BOTH count AND actual body styles — catches cases where
    // count reset to 0 but body is still fixed/hidden due to CSS class or rAF timing.
    const bodyLocked = document.body.classList.contains('body-scroll-locked')
      || document.body.style.position === 'fixed'
      || document.body.style.overflow === 'hidden';
    if (!overlayOpen && (_bodyScrollLockCount > 0 || bodyLocked)) {
      document.body.classList.remove('sort-popup-lock', 'body-scroll-locked');
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
      document.body.style.right = '';
      document.body.style.width = '';
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
      _bodyScrollLockCount = 0;
    }
  };
  _scrollLockWatchdogTimer = setInterval(checkStaleScrollLock, 1000);

  // History popstate
  window.addEventListener('popstate', e => {
    if (_restoringOverlayHistory) {
      _restoringOverlayHistory = false;
      return;
    }
    const currentUrlParams = new URLSearchParams(location.search);
    // ?w= is a continuation/lock tab and owns its own routing.
    // ?m= must NOT be ignored: it is also used when navigating between
    // Similar Movie detail pages, where Back needs to restore the parent.
    if (currentUrlParams.has('w')) return;

    // Overlays do not create history entries. If Android/browser Back is
    // pressed while one is open, close the overlay and restore the current
    // URL instead of routing Home or leaving the page. This removes another
    // common Back → frozen/incorrect-screen race.
    const overlay = document.querySelector('#sortPopup.open, #newReleasePop.open, #pgMenu.open, #pgSearch.open');
    if (overlay) {
      if (overlay.id === 'sortPopup') closeSortPopup(false);
      else if (overlay.id === 'newReleasePop') closeNRPop();
      else if (overlay.id === 'pgMenu') closeMenu();
      else if (overlay.id === 'pgSearch') closeSearchDrawer();
      forceUnlockBodyScroll();
      _restoringOverlayHistory = true;
      history.go(1);
      return;
    }

    if (_currentView === 'home') {
      history.go(1);
      if (!backShown) {
        backShown = true;
        document.getElementById('backPopup').classList.add('show');
      }
    } else if (_currentView === 'detail') {
      restoreDetailParent();
    } else if (_currentView === 'catInfinity' || _currentView === 'catPage') {
      if (_catFromMenu) {
        // Category was opened from Menu — go back to Home and reopen the Menu overlay
        _catFromMenu = false; // reset flag
        goHome(_homeReturnSort, true, _homeReturnScrollY);
        setTimeout(() => {
          const menu = document.getElementById('pgMenu');
          if (menu) {
            menu.classList.add('open');
            lockBodyScroll();
            buildMenuGrid();
          }
        }, 50);
      } else {
        _catFromMenu = false; // reset flag
        goHome(_homeReturnSort, true, _homeReturnScrollY);
      }
    } else if (_currentView === 'nrPage' || _currentView === 'nrInfinity') {
      const st = e.state || {};
      const retSort = st.returnSort || _nrReturnSort || 'trending';
      const retY = Number.isFinite(st.returnScrollY) ? st.returnScrollY : (_nrReturnScrollY || 0);
      goHome(retSort, true, retY);
    } else if (_currentView === 'infinity') {
      const st = e.state || {};
      goHome(_activeSort, true, Number.isFinite(st.homeScrollY) ? st.homeScrollY : (_homeReturnScrollY || 0));
    }
  });

  // Theme toggle
  const root = document.documentElement;
  const themeBtn = document.getElementById('themeToggle');
  const KEY = 'themePref';
  const ICON_SUN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`;
  const ICON_MOON = `<svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
  function getTheme() { return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
  function paintTheme(t) {
    if (!themeBtn) return;
    const iconSpan = document.getElementById('themeToggleIcon');
    const textSpan = document.getElementById('themeToggleText');
    if (iconSpan && textSpan) {
      iconSpan.innerHTML = t === 'light' ? ICON_MOON : ICON_SUN;
      textSpan.textContent = t === 'light' ? 'Dark' : 'Light';
    } else {
      themeBtn.innerHTML = t === 'light' ? ICON_MOON : ICON_SUN;
    }
  }
  paintTheme(getTheme());
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = getTheme() === 'light' ? 'dark' : 'light';
      if (next === 'light') root.setAttribute('data-theme', 'light');
      else root.removeAttribute('data-theme');
      try { localStorage.setItem(KEY, next); } catch (e) {}
      paintTheme(next);
    });
  }

  // Network Online / Offline Detection & Auto-Recovery
  initNetworkWatcher();

  // Routing
  if (wParam) {
    if (modeParam.indexOf('dlq-') === 0) {
      const dlqIdx = parseInt(modeParam.split('-')[1], 10);
      tmdb(`/movie/${wParam}`).then(md=>{
        // Match the original working HTML flow exactly: the download page
        // must finish rendering before the quality unlock modal is opened.
        // Otherwise the continuation tab can race the async TMDB/details
        // render and the server page/back flow becomes inconsistent.
        showDownloadPage(wParam,md).then(()=>{
          showDlModal(wParam,dlqIdx,md,(mId,qI,mData)=>openDownloadServerFlow(
            mId,qI,mData,
            ()=>showDownloadPage(mId,mData),
            ()=>goHome()
          ));
        });
      }).catch(()=>{
        showDownloadPage(wParam,null).then(()=>{
          showDlModal(wParam,dlqIdx,null,(mId,qI,mData)=>openDownloadServerFlow(
            mId,qI,mData,
            ()=>showDownloadPage(mId,mData),
            ()=>goHome()
          ));
        });
      });
    } else {
      initLockPage(wParam, modeParam);
    }
  } else if (mParam) {
    // Direct detail URL bootstrap. Build the history as:
    //   [previous page] -> [clean Home URL] -> [clean Detail URL]
    // Both Home and Detail intentionally use the same clean pathname.
    // Therefore Back returns to this site's Home instead of closing the tab,
    // while the visible address never keeps `?m=950028` (or any other id).
    // Do NOT show an empty Detail page before TMDB responds; that was the
    // source of the black/blank screen on slow phones or failed requests.
    _currentView = 'home';
    _detailMovie = null;
    _lastClickedMovieId = null;
    const cleanUrl = new URL(location.href);
    cleanUrl.searchParams.delete('m');
    cleanUrl.searchParams.delete('w');
    cleanUrl.searchParams.delete('mode');
    history.replaceState(
      { view: 'home', activeSort: 'trending', scrollY: 0, directDetailBootstrap: true },
      '',
      cleanUrl.toString()
    );

    tmdb(`/movie/${mParam}`)
      .then(m => {
        // A real Home entry is already behind this detail entry. Keep the
        // clean URL while showing the requested movie.
        openDetail(m, { directDetailCleanUrl: true });
        document.documentElement.classList.remove('direct-detail-pending');
        requestAnimationFrame(() => setTimeout(dismissSplashScreen, 80));
      })
      .catch(() => {
        // Never leave the user on a blank/black page if the direct movie
        // request fails. Fall back to the normal Home screen.
        _currentView = 'home';
        document.documentElement.classList.remove('direct-detail-pending');
        showPage('pgHome');
        loadHero();
        resetAndLoad();
        setTimeout(() => buildLangRows(), _perfLite ? 600 : 100);
      });
  } else {
    showPage('pgHome');
    loadHero();
    resetAndLoad();
    setTimeout(() => buildLangRows(), _perfLite ? 600 : 100);
  }

  // Smooth splash dismiss — low-end এ fast dismiss
  const splashEl = document.getElementById('infinitySplash');
  if (splashEl) {
    const directDetailPending = !!mParam;
    if (!directDetailPending) {
      splashEl.addEventListener('click', dismissSplashScreen, { once: true, passive: true });
      splashEl.addEventListener('touchstart', dismissSplashScreen, { once: true, passive: true });
      setTimeout(dismissSplashScreen, _perfLite ? 300 : 900);
    } else {
      // Keep the premium splash in place while the direct Details request is loading;
      // this prevents a brief Home/blank flash on slower devices. Safety timeout only.
      setTimeout(() => {
        if (document.documentElement.classList.contains('direct-detail-pending')) {
          document.documentElement.classList.remove('direct-detail-pending');
          dismissSplashScreen();
        }
      }, _perfLite ? 5000 : 8000);
    }
  }
}

// Global safety net
window.addEventListener('error', e => {
  try {
    if (typeof _loading !== 'undefined' && _loading) _loading = false;
    if (typeof _pgInfLoading !== 'undefined' && _pgInfLoading) _pgInfLoading = false;
  } catch (_e) {}
  console.error('Handled App Error:', e.error || e.message);
});

// Run app when DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
