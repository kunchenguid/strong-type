import { enabled, purge, ranking, type Database } from './ranking.ts'

export const headers = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

export interface Env {
  DB: Database
  // Managed secret (wrangler secret put RANKING_KEY). Missing or short keys fail closed.
  RANKING_KEY?: string
}

const operations = new Set(['board', 'start', 'finish', 'remove'])
const minimumKeyLength = 32

function signingKey(secret: string) {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' },
    false, ['sign', 'verify'])
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/api/status') {
      if (request.method !== 'GET') {
        return Response.json({ error: 'Method not allowed' }, {
          status: 405, headers: { ...headers, Allow: 'GET' },
        })
      }
      return Response.json({ version: 1, ranking: await enabled(env.DB).catch(() => false) }, { headers })
    }
    if (!url.pathname.startsWith('/api/') || !operations.has(url.pathname.slice('/api/'.length))) {
      return Response.json({ error: 'Not found' }, { status: 404, headers })
    }
    if (!env.RANKING_KEY || env.RANKING_KEY.length < minimumKeyLength) {
      return Response.json({ error: 'Unavailable' }, { status: 503, headers })
    }
    return ranking(request, env.DB, await signingKey(env.RANKING_KEY), headers)
  },
  async scheduled(_event: unknown, env: Env): Promise<void> {
    await purge(env.DB)
  },
}
