import { timingSafeEqual } from 'node:crypto'
import { createMcpHandler } from '@modelcontextprotocol/server'
import { createServer } from '../src/tools.js'

const noStore = { 'cache-control': 'no-store' }

function authorized(request, token) {
  const supplied = /^Bearer +([^ ]+)$/i.exec(request.headers.get('authorization') ?? '')
  if (!supplied) return false
  const actual = Buffer.from(supplied[1])
  const expected = Buffer.from(token)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

export async function onRequest({ request, env = {} }) {
  const url = new URL(request.url)
  const origin = request.headers.get('origin')
  if (origin !== null && origin !== url.origin)
    return new Response(null, { status: 403, headers: noStore })

  const token = env.MCP_TOKEN ?? process.env.MCP_TOKEN
  const isPublic = (env.MCP_PUBLIC ?? process.env.MCP_PUBLIC) === 'true'
  if (token || !isPublic) {
    if (!token || token.length < 32 || /\s/.test(token))
      return new Response(null, { status: 503, headers: noStore })
    if (!authorized(request, token))
      return new Response(null, {
        status: 401,
        headers: { ...noStore, 'www-authenticate': 'Bearer realm="mcp"' },
      })
  }

  const language = url.searchParams.get('lang') || env.MCP_LANG || process.env.MCP_LANG
  const handler = createMcpHandler(() => createServer(language), {
    legacy: 'stateless',
    maxRequestBodySize: 64 * 1024,
    maxSubscriptions: 0,
  })
  const response = await handler.fetch(request)
  response.headers.set('cache-control', 'no-store')
  return response
}
