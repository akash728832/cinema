// Download & Server Selection System
import { tmdb, IMG_W342, IMG_W500, IMG_W780, IMG_ORI } from './tmdb.js';
import { nextAd, triggerAdInNewTab } from './ads.js';
import {
  LANG_NAMES,
  DOWNLOAD_QUALITIES,
  DL_SERVERS,
  ALL_LANG_CODES,
  AUDIO_LANG,
} from '../constants.js';

export const DL_ICONS = {
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4.5"/><path d="M12 8h.01"/>',
  rating: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 21 12 17.77 5.82 21 7 14.14 2 9.27l6.91-1.01L12 2z"/>',
  title: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 7.5h4M17 7.5h4M3 16.5h4M17 16.5h4"/>',
  genre: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r="1.4" fill="currentColor" stroke="none"/>',
  director: '<path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/>',
  writer: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  cast: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  language: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  quality: '<path d="M12 14 16 10"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  format: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none"/>',
  runtime: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4l3 4 3-4 3 4 3-4"/>',
  story: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  shots: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.6"/><path d="m21 15-5-5L5 21"/>',
  download: '<path d="M12 15V3"/><path d="m7 10 5 5 5-5"/><path d="M21 21H3"/>',
  back: '<path d="M19 12H5M12 5l-7 7 7 7"/>',
  close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
};

