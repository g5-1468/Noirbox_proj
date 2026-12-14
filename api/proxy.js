const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'content-length',
  'content-encoding',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
])

module.exports = async function proxyApi(request, response) {
  const origin = process.env.NOIRBOX_API_ORIGIN
  const rawPath = request.query?.path
  const route = Array.isArray(rawPath) ? rawPath.join('/') : String(rawPath || '')
  if (!origin || !route || route.split('/').some((part) => part === '.' || part === '..')) {
    response.status(origin ? 404 : 503).json({ error: 'The API service is not configured.' })
    return
  }

  const safeRoute = route.split('/').map(encodeURIComponent).join('/')
  const target = new URL(`/api/${safeRoute}`, origin)
  for (const [name, value] of Object.entries(request.query || {})) {
    if (name === 'path') continue
    for (const item of Array.isArray(value) ? value : [value]) target.searchParams.append(name, item)
  }

  const headers = new Headers()
  for (const name of ['accept', 'content-type']) {
    const value = request.headers[name]
    if (value) headers.set(name, value)
  }
  const options = { method: request.method, headers, redirect: 'manual' }
  if (!['GET', 'HEAD'].includes(request.method)) {
    const chunks = []
    for await (const chunk of request) chunks.push(Buffer.from(chunk))
    options.body = Buffer.concat(chunks)
  }

  try {
    const upstream = await fetch(target, options)
    response.status(upstream.status)
    upstream.headers.forEach((value, name) => {
      if (!HOP_BY_HOP_HEADERS.has(name.toLowerCase())) response.setHeader(name, value)
    })
    response.setHeader('cache-control', 'no-store')
    response.send(Buffer.from(await upstream.arrayBuffer()))
  } catch {
    response.status(502).json({ error: 'The project API could not be reached.' })
  }
}

module.exports.config = { api: { bodyParser: false } }

