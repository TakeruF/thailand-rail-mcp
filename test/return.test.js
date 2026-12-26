import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reference } from '../src/rail.js'
const { roundTrips } = reference
const trip = { from: '방콕', to: '파타야', lang: 'ko', date: '2026-12-26' }
test('round trips select the right terminal, day and stay', () => {
  const r = roundTrips(trip)
  assert.equal(r.count, 4)
  assert.equal(r.from.id, 'HLP')
  assert.equal(r.results[0].stayMinutes, 433)
  assert.equal(roundTrips({ ...trip, date: '2026-12-28' }).count, 1)
  assert.equal(roundTrips({ ...trip, minStayMinutes: 434 }).count, 0)
  assert.equal(roundTrips({ ...trip, homeBy: '18:14' }).count, 0)
  assert.ok(roundTrips({ ...trip, returnDate: '2026-12-25' }).error)
})
test('overnight arrival cannot masquerade as a same-day return', () => {
  const r = roundTrips({ ...trip, to: 'Chiang Mai', after: '18:00' })
  assert.equal(r.count, 0)
  const long = roundTrips({
    ...trip,
    to: 'Chiang Mai',
    after: '18:00',
    returnDate: '2026-12-27',
    minStayMinutes: 1,
  })
  for (const x of long.results) assert.ok(x.inbound.arrival.startsWith('2026-12-27'))
  const extended = roundTrips({ ...trip, to: 'Chiang Mai', returnDate: '2026-12-29' })
  assert.ok(extended.count > 0)
  assert.ok(extended.results.every((x) => x.stayMinutes > 1440))
})
import { inspect, inspectOfficial } from '../check-timetable.mjs'
test('import checks do not promote an arbitrary file to an official timetable', () => {
  const r = inspect(
    Buffer.from('train_no,station,arrival_time,departure_time\n7,KTA,,08:00\n7,CNX,17:00,'),
  )
  assert.equal(r.stationCount, 2)
  assert.equal(r.activated, false)
  assert.throws(() => inspect(Buffer.from('<html>error</html>')), /HTML/)
  assert.throws(() => inspect(Buffer.from('PK')), /ZIP/)
})

test('CSV checks use a ministry mirror after an outage and never activate it', async () => {
  const report = await inspectOfficial(async (url, init) => {
    assert.equal(init.redirect, 'error')
    if (new URL(url).hostname === 'gdc.railway.co.th') throw Error('timeout')
    return new Response(
      '_id,train_no,station,arrival_time,departure_time\n1,7,KTA,,08:00\n2,7,CNX,17:00,',
    )
  })
  assert.equal(report.attempts[0].stage, 'download')
  assert.equal(new URL(report.url).hostname, 'datagov.mot.go.th')
  assert.equal(report.readable, true)
  assert.equal(report.activated, false)
  assert.equal(report.verifiedForTravel, false)
})
test('upstream errors and invalid content stay distinct', async () => {
  const report = await inspectOfficial(async (url) =>
    url.includes('gdc.railway')
      ? new Response(null, { status: 503 })
      : new Response('<html>unavailable</html>'),
  )
  assert.deepEqual(
    report.attempts.map((a) => a.stage),
    ['download', 'validation'],
  )
  assert.equal(report.readable, false)
  assert.equal(report.activated, false)
})
test('an invalid import reports time patterns and repeated stops without exposing rows', async () => {
  const report = await inspectOfficial(
    async () =>
      new Response(
        'train_no,station,arrival_time,departure_time\n7,Private,,25:00\n7,Private,,\n8,End,wrong,',
      ),
  )
  const { audit } = report.attempts[0]
  assert.equal(audit.invalidTimes, 2)
  assert.equal(audit.repeatedStops, 1)
  assert.equal(audit.untimedRows, 1)
  assert.equal(audit.uniqueTrainIds, 2)
  assert.equal(audit.invalidPatterns['DD:DD'], 1)
  assert.ok(!JSON.stringify(report).includes('Private'))
  assert.equal(report.activated, false)
})
