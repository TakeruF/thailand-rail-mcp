import { test } from 'node:test'
import assert from 'node:assert/strict'
import { names, langs, bundled } from '../src/timetable.js'
import { reference } from '../src/rail.js'
const { search, stations, connections, departures, detail } = reference
test('44 stations round-trip in eight languages and all references are chronologically sound', () => {
  assert.equal(Object.keys(names).length, 44)
  assert.equal(new Set(bundled.map((t) => t.train)).size, 30)
  for (const [id, row] of Object.entries(names)) {
    for (const [i, lang] of langs.entries()) {
      assert.ok(row[i])
      assert.equal(stations({ query: row[i], lang }).stations[0].id, id)
      assert.equal(stations({ query: id, lang }).stations[0].name, row[i])
    }
  }
  for (const t of bundled) {
    assert.ok(t.stops.at(-1).arrivalDay <= 1)
    for (const s of t.stops) assert.ok(names[s.id])
  }
})
test('two Bangkok terminals and Saturday/Sunday changes', () => {
  const a = { from: 'Stasiun Bangkok', to: 'Pattaya', lang: 'id', date: '2026-12-26' }
  assert.equal(search(a).from.id, 'HLP')
  assert.deepEqual(
    search(a).results.map((x) => x.train),
    ['997', '283'],
  )
  assert.equal(search({ ...a, date: '2026-12-28' }).count, 1)
  assert.equal(stations({ query: '방콕', lang: 'ko' }).count, 2)
  assert.equal(search({ ...a, from: 'Ga Bangkok', to: 'Ga Chiang Mai', lang: 'vi' }).from.id, 'KTA')
  assert.equal(search({ ...a, from: 'KTA' }).count, 0)
  assert.equal(
    departures({ query: '방콕역', date: '2026-12-28', lang: 'ko' }).results.some(
      (r) => r.train === '997',
    ),
    false,
  )
})
test('cross-border trains and midnight at an intermediate station', () => {
  const r = search({ from: '방콕', to: '비엔티안', lang: 'ko', date: '2026-12-31' })
  assert.equal(r.results[0].train, '133')
  assert.equal(r.results[0].arrival, '2027-01-01T09:05:00+07:00')
  assert.equal(r.to.country, 'LA')
  const s = detail({ train: '23', lang: 'vi' }).stops.find((s) => s.id === 'PKC')
  assert.deepEqual([s.arrival, s.arrivalDay, s.departure, s.departureDay], ['23:58', 0, '00:01', 1])
  assert.equal(search({ from: 'Ga Viêng Chăn', to: 'Bangkok', lang: 'vi' }).results[0].train, '134')
})
test('one change at a shared station, including year rollover and minimum wait', () => {
  const args = { from: '치앙마이', to: '후아힌', date: '2026-12-31', lang: 'ko' }
  const r = connections(args)
  const first = r.results[0]
  assert.equal(first.first.train, '10')
  assert.equal(first.second.train, '43')
  assert.equal(first.waitMinutes, 60)
  assert.equal(first.second.departure, '2027-01-01T07:30:00+07:00')
  assert.ok(connections({ ...args, minTransfer: 61 }).results.every((r) => r.waitMinutes > 60))
  assert.ok(connections({ ...args, minTransfer: 61, maxTransfer: 60 }).error)
  assert.equal(connections({ ...args, to: 'Pattaya' }).count, 0)
})
test('all returned overnight changes obey both time limits', () => {
  for (const a of ['HDY', 'VTE', 'CNX', 'UBN', 'CJN', 'NKI']) {
    for (const b of ['DMK', 'HUA', 'CNX', 'UBN', 'KKN', 'HDY']) {
      const r = connections({
        from: a,
        to: b,
        lang: 'vi',
        date: '2026-12-31',
        minTransfer: 300,
        maxTransfer: 1440,
        limit: 50,
      })
      for (const row of r.results || []) {
        const diff = (Date.parse(row.second.departure) - Date.parse(row.first.arrival)) / 60000
        assert.equal(diff, row.waitMinutes)
        assert.ok(diff >= 300 && diff <= 1440)
      }
    }
  }
})