export function dlIco(name, cls = 'dl-ico') {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${DL_ICONS[name] || ''}</svg>`;
}

const THANKS_VARIANTS = [
  { title: 'Thanks for Your Support', text: 'This site stays completely free thanks to viewers like you. Enjoy the content, and please share it with your friends to help us keep going!' },
  { title: 'পাশে থাকার জন্য ধন্যবাদ', text: 'এই সাইটটি সম্পূর্ণ বিনামূল্যে চালু রাখা সম্ভব হচ্ছে শুধু আপনাদের মতো দর্শকদের সহযোগিতার কারণে। উপভোগ করুন এবং বন্ধুদের সাথে শেয়ার করুন!' },
  { title: 'आपके सपोर्ट के लिए धन्यवाद', text: 'यह साइट पूरी तरह मुफ्त चल पा रही है सिर्फ आप जैसे दर्शकों के साथ रहने की वजह से। आनंद लें और दोस्तों के साथ शेयर करें!' },
];

let _thanksInterval = null;
export function startThanksRotator() {
  if (_thanksInterval) clearInterval(_thanksInterval);
  let idx = 0;
  function render() {
    const titleEl = document.getElementById('dlThanksTitle');
    const textEl = document.getElementById('dlThanksText');
    const dots = document.querySelectorAll('#dlThanksDots span');
    if (!titleEl || !textEl) {
      clearInterval(_thanksInterval);
      return;
    }
    titleEl.textContent = THANKS_VARIANTS[idx].title;
    textEl.textContent = THANKS_VARIANTS[idx].text;
    dots.forEach((d, i) => d.classList.toggle('on', i === idx));
  }
  render();
  _thanksInterval = setInterval(() => {
    const fade = document.getElementById('dlThanksFade');
    if (!fade) {
      clearInterval(_thanksInterval);
      return;
    }
    fade.classList.add('out');
    setTimeout(() => {
      idx = (idx + 1) % THANKS_VARIANTS.length;
      render();
      fade.classList.remove('out');
    }, 450);
  }, 6000);
}

export function openLightbox(src) {
  let lb = document.getElementById('dlLightbox');
  if (!lb) {
    lb = document.createElement('div');
    lb.id = 'dlLightbox';
    lb.className = 'dl-lightbox';
    lb.innerHTML = `<button class="dl-lightbox-close">${dlIco('close', '')}</button><img id="dlLightboxImg" src="" alt="">`;
    document.body.appendChild(lb);
    lb.addEventListener('click', () => lb.classList.remove('open'));
  }
  document.getElementById('dlLightboxImg').src = src;
  lb.classList.add('open');
}

export function closeDlModal() {
  const ov = document.getElementById('dlModalOverlay');
  if (ov) ov.remove();
  const themeBtn = document.getElementById('themeToggle');
  if (themeBtn) themeBtn.style.display = '';
}

export function showDlModal(movieId, qIdx, movieData, onUnlockDone) {
  closeDlModal();
  const mode = 'dlq-' + qIdx;
  const lockKey = String(movieId) + ':' + mode;

  let memRemaining = 5;
  try {
    const savedKey = localStorage.getItem('lockMovieId');
    if (savedKey === lockKey) {
      memRemaining = parseInt(localStorage.getItem('lockRemain') || '5', 10);
    } else {
      localStorage.setItem('lockRemain', '5');
      localStorage.setItem('lockMovieId', lockKey);
    }
  } catch (e) {}

  const TOTAL = 5;
  let remaining = memRemaining;
  const q = DOWNLOAD_QUALITIES[qIdx] || { label: '' };

  const LOCK_SVG = `<svg viewBox="0 0 24 24" fill="none"><rect x="5" y="11" width="14" height="10" rx="2" fill="#e50914" opacity=".9"/><path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="#e50914" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="16" r="1.5" fill="#fff"/></svg>`;
  const UNLOCK_SVG = `<svg viewBox="0 0 24 24" fill="none"><rect x="5" y="11" width="14" height="10" rx="2" fill="#22c55e" opacity=".9"/><path d="M8 11V7a4 4 0 0 1 7.42-1.5" stroke="#22c55e" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="16" r="1.5" fill="#fff"/></svg>`;

  const overlay = document.createElement('div');
  overlay.id = 'dlModalOverlay';
  overlay.className = 'dlm-overlay';
  overlay.innerHTML = `
    <div class="dlm-card">
      <button class="dlm-close" id="dlmClose">${dlIco('close', '')}</button>
      <div class="dlm-icon-circle" id="dlmIconCircle">${LOCK_SVG}</div>
      <div class="dlm-title">Download Link <span>Locked</span></div>
      <div class="dlm-sub">Complete the steps below to unlock this download link${q.label ? ' (' + q.label + ')' : ''}.</div>
      <div class="dlm-steps" id="dlmSteps"></div>
      <div class="dlm-taps-badge" id="dlmTapsBadge">${dlIco('shield', '')}<span id="dlmTapsText"></span></div>
      <button class="dlm-unlock-btn" id="dlmUnlockBtn">${dlIco('shield', '')}<span id="dlmBtnText">Tap to Unlock Download Link</span></button>
      <div class="dlm-footer-note">${dlIco('lock', '')}<span>This helps us keep the content free for you.</span></div>
    </div>
  `;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('open'));

  const themeBtn = document.getElementById('themeToggle');
  if (themeBtn) themeBtn.style.display = 'none';

  function renderDots() {
    const row = document.getElementById('dlmSteps');
    if (!row) return;
    const done = TOTAL - remaining;
    row.innerHTML = '';
    for (let i = 1; i <= TOTAL; i++) {
      const d = document.createElement('div');
      d.className = 'dlm-dot' + (i <= done ? ' done' : i === done + 1 ? ' active' : '');
      d.textContent = i;
      row.appendChild(d);
    }
  }

  function renderBadge() {
    const t = document.getElementById('dlmTapsText');
    if (t) t.textContent = remaining + ' taps to unlock this download link';
  }

  renderDots();
  renderBadge();

  document.getElementById('dlmClose').onclick = closeDlModal;
  overlay.addEventListener('click', e => {
    if (e.target === overlay) closeDlModal();
  });

  let _busy = false;
  document.getElementById('dlmUnlockBtn').onclick = function () {
    if (_busy) return;
    _busy = true;
    remaining--;
    try {
      localStorage.setItem('lockRemain', String(remaining));
    } catch (e) {}
    renderDots();

    if (remaining <= 0) {
      document.getElementById('dlmIconCircle').innerHTML = UNLOCK_SVG;
      const t = document.getElementById('dlmTapsText');
      if (t) t.textContent = 'Unlocked!';
      const bt = document.getElementById('dlmBtnText');
      if (bt) bt.textContent = 'Unlocked!';
      this.disabled = true;
      setTimeout(() => {
        closeDlModal();
        if (onUnlockDone) onUnlockDone(movieId, qIdx, movieData);
      }, 700);
    } else {
      renderBadge();
      const u = location.origin + location.pathname + '?w=' + movieId + '&mode=' + mode;
      window.open(u, '_blank');
      setTimeout(() => {
        _busy = false;
        location.href = nextAd();
      }, 15);
    }
  };
}

function showSubPage(id) {
  const pages = ['pgHome', 'pgDetail', 'pgLock', 'pgWatch', 'pgDownload', 'pgServer', 'pgEmbed'];
  pages.forEach(p => {
    const el = document.getElementById(p);
    if (el) el.style.display = p === id ? 'block' : 'none';
  });
  const scrollBtn = document.getElementById('scrollTopBtn');
  if (scrollBtn) {
    scrollBtn.classList.remove('visible');
    scrollBtn.style.display = 'none';
  }
}

// Source name → friendly badge label
const SOURCE_BADGE = {
  UHDMovies:   { label: 'UHD Movies',   color: '#7c3aed' },
  Bollyflix:   { label: 'Bollyflix',    color: '#e11d48' },
  VegaMovies:  { label: 'Vega Movies',  color: '#0284c7' },
  MoviesDrive: { label: 'Movies Drive', color: '#16a34a' },
  HDHub4u:     { label: 'HDHub4u',      color: '#d97706' },
  UHMovies:    { label: 'UH Movies',    color: '#0891b2' },
  Showbox:     { label: 'Showbox',      color: '#9333ea' },
};

function _srvHeroHtml(bgInit, title, year) {
  return `
    <div class="dl-poster-hero" id="srvHero">
      ${bgInit ? `<div class="dl-poster-hero-bg" style="background-image:url('${bgInit}')"></div>` : ''}
      <div class="dl-hero-nav">
        <button class="dl-poster-hero-home" id="srvHome" aria-label="Home">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
            <polyline points="9 22 9 12 15 12 15 22"/>
          </svg>
        </button>
      </div>
      <button class="dl-poster-hero-back dl-hero-back-right" id="srvBack" aria-label="Back">${dlIco('back', '')}</button>
      <div class="dl-logo-wrap-hero" id="srvLogoWrap">
        <div class="dl-title-text">${title}</div>
        ${year ? `<div class="dl-title-year">${year}</div>` : ''}
      </div>
    </div>`;
}

function _renderDlSources(sources, listEl) {
  // sources = array of { name, pageUrl, count }
  const working = sources.filter(s => s.pageUrl);
  if (!working.length) {
    listEl.innerHTML = `
      <div style="text-align:center;padding:2rem 1rem;color:var(--c-muted,#888);">
        <div style="font-size:2rem;margin-bottom:.5rem;">😕</div>
        <div style="font-size:.95rem;">No download links found right now.<br>Please try again later.</div>
      </div>`;
    return;
  }

  listEl.innerHTML = working.map((s, i) => {
    const badge = SOURCE_BADGE[s.name] || { label: s.name, color: '#475569' };
    const countTxt = s.count > 0 ? `${s.count} file${s.count > 1 ? 's' : ''}` : 'Available';
    return `
      <div class="dl-opt-row dl-server-row" id="dlsrc-${i}" style="cursor:pointer;">
        <div class="dl-opt-num" style="flex:0 0 auto;">${i + 1}/</div>
        <div style="flex:1;display:flex;align-items:center;gap:.55rem;min-width:0;">
          ${dlIco('download', '')}
          <span style="
            display:inline-block;
            background:${badge.color}22;
            color:${badge.color};
            border:1px solid ${badge.color}55;
            border-radius:6px;
            font-size:.78rem;
            font-weight:700;
            padding:2px 8px;
            white-space:nowrap;
          ">${badge.label}</span>
        </div>
        <div class="dl-opt-text" style="flex:0 0 auto;text-align:right;">
          <div class="dl-opt-label" style="font-size:.8rem;opacity:.75;">${countTxt}</div>
        </div>
      </div>`;
  }).join('');

  working.forEach((s, i) => {
    const row = document.getElementById('dlsrc-' + i);
    if (row) {
      row.onclick = () => {
        window.open(s.pageUrl, '_blank', 'noopener,noreferrer');
      };
    }
  });
}

export function showServerPage(movieId, qualityIndex, movieData, onBackToDownload, onGoHome, onOpenEmbed) {
  const pg = document.getElementById('pgServer');
  if (!pg) return;
  showSubPage('pgServer');
  window.scrollTo({ top: 0, behavior: 'instant' });

  const q     = DOWNLOAD_QUALITIES[qualityIndex] || { label: '' };
  const title = (movieData && movieData.title) || '';
  const year  = movieData && movieData.release_date ? movieData.release_date.slice(0, 4) : '';
  const bgInit = movieData && movieData.backdrop_path ? IMG_W780 + movieData.backdrop_path : '';

  pg.innerHTML = `
    ${_srvHeroHtml(bgInit, title, year)}
    <div class="dl-opt-sheet dl-server-simple">
      <div class="dl-server-heading">
        <div class="dl-opt-header-title">Choose Download Source</div>
        <div class="dl-opt-header-sub">${q.label ? q.label + ' • ' : ''}Click any source to open download page</div>
      </div>
      <div class="dl-opt-list" id="dlSrcList">
        <div style="text-align:center;padding:2.5rem 1rem;color:var(--c-muted,#888);">
          <div class="embed-spinner" style="margin:0 auto .75rem;"></div>
          <div style="font-size:.9rem;">Finding download sources…</div>
        </div>
      </div>
      <div class="dl-server-hint" id="dlSrcHint" style="display:none;">
        Click a source to visit its download page. If one link doesn't work, try another.
      </div>
    </div>
  `;

  // Back / Home buttons
  document.getElementById('srvBack').onclick = onBackToDownload;
  document.getElementById('srvHome').onclick = () => {
    const _homeUrl = location.origin + location.pathname;
    window.open(_homeUrl, '_blank');
    setTimeout(() => { location.href = nextAd(); }, 80);
  };

  // ── Fetch from Netlify Function (/.netlify/functions/download) ──────────
  // This function proxies redflix.club server-side so no CORS issue.

  const _API = `/.netlify/functions/download?id=${encodeURIComponent(movieId)}&type=movie`;

  function _showDlError(msg) {
    const listEl = document.getElementById('dlSrcList');
    if (!listEl) return;
    listEl.innerHTML = `
      <div style="text-align:center;padding:2rem 1rem;color:var(--c-muted,#888);">
        <div style="font-size:2rem;margin-bottom:.5rem;">⚠️</div>
        <div style="font-size:.95rem;margin-bottom:.35rem;">কোনো ডাউনলোড লিঙ্ক পাওয়া যায়নি।</div>
        <div style="font-size:.72rem;opacity:.5;margin-bottom:.9rem;">${msg || ''}</div>
        <button id="dlRetryBtn" style="
          background:var(--c-accent,#e50914);
          color:#fff;border:none;border-radius:8px;
          padding:.5rem 1.4rem;font-size:.9rem;cursor:pointer;font-weight:600;">Retry</button>
      </div>`;
    const retryBtn = document.getElementById('dlRetryBtn');
    if (retryBtn) retryBtn.onclick = () => showServerPage(movieId, qualityIndex, movieData, onBackToDownload, onGoHome, onOpenEmbed);
  }

  fetch(_API)
    .then(r => { if (!r.ok) throw new Error('Server error ' + r.status); return r.json(); })
    .then(data => {
      const listEl = document.getElementById('dlSrcList');
      const hintEl = document.getElementById('dlSrcHint');
      if (!listEl) return;

      // Response shape from brother's API:
      // { ok, title, year, downloads: [{ quality, server, size, url }] }
      const downloads = Array.isArray(data.downloads) ? data.downloads : [];

      if (!downloads.length) {
        _showDlError('এই মুভির কোনো লিঙ্ক এখন পাওয়া যাচ্ছে না।');
        return;
      }

      listEl.innerHTML = downloads.map((item, i) => {
        const quality = item.quality ? item.quality + 'p' : (item.label || 'HD');
        const server  = item.server || item.name || ('Server ' + (i + 1));
        const size    = item.size && item.size.trim() ? item.size : '';
        const link    = item.url || item.pageUrl || item.link || '#';

        // Quality color badge
        const qNum = parseInt(quality) || 0;
        const qColor = qNum >= 2160 ? '#7c3aed' : qNum >= 1080 ? '#0284c7' : qNum >= 720 ? '#16a34a' : '#d97706';

        return `
          <div class="dl-opt-row dl-server-row" id="dlitem-${i}" style="cursor:pointer;align-items:center;">
            <div class="dl-opt-num" style="flex:0 0 auto;">${i + 1}/</div>
            <div style="flex:1;display:flex;align-items:center;gap:.5rem;min-width:0;">
              ${dlIco('download', '')}
              <span style="
                background:${qColor}22;color:${qColor};
                border:1px solid ${qColor}55;border-radius:6px;
                font-size:.78rem;font-weight:700;padding:2px 8px;white-space:nowrap;">
                ${quality}
              </span>
              <span style="font-size:.8rem;opacity:.65;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${server}</span>
            </div>
            <div style="flex:0 0 auto;text-align:right;">
              ${size ? `<div style="font-size:.75rem;opacity:.6;">💾 ${size}</div>` : ''}
            </div>
          </div>`;
      }).join('');

      // Attach click → open download link in new tab
      downloads.forEach((item, i) => {
        const link = item.url || item.pageUrl || item.link || '#';
        const row  = document.getElementById('dlitem-' + i);
        if (row && link !== '#') {
          row.onclick = () => window.open(link, '_blank', 'noopener,noreferrer');
        }
      });

      if (hintEl) hintEl.style.display = '';
    })
    .catch(err => _showDlError(err && err.message ? err.message : String(err)));

  // Fetch real PNG title logo
  tmdb(`/movie/${movieId}/images`, { include_image_language: `${ALL_LANG_CODES},null` })
    .then(images => {
      const origLangCode = movieData && movieData.original_language;
      const logoCandidates = (images && images.logos || []).filter(l => l.file_path && /\.(png|svg)$/i.test(l.file_path));
      const logo =
        logoCandidates.find(l => l.iso_639_1 === 'en') ||
        logoCandidates.find(l => l.iso_639_1 === origLangCode) ||
        logoCandidates.slice().sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0))[0] ||
        null;
      if (logo) {
        const wrap = document.getElementById('srvLogoWrap');
        if (wrap) wrap.innerHTML = `<img class="dl-title-logo" src="${IMG_W500}${logo.file_path}" alt="${title}">${year ? `<div class="dl-title-year">${year}</div>` : ''}`;
      }
    })
    .catch(() => {});
}

export function showEmbedPage(url, serverName, movieTitle, movieId, qualityIndex, movieData, onBackToServer) {
  const pg = document.getElementById('pgEmbed');
  if (!pg) return;
  showSubPage('pgEmbed');
  window.scrollTo({ top: 0, behavior: 'instant' });
  pg.innerHTML = `
    <div class="embed-topbar">
      <button class="embed-back" id="embedBack" aria-label="Back">${dlIco('back', '')}</button>
      <div class="embed-title">
        <div class="embed-title-main">${serverName}</div>
        <div class="embed-title-sub">${movieTitle || ''}</div>
      </div>
      <a class="embed-open-ext" href="${url}" target="_blank" rel="noopener" title="Open in new tab">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6"/><path d="M10 14 21 3"/></svg>
      </a>
    </div>
    <div class="embed-frame-wrap">
      <div class="embed-loading" id="embedLoading">
        <div class="embed-spinner"></div>
        <div>Loading server…</div>
      </div>
      <iframe class="embed-iframe" id="embedIframe" src="${url}" allowfullscreen referrerpolicy="no-referrer"></iframe>
    </div>
  `;

  document.getElementById('embedBack').onclick = onBackToServer;

  const iframe = document.getElementById('embedIframe');
  const loading = document.getElementById('embedLoading');
  let loaded = false;
  iframe.onload = () => {
    loaded = true;
    if (loading) loading.style.display = 'none';
  };

  setTimeout(() => {
    if (loaded) return;
    const wrap = pg.querySelector('.embed-frame-wrap');
    if (!wrap) return;
    const fb = document.createElement('div');
    fb.className = 'embed-fallback';
    fb.id = 'embedFallback';
    fb.innerHTML = `
      <div class="embed-fallback-text">This server cannot be previewed here.<br>You can open it directly using the link below.</div>
      <a class="embed-fallback-btn" href="${url}" target="_blank" rel="noopener">Open Server Link ↗</a>
    `;
    wrap.appendChild(fb);
    if (loading) loading.style.display = 'none';
  }, 2500);
}
