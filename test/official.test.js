import test from 'node:test'
import assert from 'node:assert/strict'
import { compilePlan, seconds } from '../src/planning.js'
import { normalize } from '../src/normalize.js'
import { createRail } from '../src/router.js'
import { inspect } from '../check-timetable.mjs'
import { stations, detail } from '../src/rail.js'

// Synthetic data with the same fields as the MOT export. Includes a return
// visit, a midnight dwell and distinct workings that reuse a train number.
const csv = `หมายเลขขบวนรถ,สถานี,อักษรย่อ,arrival_time,departure_time,stop_type,public_day_of_operation
9,Bang Sue Junction,BSJ,,22:00:10,No stop,Daily
9,Passing Point,PP,,22:10:09,No stop,Daily
9,Don Mueang,DMU,22:30:00,22:31:00,Scheduled stop,Daily
9,"Loop, Station",LP,23:58:20,1  0:01:30,Scheduled stop,Daily
9,"Loop, Station",LP,23:58:20,1  0:01:30,Scheduled stop,Not defined
9,Don Mueang,DMU,1 01:00:00,1 01:02:00,Scheduled stop,Not defined
9,Chiang Mai,CGM,1 7:15:10,1 7:15:11,Scheduled stop,Not defined
722,Bang Sue Junction,BSJ,,02:30:00,No stop,Daily
722,Chiang Mai,CGM,2 10:05:05,2 10:05:06,Scheduled stop,Not defined
722,Chiang Mai,CGM,,01:55:30,No stop,Daily
722,Dong Maku,DMK,11:00:00,11:00:01,Scheduled stop,Daily
D.655,Bang Sue Junction,BSJ,,12:00:00,No stop,Daily
D.655,Chiang Mai,CGM,23:00:00,23:00:01,Scheduled stop,Daily
501(2),Bang Sue Junction,BSJ,,06:00:00,No stop,Daily
501(2),Chiang Mai,CGM,10:00:00,10:00:01,Scheduled stop,Daily`
const plan = compilePlan(csv)
const normalized = normalize(plan)
const r = createRail(normalized)
const lang = 'en'
test('planning import retains seconds, rejects invalid fields and supports inspection without activation', () => {
  assert.equal(seconds('2  0:05:09'), 173109)
  for (const bad of ['24:00:00', '8:0:00', '1 9:60:01', '08:15:60', '1 19:12', '-1 10:00:00'])
    assert.throws(() => seconds(bad))
  for (const bad of [
    csv.replace('No stop', 'Unknown'),
    csv.replace('22:30:00', '22:35:00'),
    csv.replace('Dong Maku,DMK', 'Dong Maku,DMU'),
    csv.replace('stop_type', 'type'),
  ])
    assert.throws(() => compilePlan(bad))
  const report = inspect(Buffer.from(csv))
  assert.equal(report.activated, false)
  assert.equal(report.verifiedForTravel, false)
  assert.equal(report.trainCount, 4)
  assert.equal(report.candidateServices, 1)
  assert.equal(report.duplicateRows, 1)
  assert.equal(report.sections, 5)
  assert.equal(report.thirdDayTimes, 2)
  assert.deepEqual(normalize(plan).stats, normalized.stats)
})
test('all IDs are enumerable, preserving punctuation and multiple sections', () => {
  const inventory = r.list({ lang, limit: 2 })
  assert.equal(inventory.count, 4)
  assert.equal(inventory.nextOffset, 2)
  assert.equal(r.list({ lang, offset: 2, limit: 2 }).nextOffset, null)
  assert.equal(r.list({ lang, prefix: 'd.' }).trains[0].train, 'D.655')
  assert.equal(r.list({ lang, category: 'freight_range' }).count, 1)
  assert.equal(r.detail({ lang, train: '501(2)' }).category, 'unclassified')
  assert.equal(r.detail({ lang, train: 'd.655' }).train, 'D.655')
  assert.ok(r.detail({ lang, train: 'D655' }).error)
  const result = r.detail({ lang, train: '722' })
  assert.equal(result.sections.length, 2)
  assert.equal(result.sections[0].stops.at(-1).arrivalDay, 2)
  assert.equal(r.detail({ lang, train: '722', section: 2 }).stops[0].id, 'CNX')
  assert.ok(r.detail({ lang, train: '722', section: 3 }).error)
})
test('origin marked No stop is usable, intermediate passes and terminal departures are excluded', () => {
  const full = r.detail({ lang, train: '9', includePasses: true })
  assert.equal(full.pointCount, 6)
  assert.equal(full.stopCount, 5)
  assert.equal(full.stops[1].passTime, '22:10:09')
  assert.equal(full.stops.at(-1).departure, null)
  assert.equal(full.stops[0].kind, 'origin')
  assert.equal(full.stops[3].departureDay, 1)
  assert.equal(r.detail({ lang, train: '9' }).stops.length, 5)
  assert.equal(r.search({ lang, from: 'BSJ', to: 'PP' }).count, 0)
  for (const query of ['PP', 'CGM', 'SRT:DMK']) assert.equal(r.departures({ lang, query }).count, 0)
  assert.deepEqual(
    r.search({ lang, from: 'BSJ', to: 'CGM' }).results.map((row) => row.train),
    ['9'],
  )
  assert.equal(r.search({ lang, from: 'BSJ', to: 'CGM' }).results[0].durationMinutes, 555)
})
test('repeated visits remain routable in both directions, with exact boarding dates', () => {
  const date = '2026-12-31'
  assert.equal(r.departures({ lang, query: 'DMK' }).count, 2)
  assert.equal(r.search({ lang, from: 'BSJ', to: 'DMK' }).count, 2)
  const trip = r.search({ lang, from: 'LP', to: 'DMK', date }).results[0]
  assert.equal(trip.departure, '2026-12-31T00:01:30+07:00')
  assert.equal(trip.arrival, '2026-12-31T01:00:00+07:00')
  assert.equal(trip.durationMinutes, 58.5)
  assert.equal(
    r.search({ lang, from: 'BSJ', to: 'CGM', date }).results[0].arrival,
    '2027-01-01T07:15:10+07:00',
  )
})
test('SRT namespace preserves conflicting codes and source-language station labels', () => {
  assert.equal(r.stations({ lang, query: 'DMK' }).stations[0].sourceName, 'Don Mueang')
  const dong = r.stations({ lang: 'ko', query: 'srt:dmk' }).stations[0]
  assert.equal(dong.name, '동마꾸')
  assert.equal(dong.sourceName, 'Dong Maku')
  assert.equal(dong.localName, 'ดงมะกุ')
  assert.equal(dong.nameFallback, undefined)
  const unknown = r.stations({ lang, query: 'SRT:PP' }).stations[0]
  assert.equal(unknown.localName, undefined)
  assert.equal(unknown.nameFallback, true)
  assert.equal(r.stations({ lang, query: 'SRT:DMK.' }).count, 0)
  assert.equal(r.stations({ lang: 'ja', query: 'เชียงใหม่' }).stations[0].name, 'チェンマイ')
})
test('auto keeps reference-only endpoints and explicit official never substitutes reference data', () => {
  assert.equal(stations({ lang, query: 'KTA' }).stations[0].id, 'KTA')
  assert.equal(stations({ lang, query: 'VTE' }).dataset, 'selected_stops')
  const d = detail({ lang, train: '9', dataset: 'official' })
  if (d.error) assert.equal(d.code, 'official_plan_unavailable')
  else assert.equal(d.dataset, 'official_plan')
  assert.equal(detail({ lang, train: '9', dataset: 'reference' }).dataset, 'selected_stops')
})
