const IMAGE_BASE = 'https://image.tmdb.org/t/p'

module.exports = async function tmdbSearch(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('allow', 'GET')
    response.status(405).json({ error: 'Method not allowed.' })
    return
  }

  const apiKey = process.env.TMDB_API_KEY
  if (!apiKey) {
    response.status(503).json({ error: 'Movie discovery is temporarily unavailable.' })
    return
  }

  const query = String(request.query?.q || '').trim().slice(0, 100)
  if (query.length < 2) {
    response.status(400).json({ error: 'Enter at least two characters.' })
    return
  }

  const params = new URLSearchParams({
    api_key: apiKey,
    query,
    include_adult: 'false',
    language: 'en-US',
    page: '1',
  })

  try {
    const upstream = await fetch(`https://api.themoviedb.org/3/search/movie?${params}`)
    if (!upstream.ok) {
      response.status(upstream.status === 401 ? 502 : upstream.status)
        .json({ error: 'Movie discovery is temporarily unavailable.' })
      return
    }

    const data = await upstream.json()
    const results = (data.results || []).slice(0, 8).map((movie) => ({
      id: movie.id,
      title: movie.title,
      overview: movie.overview || '',
      year: movie.release_date ? movie.release_date.slice(0, 4) : '',
      rating: Number(movie.vote_average || 0),
      poster: movie.poster_path ? `${IMAGE_BASE}/w500${movie.poster_path}` : '',
      backdrop: movie.backdrop_path ? `${IMAGE_BASE}/w1280${movie.backdrop_path}` : '',
    }))

    response.setHeader('cache-control', 'public, s-maxage=300, stale-while-revalidate=600')
    response.status(200).json({ results })
  } catch {
    response.status(502).json({ error: 'Movie discovery is temporarily unavailable.' })
  }
}

