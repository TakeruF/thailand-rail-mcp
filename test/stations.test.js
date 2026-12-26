import { test } from 'node:test'
import assert from 'node:assert/strict'
import directory from '../src/station-names.json' with { type: 'json' }
import { normalize } from '../src/normalize.js'
import { createRail } from '../src/router.js'
import { langs } from '../src/timetable.js'

// Run the full dictionary checks on every pull request, without network access.
const snapshot = {
  format: 1,
  stations: Object.entries(directory).map(([code, [sourceName]]) => [code, sourceName]),
  trains: [],
}
const rail = createRail(normalize(snapshot))
const codes = (query) =>
  rail
    .stations({ query, lang: 'en' })
    .stations.map((x) => x.srtCode)
    .sort()

test('all plan codes have Thai names, localized labels and searchable source spellings', () => {
  assert.equal(snapshot.stations.length, 648)
  const scripts = [
    /\p{Script=Thai}/u,
    /[a-z]/i,
    /[\p{Script=Katakana}\p{Script=Han}]/u,
    /\p{Script=Han}/u,
    /\p{Script=Han}/u,
    /\p{Script=Hangul}/u,
    /[a-z]/i,
    /[a-z]/i,
  ]
  for (const [code, original] of snapshot.stations) {
    for (const [i, lang] of langs.entries()) {
      const {
        stations: [s],
      } = rail.stations({ query: 'SRT:' + code, lang })
      assert.equal(s.srtCode, code)
      assert.equal(s.sourceName, original)
      assert.match(s.localName, scripts[0])
      assert.match(s.name, scripts[i], code + ' ' + lang)
      assert.deepEqual(codes(s.name), [code], s.name)
    }
    for (const alias of directory[code]) {
      assert.ok(alias.trim() && codes(alias).includes(code), code + ' ' + alias)
    }
  }
})

test('search handles names independently of the language used for replies', () => {
  for (const [code, inputs] of Object.entries({
    KCB: [
      'สถานีรถไฟกาญจนบุรี',
      'Kanchanaburi Railway Station',
      'かんちゃなぶりー駅',
      'カンチャナブリ',
      '北碧站',
      '北碧火車站',
      '칸차나부리역',
      'Stasiun Kanchanaburi',
      'Ga Kanchanaburi',
    ],
    KYB: [
      'สะพานแควใหญ่',
      'River Kwai Bridge',
      'クウェー川鉄橋',
      '桂河大桥',
      '桂河大橋',
      '콰이강의 다리',
    ],
    TLK: ['ตลาดน้ำ 4 ภาค', 'ตลาดน้ำ ๔ ภาค', 'Pattaya Floating Market', 'パタヤ水上マーケット'],
    NKR: ['นิคมรถไฟ กม.๑๑', 'นิคมรถไฟ กม.11', 'Nikhom Rotfai KM.11'],
    CGM: [
      'Chiềng Mai',
      'Ga Chiang Mai',
      'Stasiun Kereta Api Chiang Mai',
      'ﾁｪﾝﾏｲ駅',
      '清迈火车站',
      '清邁車站',
      '치앙마이역',
    ],
    'TBR.': ['ธนบุรี', 'Thonburi', 'トンブリー駅', '吞武里'],
    SKG: ['ศูนย์ราชการจังหวัดสระแก้ว', 'Sa Kaeo Government Center', 'Sakaeo Goverment Center'],
  })) {
    for (const query of inputs) assert.deepEqual(codes(query), [code], query)
  }
  assert.equal(rail.stations({ query: '北碧', lang: 'th' }).stations[0].name, 'กาญจนบุรี')
})

test('distinct Thai spellings disambiguate shared readings without guessing a route', () => {
  for (const [q, a, b] of [
    ['Khlong Sai', 'KLS', 'KOI'],
    ['ノーンセーン', 'NNA', 'NSE'],
    ['타창', 'TAC', 'TCH'],
    ['ยมราช', 'YMRE', 'YMRN'],
    ['ปาดังเบซาร์', 'PBT', 'PBS'],
  ]) {
    assert.deepEqual(codes(q), [a, b].sort())
    assert.ok(rail.search({ from: q, to: 'Chiang Mai', lang: 'th' }).error)
  }
  for (const [q, c] of [
    ['คลองไทร', 'KLS'],
    ['คลองทราย', 'KOI'],
    ['หนองแสง', 'NNA'],
    ['หนองแซง', 'NSE'],
    ['ท่าช้าง', 'TCH'],
    ['ท่าฉาง', 'TAC'],
  ])
    assert.deepEqual(codes(q), [c])
  assert.deepEqual(codes('SRT:TBR.'), ['TBR.'])
  assert.deepEqual(codes('SRT:TBR'), [])
  assert.deepEqual(codes('SRT:DMK'), ['DMK'])
  assert.deepEqual(codes('DMK'), ['DMU'])
})

test('a reused code does not inherit an unrelated Thai label', () => {
  const changed = createRail(normalize({ ...snapshot, stations: [['KCB', 'New Halt']] }))
  const s = changed.stations({ query: 'SRT:KCB', lang: 'th' }).stations[0]
  assert.equal(s.name, 'New Halt')
  assert.equal(s.nameFallback, true)
  assert.equal(s.localName, undefined)
  assert.equal(changed.stations({ query: 'กาญจนบุรี', lang: 'th' }).count, 0)
})
