export async function handler(event, context) {
  const tmdbId = event.queryStringParameters.id;
  const type = event.queryStringParameters.type || 'movie';

  if (!tmdbId) {
    return {
      statusCode: 400,
      body: JSON.stringify({ ok: false, message: "TMDB ID (id) is required" }),
    };
  }

  try {
    const response = await fetch(`https://redflix.club/api/streamrip/download?type=${type}&id=${tmdbId}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36'
      }
    });
    const data = await response.json();

    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data),
    };
  } catch (error) {
    return {
      statusCode: 500,
      body: JSON.stringify({ ok: false, message: "Error fetching download links" }),
    };
  }
}
