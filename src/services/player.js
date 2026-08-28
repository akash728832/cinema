// Player System & 13 Servers Management
import { SERVERS } from '../constants.js';
import { triggerAdOpenUrl } from './ads.js';

export const NOTICE_LANGS = ['en', 'bn', 'hi'];
export const NOTICE_I18N = {
  server: {
    en: "If a server doesn't play the movie, try another server below.",
    bn: 'কোনো সার্ভারে মুভি না চললে নিচের অন্য সব সার্ভার ট্রাই করুন।',
    hi: 'अगर किसी सर्वर पर मूवी न चले, तो नीचे दिए गए अन्य सर्वर आज़माएं।',
  },
  ads: {
    en: {
      title: 'Important Notice',
      body: 'While the video is playing, tapping <b>Play/Pause</b> or tapping the player may redirect you to an ad link.<br><br>If this happens, press your phone\'s <b>Back button</b> to return — the video will start playing again.<br><br><b>Server 1</b> to <b>Server 7</b> support multiple languages <span style="white-space:nowrap">(multi-language audio)</span>.',
    },
    bn: {
      title: 'জরুরি নোটিশ',
      body: 'ভিডিও চলার সময় <b>Play/Pause</b> করতে বা player-এ ট্যাপ করলে বিজ্ঞাপনের লিঙ্কে চলে যেতে পারে।<br><br>এরকম হলে <b>ফোনের Back বাটন</b> চেপে ফিরে আসুন — ভিডিও আবার চলতে শুরু করবে।<br><br><b>Server 1</b> থেকে <b>Server 7</b> পর্যন্ত একাধিক ভাষা <span style="white-space:nowrap">(মাল্টি-ল্যাঙ্গুয়েজ)</span> সাপোর্ট করে।',
    },
    hi: {
      title: 'ज़रूरी सूचना',
      body: 'वीडियो चलते समय <b>Play/Pause</b> करने या प्लेयर पर टैप करने से आप विज्ञापन लिंक पर जा सकते हैं।<br><br>ऐसा होने पर फ़ोन का <b>Back बटन</b> दबाकर वापस आएं — वीडियो फिर से चलने लगेगी।<br><br><b>Server 1</b> से <b>Server 7</b> तक कई भाषाओं का <span style="white-space:nowrap">(मल्टी-लैंग्वेज)</span> सपोर्ट है।',
    },
  },
};

let _noticeRotateTimer = null;
let _noticeLangIdx = 0;

export function applyNoticeLang() {
  const lang = NOTICE_LANGS[_noticeLangIdx];
  const sTxt = document.getElementById('serverNoteText');
  if (sTxt) sTxt.textContent = NOTICE_I18N.server[lang];
  const aTitle = document.getElementById('adsNoticeTitle');
  const aBody = document.getElementById('adsNoticeText');
  if (aTitle) aTitle.textContent = NOTICE_I18N.ads[lang].title;
  if (aBody) aBody.innerHTML = NOTICE_I18N.ads[lang].body;
}

export function startNoticeRotation() {
  stopNoticeRotation();
  _noticeLangIdx = 0;
  applyNoticeLang();
  _noticeRotateTimer = setInterval(() => {
    _noticeLangIdx = (_noticeLangIdx + 1) % NOTICE_LANGS.length;
    applyNoticeLang();
  }, 15000);
}

export function stopNoticeRotation() {
  if (_noticeRotateTimer) {
    clearInterval(_noticeRotateTimer);
    _noticeRotateTimer = null;
  }
}

