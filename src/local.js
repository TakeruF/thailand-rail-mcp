import { createServer } from 'node:http'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { onRequest } from '../cloud-functions/mcp.js'

export function localServer(env, handle = onRequest) {
  return createServer(async (req, res) => {
    const host = '127.0.0.1:' + req.socket.localPort
    if (req.headers.host !== host) return res.writeHead(403).end()
    if (!req.url?.startsWith('/') || req.url.startsWith('//')) return res.writeHead(400).end()
    const url = new URL('http://' + host + req.url)
    if (url.host !== host || url.pathname !== '/mcp') return res.writeHead(404).end()
    const abort = new AbortController()
    res.on('close', () => abort.abort())
    try {
      const request = new Request(url, {
        method: req.method,
        headers: req.headers,
        signal: abort.signal,
        ...(!['GET', 'HEAD'].includes(req.method) && { body: Readable.toWeb(req), duplex: 'half' }),
      })
      const result = await handle({ request, env })
      res.writeHead(result.status, Object.fromEntries(result.headers))
      if (result.body) await pipeline(Readable.fromWeb(result.body), res)
      else res.end()
    } catch {
      if (!res.headersSent) res.writeHead(500)
      res.end()
    }
  })
}
