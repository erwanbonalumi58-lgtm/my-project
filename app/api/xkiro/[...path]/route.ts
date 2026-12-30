import type { NextRequest } from 'next/server'

// api.xkiro.com n'envoie pas d'en-têtes CORS : le navigateur passe par ce proxy
// same-origin. L'APK, lui, appelle l'API directement via son pont natif.
const XKIRO_API_ORIGIN = process.env.XKIRO_API_ORIGIN ?? 'https://api.xkiro.com'

async function forward(request: NextRequest, path: string[]) {
  // Seules les routes /v1/* de l'API xKiro sont relayées.
  if (path[0] !== 'v1') {
    return Response.json({ error: { message: 'Route inconnue.' } }, { status: 404 })
  }

  const key = request.headers.get('x-xkiro-key')?.trim()
  if (!key) {
    return Response.json({ error: { message: 'Clé API xKiro manquante.' } }, { status: 401 })
  }
  if (!key.startsWith('sk-')) {
    return Response.json({ error: { message: 'Format de clé API invalide.' } }, { status: 400 })
  }

  const target = `${XKIRO_API_ORIGIN}/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`
  const headers = new Headers({ Authorization: `Bearer ${key}` })
  if (request.method === 'POST') {
    headers.set('content-type', 'application/json')
    headers.set('accept', request.headers.get('accept') ?? '*/*')
  }

  let upstream: Response
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: request.method === 'POST' ? await request.text() : undefined,
      cache: 'no-store',
      signal: request.signal,
    })
  } catch {
    return Response.json(
      { error: { message: 'Impossible de joindre api.xkiro.com. Vérifie ta connexion.' } },
      { status: 502 },
    )
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      'content-type': upstream.headers.get('content-type') ?? 'application/json',
      'cache-control': 'no-store',
      'x-accel-buffering': 'no',
    },
  })
}

type RouteContext = { params: Promise<{ path: string[] }> }

export async function GET(request: NextRequest, context: RouteContext) {
  const { path } = await context.params
  return forward(request, path)
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { path } = await context.params
  return forward(request, path)
}
