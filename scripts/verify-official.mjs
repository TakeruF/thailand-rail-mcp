// Exercise the same two entry points used by desktop clients and Cloud Functions.
// Only loopback requests are made. Check the wire data against the compact import.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import snapshot from '../dist/srt.json' with { type: 'json' }
import { localServer } from '../src/local.js'
import directory from '../src/station-names.json' with { type: 'json' }
import { clockSeconds, langs } from '../src/timetable.js'
import meta from '../package.json' with { type: 'json' }

assert.ok(snapshot?.trains.length >= 491, 'Build the official timetable first')
const source = new Map(snapshot.trains)
const date = '2026-12-31'
const totalRows = snapshot.trains.reduce((sum, [, rows]) => sum + rows.length, 0)
const absolute = (point, key) =>
  point[key] === null ? null : point[key + 'Day'] * 86400 + clockSeconds(point[key])
function verifySection(section, includePasses) {
  const { stops, pointCount, stopCount } = section
  assert.ok(stopCount > 0)
  assert.equal(stops.length, includePasses ? pointCount : stopCount)
  assert.equal(stops.filter((p) => p.kind !== 'pass').length, stopCount)
  let prev = -1
  for (const p of stops) {
    assert.ok(p.srtCode && p.name && p.sourceName)
    assert.equal(p.localName, directory[p.srtCode][1])
    assert.equal(p.name, directory[p.srtCode][2])
    if (p.kind === 'pass') {
      assert.ok(includePasses && p.passTime && p.departure === null && p.arrival === null)
      const at = p.passDay * 86400 + clockSeconds(p.passTime)
      assert.ok(at >= prev)
      prev = at
    } else {
      for (const field of ['arrival', 'departure']) {
        const at = absolute(p, field)
        if (at === null) continue
        assert.ok(at >= prev)
        prev = at
      }
    }
  }
  assert.equal(stops.at(-1).departure, null)
}
async function exercise(transport, label, includePasses) {
  const client = new Client(
    { name: 'official-integration', version: meta.version },
    { versionNegotiation: { mode: 'auto' } },
  )
  const called = new Set()
  const call = async (name, args) => {
    const result = await client.callTool({
      name,
      arguments: {
        lang: 'ja',
        ...(name !== 'list_official_trains' && { dataset: 'official' }),
        ...args,
      },
    })
    const value = result.structuredContent
    assert.ok(
      value && !result.isError,
      name + ' ' + JSON.stringify(args) + ' ' + result.content[0]?.text?.slice(0, 180),
    )
    assert.equal(value.dataset, 'official_plan')
    called.add(name)
    return value
  }
  try {
    await client.connect(transport)
    assert.equal(client.getServerVersion().version, meta.version)
    const { tools } = await client.listTools()
    assert.equal(tools.length, 7)
    const inventory = new Map()
    let offset = 0
    do {
      const page = await call('list_official_trains', { offset, limit: 50 })
      assert.equal(page.count, source.size)
      assert.equal(page.stationCount, snapshot.stations.length)
      assert.equal(page.sourceRows, totalRows)
      assert.ok(page.nextOffset === null || page.nextOffset > offset)
      for (const row of page.trains) {
        assert.ok(source.has(row.train) && !inventory.has(row.train))
        inventory.set(row.train, row)
      }
      offset = page.nextOffset
    } while (offset !== null)
    assert.equal(inventory.size, source.size)
    let sections = 0,
      points = 0,
      stops = 0,
      routeChecks = 0
    const counts = {}
    for (const [train, summary] of inventory) {
      const d = await call('get_train_details', { train, includePasses })
      assert.equal(d.train, train)
      assert.equal(d.category, summary.category)
      assert.equal(d.verifiedForDate, false)
      assert.equal(d.passengerServiceConfirmed, false)
      counts[d.category] = (counts[d.category] || 0) + 1
      const parts = d.sections || [d]
      assert.equal(parts.length, summary.sectionCount)
      sections += parts.length
      for (const section of parts) {
        verifySection(section, includePasses)
        points += section.pointCount
        stops += section.stopCount
      }
      // Reference the input order and absolute times independently of the router.
      const rows = source.get(train)
      const unique = new Map(rows.map((r) => [JSON.stringify(r.slice(0, 4)), r]))
      const expected = [...unique.values()]
      const visits = parts.flatMap((s) => s.stops)
      if (includePasses) {
        assert.equal(visits.length, expected.length, train)
        for (const [i, p] of visits.entries()) {
          const [code, arrival, departure, stop] = expected[i]
          assert.equal(p.srtCode, code, train)
          assert.equal(absolute(p, 'arrival'), arrival, train)
          assert.equal(p.kind, stop ? 'scheduled' : p.sequence === 1 ? 'origin' : 'pass', train)
          if (p.kind === 'pass')
            assert.equal(p.passDay * 86400 + clockSeconds(p.passTime), departure)
          else if (p.departure !== null) assert.equal(absolute(p, 'departure'), departure)
        }
      } else assert.ok(visits.every((p) => p.kind !== 'pass'))
      if (summary.category === 'passenger_candidate') {
        for (const part of parts) {
          const from = 'SRT:' + part.stops[0].srtCode
          const to = 'SRT:' + part.stops.at(-1).srtCode
          const trip = await call('search_trains', { from, to, limit: 50 })
          assert.ok(
            trip.results.some((x) => x.train === train && x.durationMinutes > 0),
            train,
          )
          assert.ok(
            trip.results.every((x) => inventory.get(x.train).category === 'passenger_candidate'),
          )
          routeChecks++
        }
      }
      if (train === '3') assert.equal(visits.filter((p) => p.srtCode === 'BDJ').length, 2)
      if (train === '722' || train === '721') assert.equal(parts.length, 2)
      if (train === '133') assert.equal(visits.at(-1).srtCode, 'NKI')
      if (train === '9') {
        assert.equal(d.pointCount, 122)
        assert.equal(d.stopCount, 14)
      }
    }
    console.log(
      'Official',
      label,
      'details',
      inventory.size,
      '/',
      source.size,
      JSON.stringify({ sections, points, stops, routeChecks, includePasses, ...counts }),
    )
    const s = await call('search_stations', { query: '清邁' })
    assert.equal(s.stations[0].srtCode, 'CGM')
    const queries = {
      th: (s) => 'สถานีรถไฟ' + s,
      en: (s) => s + ' railway station',
      ja: (s) => (s.endsWith('駅') ? s : s + '駅'),
      'zh-CN': (s) => (s.endsWith('站') ? s : s + '火车站'),
      'zh-TW': (s) => (s.endsWith('站') ? s : s + '火車站'),
      ko: (s) => (s.endsWith('역') ? s : s + '역'),
      id: (s) => 'Stasiun ' + s,
      vi: (s) => 'Ga ' + s,
    }
    const countsByLang = Object.fromEntries(langs.map((lang) => [lang, 0]))
    for (const [code, name] of snapshot.stations) {
      const row = directory[code]
      assert.equal(row?.[0], name, 'Refresh the station dictionary for ' + code)
      const [, th, ja, cn, tw, ko, latin] = row
      const byCode = await call('search_stations', { query: 'SRT:' + code, lang: 'th' })
      assert.equal(byCode.count, 1, code)
      assert.equal(byCode.stations[0].sourceName, name)
      assert.equal(byCode.stations[0].name, th)
      const display = { th, en: latin, ja, 'zh-CN': cn, 'zh-TW': tw, ko, id: latin, vi: latin }
      for (const lang of langs) {
        // Exercise both bare and natural-language queries, independently of the server index.
        const query = label === 'stdio' ? display[lang] : queries[lang](display[lang])
        const result = await call('search_stations', { query, lang })
        assert.equal(result.count, 1, code + ' ' + query)
        const station = result.stations[0]
        assert.equal(station.srtCode, code, query)
        assert.equal(station.localName, th)
        assert.equal(station.name, display[lang], code + ' ' + lang)
        assert.ok(!station.nameFallback)
        countsByLang[lang]++
      }
    }
    console.log(
      'Official station lookups',
      label,
      JSON.stringify(countsByLang),
      'plus',
      snapshot.stations.length,
      'code lookups OK',
    )
    const ambiguous = await call('search_stations', { query: 'Khlong Sai' })
    assert.deepEqual(ambiguous.stations.map((s) => s.srtCode).sort(), ['KLS', 'KOI'])
    const bridge = await call('search_trains', { from: 'กาญจนบุรี', to: '桂河大橋', lang: 'ko' })
    assert.equal(bridge.from.srtCode, 'KCB')
    assert.equal(bridge.to.srtCode, 'KYB')
    assert.ok(bridge.results.length)
    const departuresByName = await call('get_station_departures', {
      query: 'Ga Kanchanaburi',
      lang: 'ja',
    })
    assert.ok(departuresByName.results.some((d) => d.station.srtCode === 'KCB'))
    const direct = await call('search_trains', {
      from: 'SRT:BSJ',
      to: 'เชียงใหม่',
      date,
      after: '18:00',
    })
    const nine = direct.results.find((r) => r.train === '9')
    assert.equal(nine.departure, '2026-12-31T18:40:00+07:00')
    assert.equal(nine.arrival, '2027-01-01T07:15:00+07:00')
    assert.equal(nine.durationMinutes, 755)
    const departures = await call('get_station_departures', { query: 'SRT:BDJ', date, limit: 50 })
    assert.equal(departures.results.filter((x) => x.train === '3').length, 2)
    const connections = await call('search_connections', {
      from: 'Chiang Mai',
      to: 'Hua Hin',
      date,
    })
    const trips = await call('search_round_trips', { from: 'BSJ', to: 'Ayutthaya', date })
    for (const rows of [
      direct.results,
      departures.results,
      connections.results.flatMap((r) => [r.first, r.second]),
      trips.results.flatMap((r) => [r.outbound, r.inbound]),
    ]) {
      assert.ok(rows.length)
      for (const leg of rows) assert.equal(inventory.get(leg.train).category, 'passenger_candidate')
    }
    assert.equal(called.size, tools.length)
    console.log(
      'Official',
      label,
      client.getNegotiatedProtocolVersion(),
      called.size,
      'tools OK, train 9',
      nine.departure,
      nine.arrival,
      nine.durationMinutes,
      'min',
    )
  } finally {
    await client.close()
  }
}
await exercise(
  new StdioClientTransport({ command: process.execPath, args: ['dist/server.mjs'] }),
  'stdio',
  true,
)
const token = randomBytes(32).toString('hex')
const server = localServer({ MCP_TOKEN: token })
server.listen(0, '127.0.0.1')
await once(server, 'listening')
try {
  const url = new URL('http://127.0.0.1:' + server.address().port + '/mcp')
  await exercise(
    new StreamableHTTPClientTransport(url, {
      requestInit: { headers: { Authorization: 'Bearer ' + token } },
    }),
    'HTTP',
    false,
  )
} finally {
  server.close()
}
