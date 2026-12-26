import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reference } from '../src/rail.js'
const { stations, search, detail } = reference
import { importCsv } from '../src/csv.js'
import { bundled, langs } from '../src/timetable.js'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
test('all language aliases and exact matches', () => {
  for (const lang of langs)
    for (const query of ['CNX', 'Chiangmai', '清邁', '清迈', 'เชียงใหม่', 'チェンマイ']) {
      assert.equal(stations({ query, lang }).stations[0].id, 'CNX')
    }
  assert.equal(stations({ query: '不存在', lang: 'en' }).count, 0)
  assert.ok(search({ from: 'CNX', to: 'เชียงใหม่', lang: 'th' }).error)
})
test('overnight and boarding date differ from origin date', () => {
  const a = search({ from: 'Bangkok', to: 'CNX', lang: 'ja', after: '18:00', date: '2026-12-31' })
  assert.equal(a.count, 3)
  assert.equal(a.results[0].arrival, '2027-01-01T07:15:00+07:00')
  assert.equal(a.results[0].durationMinutes, 755)
  const b = search({ from: 'PHS', to: '清迈', lang: 'th', date: '2027-01-01' })
  assert.equal(b.results[0].arrivalDay, 0)
  assert.equal(b.results[0].departure, '2027-01-01T00:17:00+07:00')
  assert.equal(b.results[0].durationMinutes, 418)
  assert.equal(b.verifiedForDate, false)
})
test('every route is forward, has positive duration and can be retrieved', () => {
  for (const { train, stops } of bundled) {
    const r = search({ from: stops[0].id, to: stops.at(-1).id, lang: 'en' })
    assert.ok(r.results.find((row) => row.train === train).durationMinutes > 0)
    assert.equal(detail({ train, lang: 'en' }).stops.length, stops.length)
  }
  assert.equal(search({ from: 'CNX', to: 'HDY', lang: 'ja' }).count, 0)
  assert.equal(
    search({ from: 'CNX', to: 'KTA', lang: 'th', sort: 'duration' }).results[0].train,
    '8',
  )
})
test('Thai headers, quoted names, midnight dwell and duplicate patterns', () => {
  const temp = mkdtempSync(join(tmpdir(), 'rail-'))
  try {
    const path = join(temp, 'train.csv')
    const content =
      '\uFEFFหมายเลขขบวนรถ,สถานี,arrival_time,departure_time\r\n991,อยุธยา,,22:00\r\n991,"A, B",23:58,00:02\r\n991,เชียงใหม่,7:15:00,'
    writeFileSync(path, content)
    const result = importCsv(path)
    assert.equal(result.services[0].stops[1].departureDay, 1)
    assert.equal(result.services[0].stops[2].arrivalDay, 1)
    writeFileSync(path, content + '\n991,อยุธยา,08:00,')
    assert.throws(() => importCsv(path), /Duplicate/)
  } finally {
    rmSync(temp, { recursive: true })
  }
})
