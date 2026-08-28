// Dynamic social preview for /?m=TMDB_ID
// Creates a real raster social image through wsrv.nl:
// TMDB backdrop -> embedded SVG (centered video play mark + tiny corner brand) -> wsrv.nl JPG.
// Normal browsers are passed through to the existing SPA unchanged.

const BOT_UA = /facebookexternalhit|facebot|twitterbot|linkedinbot|telegrambot|whatsapp|pinterest|discordbot|slackbot|googlebot|bingbot|yandex|duckduckbot|embedly|skypeuripreview|vkshare|crawler|spider/i;
const TMDB_BASE = 'https://api.themoviedb.org/3';
const IMAGE_BASE = 'https://image.tmdb.org/t/p/w1280';
const FALLBACK_KEY = 'b445400ff2b0b33483ea4974026293e3';

function esc(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanDescription(movie: any) {
  const overview = String(movie?.overview || '').replace(/\s+/g, ' ').trim();
  const rating = Number(movie?.vote_average || 0).toFixed(1);
  const year = String(movie?.release_date || '').slice(0, 4);
  const bits = [`Rating ${rating}/10`];
  if (year) bits.push(year);
  if (Array.isArray(movie?.genres) && movie.genres.length) {
    bits.push(movie.genres.slice(0, 3).map((g: any) => g.name).filter(Boolean).join(', '));
  }
  return `${bits.join(' • ')}${overview ? ` • ${overview}` : ''}`.slice(0, 300);
}

// Edge-safe base64 encoder for the fetched TMDB image bytes.
function bytesToBase64(bytes: Uint8Array) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function getMovie(movieId: string) {
  const key = Deno.env.get('TMDB_API_KEY') || FALLBACK_KEY;
  const api = `${TMDB_BASE}/movie/${movieId}?api_key=${encodeURIComponent(key)}&language=en-US`;
  const response = await fetch(api, { headers: { accept: 'application/json' } });
  if (!response.ok) return null;
  return response.json();
}

async function getBackdropDataUri(movie: any) {
  const path = movie?.backdrop_path || movie?.poster_path;
  if (!path) return '';
  const imageUrl = `${IMAGE_BASE}${path}`;
  const response = await fetch(imageUrl, { headers: { accept: 'image/*' } });
  if (!response.ok) return '';
  const contentType = response.headers.get('content-type') || 'image/jpeg';
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!bytes.length) return '';
  return `data:${contentType};base64,${bytesToBase64(bytes)}`;
}

function previewSvg(imageData: string, title: string) {
  const safeImage = esc(imageData);
  const safeTitle = esc(title);

  // 1200x675. The TMDB backdrop is embedded in the SVG so no browser/social
  // crawler has to load a nested remote image. wsrv.nl converts this SVG to JPG.
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">
  <defs>
    <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity=".10"/>
      <stop offset=".52" stop-color="#000" stop-opacity=".16"/>
      <stop offset="1" stop-color="#000" stop-opacity=".30"/>
    </linearGradient>
    <filter id="playShadow" x="-60%" y="-60%" width="220%" height="220%">
      <feDropShadow dx="0" dy="5" stdDeviation="8" flood-color="#000" flood-opacity=".55"/>
    </filter>
  </defs>

  <rect width="1200" height="675" fill="#09090b"/>
  <image href="${safeImage}" x="0" y="0" width="1200" height="675" preserveAspectRatio="xMidYMid slice"/>
  <rect width="1200" height="675" fill="url(#shade)"/>

  <!-- Clean video-style centered play icon: NO circle/button -->
  <g transform="translate(600 337.5)" filter="url(#playShadow)">
    <path d="M -20 -39 C -12 -44 -4 -44 4 -39 L 49 -10 C 61 -2 61 2 49 10 L 4 39 C -4 44 -12 44 -20 39 Z" fill="#fff"/>
  </g>

  <!-- Tiny site branding in a corner; intentionally subtle so the movie remains the focus. -->
  <g opacity=".78">
    <rect x="1060" y="620" width="108" height="28" rx="7" fill="#000" fill-opacity=".28"/>
    <text x="1114" y="639" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="700" fill="#fff" fill-opacity=".92">Movie House</text>
  </g>

  <title>${safeTitle}</title>
</svg>`;
}

export default async (request: Request, context: any) => {
  const url = new URL(request.url);
  const movieId = url.searchParams.get('m');
  const ua = request.headers.get('user-agent') || '';

  if (!movieId || !/^\d+$/.test(movieId)) return context.next();

  // Internal SVG source. It contains the TMDB backdrop as an embedded data URI,
  // so the rasterizer can produce a real JPG with the play icon baked in.
  if (url.pathname === '/__movie-preview-svg') {
    try {
      const movie = await getMovie(movieId);
      if (!movie) return new Response('Not found', { status: 404 });

      const imageData = await getBackdropDataUri(movie);
      if (!imageData) return new Response('No backdrop', { status: 404 });

      const title = String(movie?.title || movie?.original_title || 'Movie').trim();
      return new Response(previewSvg(imageData, title), {
        status: 200,
        headers: {
          'content-type': 'image/svg+xml; charset=UTF-8',
          'cache-control': 'public, max-age=3600, s-maxage=86400',
          'x-movie-preview': 'tmdb-embedded-backdrop-play-svg',
        },
      });
    } catch (_) {
      return new Response('Preview source error', { status: 500 });
    }
  }

  // Do not alter the existing website for real users/browsers.
  if (!BOT_UA.test(ua)) return context.next();

  try {
    const movie = await getMovie(movieId);
    if (!movie) return context.next();

    const title = String(movie?.title || movie?.original_title || 'Movie').trim();
    const description = cleanDescription(movie);
    const canonical = `${url.origin}${url.pathname}?m=${encodeURIComponent(movieId)}`;

    // wsrv.nl rasterizes our embedded SVG to a real JPG. This avoids the
    // black-background problem seen when social crawlers reject SVG/remote <image>.
    const svgEndpoint = `${url.origin}/__movie-preview-svg?m=${encodeURIComponent(movieId)}`;
    const previewImage = `https://wsrv.nl/?url=${encodeURIComponent(svgEndpoint)}&w=1200&h=675&fit=cover&output=jpg&q=90&maxage=30d`;

    const html = `<!doctype html><html><head>
<meta charset="utf-8">
<title>${esc(title)} • Movie House</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="video.movie">
<meta property="og:site_name" content="Movie House">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(previewImage)}">
<meta property="og:image:secure_url" content="${esc(previewImage)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="675">
<meta property="og:image:alt" content="${esc(title)} movie preview">
<meta property="og:url" content="${esc(canonical)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(previewImage)}">
<meta name="twitter:image:alt" content="${esc(title)} movie preview">
</head><body><h1>${esc(title)}</h1><p>${esc(description)}</p></body></html>`;

    return new Response(html, {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=UTF-8',
        'cache-control': 'public, max-age=300, s-maxage=3600',
        'x-movie-preview': 'tmdb-og-raster-play-overlay',
      },
    });
  } catch (_) {
    return context.next();
  }
};
