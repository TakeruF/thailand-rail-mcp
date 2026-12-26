import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import meta from './package.json' with { type: 'json' }

const date = '2026-12-26'
const calls = [
  ['search_stations', { query: 'เชียงใหม่' }, (d) => d.stations[0].id === 'CNX'],
  ['search_trains', { from: '방콕', to: '비엔티안', date }, (d) => d.results[0].train === '133'],
  ['get_train_details', { train: '9' }, (d) => d.stops.length > 1],
  ['get_station_departures', { query: 'Bangkok', date }, (d) => d.results.length > 0],
  ['search_connections', { from: 'Chiang Mai', to: 'Hua Hin', date }, (d) => d.results.length > 0],
  [
    'search_round_trips',
    { from: 'Bangkok', to: 'Pattaya', date },
    (d) => d.results[0].stayMinutes === 433,
  ],
]
const target = process.env.MCP_URL
let server
let url
let token
if (target) {
  url = new URL(target)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === '127.0.0.1'))
    throw Error('Use HTTPS or a local loopback endpoint')
  token = process.env.MCP_TOKEN
} else {
  const { localServer } = await import('./src/local.js')
  token = randomBytes(32).toString('hex')
  server = localServer({ MCP_TOKEN: token })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  url = new URL('http://127.0.0.1:' + server.address().port + '/mcp')
}

const client = new Client(
  { name: 'smoke', version: meta.version },
  { versionNegotiation: { mode: 'auto' } },
)
try {
  await client.connect(
    new StreamableHTTPClientTransport(url, {
      requestInit: {
        redirect: 'error',
        headers: token ? { Authorization: 'Bearer ' + token } : {},
      },
    }),
  )
  const identity = client.getServerVersion()
  if (identity?.name !== meta.name || identity.version !== meta.version)
    throw Error('Unexpected MCP server or version')
  const { tools } = await client.listTools()
  console.log(
    identity.name,
    identity.version,
    client.getNegotiatedProtocolVersion(),
    tools.length,
    'tools',
  )
  if (tools.length !== 7 || !tools.every((t) => t.annotations?.readOnlyHint))
    throw Error('Unexpected tools')
  const inventory = await client.callTool({ name: 'list_official_trains', arguments: { limit: 1 } })
  const data = inventory.structuredContent
  if (inventory.isError && data?.code === 'official_plan_unavailable' && !target)
    console.log('list_official_trains OK (offline build without SRT data)')
  else if (inventory.isError || !(data?.totalTrains >= 491) || data.trains.length !== 1)
    throw Error('SRT plan unavailable or incomplete')
  else console.log('list_official_trains OK', data.totalTrains, 'IDs')
  for (const [name, args, check] of calls) {
    try {
      const result = await client.callTool({ name, arguments: args }, { timeout: 45000 })
      const data = result.structuredContent
      if (result.isError || !data || !check(data)) {
        console.error(
          name,
          'unavailable',
          data?.routes?.[0]?.reason || data?.routes?.[0]?.status || '',
        )
        process.exitCode = 1
      } else console.log(name, 'OK')
    } catch {
      console.error(name, 'call failed')
      process.exitCode = 1
    }
  }
} finally {
  await client.close()
  server?.close()
}