export function setupWatchPlayer(movieId, movieData, onBack, onDownload) {
  const pg = document.getElementById('pgWatch');
  let activeSrv = 0;
  let previousSrv = 0;
  let pvrFullscreen = false;
  const buildSrcUrl = idx => SERVERS[idx].build(String(movieId));

  pg.innerHTML = `
    <div class="watch-header">
      <button class="back-btn" id="watchBack" style="flex-shrink:0" aria-label="Home"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg></button>
      <button class="rotate-btn" id="rotateBtn" title="Landscape mode" aria-label="Rotate player">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2v6h-6"/><path d="M21 8c-1.5-4-6-6.5-10-5S3.5 10 5 14"/><rect x="2" y="14" width="10" height="8" rx="1.5"/></svg>
      </button>
    </div>
    <button class="pvr-site-back" id="pvrSiteBack" aria-label="Back to previous server" title="Back">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>
    </button>
    <button class="pvr-rotate-btn" id="pvrRotateBtn" aria-label="Rotate player" title="Rotate player">
      <svg id="pvrRotateIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2v6h-6"/><path d="M21 8c-1.5-4-6-6.5-10-5S3.5 10 5 14"/><rect x="2" y="14" width="10" height="8" rx="1.5"/></svg>
    </button>
    <div class="player-wrap" id="playerWrap">
      <div class="player-loading" id="pLoading">
        <svg viewBox="0 0 24 24" fill="none" stroke="rgba(229,9,20,0.6)" stroke-width="2" width="36" height="36"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
        <span>Loading...</span>
      </div>
      <div class="player-external" id="pExternal" style="display:none"></div>
      <div class="pvr-back-cover" id="pvrBackCover" aria-hidden="true"></div>
      <iframe id="playerFrame" src="${buildSrcUrl(0)}" ${SERVERS[0].sandbox ? `sandbox="${SERVERS[0].sandbox}"` : ''} allow="autoplay; fullscreen; picture-in-picture; encrypted-media; gyroscope; accelerometer; display-capture" allowfullscreen></iframe>
    </div>
    <div class="server-note" id="serverNote">
      <button class="notice-close" id="serverNoteClose" aria-label="Close">&times;</button>
      <span class="note-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg></span>
      <span id="serverNoteText">If a server doesn't play the movie, try another server below.</span>
    </div>
    <div class="server-nav-outer">
      <button class="srv-nav-btn srv-prev" id="srvPrev" aria-label="Previous servers" title="Previous servers">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><polyline points="15 18 9 12 15 6"/></svg>
      </button>
      <div class="server-bar-wrap">
        <div class="server-bar" id="srvBar">
          ${SERVERS.map((s, i) => `<button class="srv-btn${i === 0 ? ' active' : ''}" data-srv="${i}">${s.name}</button>`).join('')}
        </div>
      </div>
      <button class="srv-nav-btn srv-next" id="srvNext" aria-label="Next servers" title="Next servers">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><polyline points="9 18 15 12 9 6"/></svg>
      </button>
    </div>
    <div class="ads-notice collapsed" id="adsNotice">
      <button class="notice-close" id="adsNoticeClose" aria-label="Close">&times;</button>
      <div class="ads-notice-icon" id="adsNoticeIcon" role="button" tabindex="0" aria-label="Important Notice"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M12 10.5v5"/><path d="M12 7.5h.01"/></svg></div>
      <div class="ads-notice-body">
        <div class="ads-notice-title" id="adsNoticeTitle">Important Notice</div>
        <div class="ads-notice-text" id="adsNoticeText">While the video is playing, tapping <b>Play/Pause</b> or tapping the player may redirect you to an ad link.<br><br>If this happens, press your phone's <b>Back button</b> to return — the video will start playing again.<br><br><b>Server 1</b> to <b>Server 7</b> support multiple languages <span style="white-space:nowrap">(multi-language audio)</span>.</div>
      </div>
    </div>
    <div class="download-btn-wrap">
      <button class="download-btn" id="watchDownloadBtn">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/></svg>
        Download
      </button>
    </div>
  `;

  startNoticeRotation();

  // Auto-expand ads notice for 5s then collapse
  setTimeout(() => {
    const _adsN = document.getElementById('adsNotice');
    if (_adsN && _adsN.classList.contains('collapsed')) {
      _adsN.classList.remove('collapsed');
      setTimeout(() => { _adsN.classList.add('collapsed'); }, 5000);
    }
  }, 800);

  const frame = document.getElementById('playerFrame');
  const loading = document.getElementById('pLoading');
  const extBox = document.getElementById('pExternal');
  const pvrBackCover = document.getElementById('pvrBackCover');
  const pvrSiteBack = document.getElementById('pvrSiteBack');
  const pvrRotateBtn = document.getElementById('pvrRotateBtn');

  frame.onload = () => {
    if (loading) loading.style.display = 'none';
    clearTimeout(window._lf);
  };
  window._lf = setTimeout(() => {
    if (loading) loading.style.display = 'none';
  }, 12000);

  let pvrOrientationLocked = false;
  let pvrCssRotated = false;

  function setPvrRotateIcon(rotated) {
    if (!pvrRotateBtn) return;
    pvrRotateBtn.innerHTML = rotated
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v6h6"/><path d="M3 8c1.5-4 6-5 10-5s7.5 4 6 11"/><rect x="12" y="14" width="10" height="8" rx="1.5"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2v6h-6"/><path d="M21 8c-1.5-4-6-6.5-10-5S3.5 10 5 14"/><rect x="2" y="14" width="10" height="8" rx="1.5"/></svg>';
  }

  async function setPvrCssRotate(on) {
    const pgNow = document.getElementById('pgWatch');
    if (!pgNow || !frame) return;

    if (on) {
      try {
        if (document.fullscreenElement !== frame && frame.requestFullscreen) {
          await frame.requestFullscreen();
        }
        if (screen.orientation && screen.orientation.lock) {
          await screen.orientation.lock('landscape');
          pvrOrientationLocked = true;
          pvrCssRotated = false;
          pgNow.classList.remove('pvr-css-rotated');
          setPvrRotateIcon(true);
          return;
        }
      } catch (err) {}

      pvrCssRotated = true;
      pgNow.classList.add('pvr-css-rotated');
      setPvrRotateIcon(true);
    } else {
      try {
        if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
      } catch (e) {}
      pvrOrientationLocked = false;
      pvrCssRotated = false;
      pgNow.classList.remove('pvr-css-rotated');
      if (document.fullscreenElement === frame && document.exitFullscreen) {
        try { await document.exitFullscreen(); } catch (e) {}
      }
      setPvrRotateIcon(false);
    }
  }

  function enterPvrFullscreen() {
    pvrFullscreen = true;
    const pgNow = document.getElementById('pgWatch');
    if (pgNow) pgNow.classList.add('pvr-fullscreen-mode');
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    if (pvrSiteBack) pvrSiteBack.style.display = 'flex';
    if (pvrRotateBtn) pvrRotateBtn.style.display = 'flex';
    if (pvrBackCover) pvrBackCover.classList.add('show');
    setPvrCssRotate(false);
    pvrOrientationLocked = false;
  }

  function exitPvrFullscreen(toServer = previousSrv) {
    pvrFullscreen = false;
    try {
      if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
    } catch (e) {}
    pvrOrientationLocked = false;
    const pgNow = document.getElementById('pgWatch');
    if (pgNow) pgNow.classList.remove('pvr-fullscreen-mode', 'pvr-css-rotated');
    pvrCssRotated = false;
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    if (pvrSiteBack) pvrSiteBack.style.display = 'none';
    if (pvrRotateBtn) pvrRotateBtn.style.display = 'none';
    if (pvrBackCover) pvrBackCover.classList.remove('show');
    activeSrv = toServer;
    document.querySelectorAll('.srv-btn').forEach((b, i) => b.classList.toggle('active', i === toServer));
    applyServer(toServer);
  }

  function applyServer(idx) {
    const s = SERVERS[idx];
    const url = buildSrcUrl(idx);
    if (extBox) extBox.style.display = 'none';
    if (loading) loading.style.display = 'flex';
    if (s.sandbox) {
      frame.setAttribute('sandbox', s.sandbox);
    } else {
      frame.removeAttribute('sandbox');
    }
    if (pvrBackCover) pvrBackCover.classList.toggle('show', idx === 2);
    frame.src = url;
    clearTimeout(window._lf);
    window._lf = setTimeout(() => {
      if (loading) loading.style.display = 'none';
    }, 12000);
  }

  let _rotated = false;
  const rotBtn = document.getElementById('rotateBtn');
  const ROT_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2v6h-6"/><path d="M21 8c-1.5-4-6-6.5-10-5S3.5 10 5 14"/><rect x="2" y="14" width="10" height="8" rx="1.5"/></svg>`;
  const UNROT_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v6h6"/><path d="M3 8c1.5-4 6-6.5 10-5s7.5 7 6 11"/><rect x="12" y="14" width="10" height="8" rx="1.5"/></svg>`;

  function cssRotate(on) {
    const wrap = document.getElementById('playerWrap');
    if (!wrap) return;
    if (on) {
      const W = window.innerWidth, H = window.innerHeight;
      if (W >= H) {
        _rotated = true;
        rotBtn.classList.add('rotated');
        rotBtn.innerHTML = UNROT_SVG;
        return;
      }
      const lW = H, lH = H * 0.5625;
      wrap.style.cssText = `position:relative;padding-bottom:0;width:${lW}px;height:${lH}px;transform:rotate(90deg) translateY(-100%);transform-origin:top left;margin-bottom:${lW - lH}px`;
      _rotated = true;
      rotBtn.classList.add('rotated');
      rotBtn.innerHTML = UNROT_SVG;
    } else {
      wrap.style.cssText = '';
      _rotated = false;
      rotBtn.classList.remove('rotated');
      rotBtn.innerHTML = ROT_SVG;
    }
  }

  function applyLandscape() {
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock('landscape').then(() => {
        _rotated = true;
        rotBtn.classList.add('rotated');
        rotBtn.innerHTML = UNROT_SVG;
      }).catch(() => cssRotate(true));
    } else {
      cssRotate(true);
    }
  }

  function removeLandscape() {
    try {
      if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
    } catch (e) {}
    cssRotate(false);
  }

  rotBtn.addEventListener('click', () => {
    if (_rotated) removeLandscape();
    else applyLandscape();
  });

  if (pvrRotateBtn) {
    pvrRotateBtn.addEventListener('click', async e => {
      e.preventDefault();
      e.stopPropagation();
      if (!pvrFullscreen) return;
      await setPvrCssRotate(!(pvrCssRotated || pvrOrientationLocked));
    });
  }

  document.getElementById('srvBar').addEventListener('click', e => {
    const btn = e.target.closest('.srv-btn');
    if (!btn) return;
    const idx = +btn.dataset.srv;
    if (idx === activeSrv) return;

    if (idx === 2) {
      previousSrv = activeSrv;
      if (_rotated) removeLandscape();
      activeSrv = idx;
      document.querySelectorAll('.srv-btn').forEach((b, i) => b.classList.toggle('active', i === idx));
      applyServer(idx);
      enterPvrFullscreen();
      return;
    }

    activeSrv = idx;
    document.querySelectorAll('.srv-btn').forEach((b, i) => b.classList.toggle('active', i === idx));
    if (_rotated) cssRotate(false);
    applyServer(idx);
    // Scroll active button into view in horizontal server bar
    setTimeout(() => { btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); }, 50);
    updateSrvNavBtns();
  });

  // Server nav arrow buttons
  const srvBar = document.getElementById('srvBar');
  const srvPrevBtn = document.getElementById('srvPrev');
  const srvNextBtn = document.getElementById('srvNext');
  const SCROLL_STEP = 220;

  function updateSrvNavBtns() {
    if (!srvBar || !srvPrevBtn || !srvNextBtn) return;
    const atStart = srvBar.scrollLeft <= 4;
    const atEnd = srvBar.scrollLeft + srvBar.clientWidth >= srvBar.scrollWidth - 4;
    srvPrevBtn.classList.toggle('srv-nav-hidden', atStart);
    srvNextBtn.classList.toggle('srv-nav-hidden', atEnd);
  }

  if (srvPrevBtn) {
    srvPrevBtn.addEventListener('click', () => {
      if (srvBar) { srvBar.scrollBy({ left: -SCROLL_STEP, behavior: 'smooth' }); }
      setTimeout(updateSrvNavBtns, 350);
    });
  }
  if (srvNextBtn) {
    srvNextBtn.addEventListener('click', () => {
      if (srvBar) { srvBar.scrollBy({ left: SCROLL_STEP, behavior: 'smooth' }); }
      setTimeout(updateSrvNavBtns, 350);
    });
  }
  if (srvBar) {
    srvBar.addEventListener('scroll', updateSrvNavBtns, { passive: true });
    setTimeout(updateSrvNavBtns, 100);
  }

  const watchBackBtn = document.getElementById('watchBack');
  if (watchBackBtn) {
    watchBackBtn.onclick = e => {
      e.preventDefault();
      e.stopPropagation();
      if (_rotated) removeLandscape();
      // Card click er moto: new tab e home page, current tab e ad
      triggerAdOpenUrl(location.origin + location.pathname);
    };
  }

  if (pvrSiteBack) {
    pvrSiteBack.onclick = e => {
      e.preventDefault();
      e.stopPropagation();
      if (pvrFullscreen) exitPvrFullscreen(previousSrv);
    };
  }

  const adsNotice = document.getElementById('adsNotice');
  const adsNoticeIcon = document.getElementById('adsNoticeIcon');
  const adsNoticeClose = document.getElementById('adsNoticeClose');
  if (adsNoticeIcon) {
    const openNotice = () => adsNotice?.classList.remove('collapsed');
    adsNoticeIcon.onclick = openNotice;
  }
  if (adsNoticeClose) {
    adsNoticeClose.onclick = e => {
      e.stopPropagation();
      adsNotice?.classList.add('collapsed');
    };
  }

  const serverNoteClose = document.getElementById('serverNoteClose');
  if (serverNoteClose) {
    serverNoteClose.onclick = () => {
      document.getElementById('serverNote').style.display = 'none';
    };
  }

  const watchDownloadBtn = document.getElementById('watchDownloadBtn');
  if (watchDownloadBtn) {
    watchDownloadBtn.onclick = () => {
      if (onDownload) onDownload();
    };
  }
}
