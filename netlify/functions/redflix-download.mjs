// Same-origin proxy for the configured download metadata API.
// Keep the upstream host fixed so this endpoint cannot be abused as an open proxy.
const UPSTREAM = 'https://redflix.club/api/streamrip/download';

export default async (request) => {
  const url = new URL(request.url);
  const type = url.searchParams.get('type') || 'movie';
  const id = url.searchParams.get('id');

  if (!['movie', 'tv'].includes(type) || !/^\d+$/.test(id || '')) {
    return Response.json({ ok: false, error: 'Invalid type or id' }, {
      status: 400,
      headers: { 'Access-Control-Allow-Origin': '*' }
    });
  }

  try {
    const upstreamUrl = `${UPSTREAM}?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`;
    const upstream = await fetch(upstreamUrl, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'CinemaHouse/1.0'
      }
    });

    const body = await upstream.text();
    const contentType = upstream.headers.get('content-type') || 'application/json';

    return new Response(body, {
      status: upstream.status,
      headers: {
        'content-type': contentType,
        'cache-control': 'public, max-age=60',
        'access-control-allow-origin': '*'
      }
    });
  } catch (error) {
    return Response.json({ ok: false, error: 'Download service unavailable' }, {
      status: 502,
      headers: { 'Access-Control-Allow-Origin': '*' }
    });
  }
};
