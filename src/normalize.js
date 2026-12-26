import { names, langs } from './timetable.js'
import directory from './station-names.json' with { type: 'json' }
import { resource } from './planning.js'

// A numbering heuristic, not confirmation of passenger access or service dates.
// https://openjicareport.jica.go.jp/pdf/12389565.pdf (train number scheme)
export function category(train) {
  if (['997', '998'].includes(train) || (/^[1-9]\d{0,2}$/.test(train) && Number(train) < 500))
    return 'passenger_candidate'
  if (/^[5-8]\d{2}$/.test(train)) return 'freight_range'
  return 'unclassified'
}
const clock = (value) => (value == null ? null : new Date(value * 1000).toISOString().slice(11, 19))
const day = (value) => (value == null ? null : Math.floor(value / 86400))

export function normalize(snapshot) {
  if (snapshot.format !== 1) throw Error('Unsupported timetable format')
  const labels = Object.create(null),
    metadata = Object.create(null),
    ids = new Map()
  const translations = {
    ...names,
    BSJ: [
      'ชุมทางบางซื่อ',
      'Bang Sue Junction',
      'バンスー分岐駅',
      '邦苏枢纽站',
      '邦蘇樞紐站',
      '방스 분기역',
      'Bang Sue Junction',
      'Bang Sue Junction',
      'Bang Sue',
      'บางซื่อ',
      'バンスー',
      '邦苏',
      '邦蘇',
      '방스',
    ],
  }
  const known = new Map(Object.entries(translations).flatMap(([id, v]) => v.map((n) => [n, id])))
  known.set('Bangkok', 'HLP')
  const stations = new Map(snapshot.stations)
  const unique = (items) => new Set(items.map(([key]) => key.toUpperCase())).size === items.length
  if (!unique(snapshot.stations) || !unique(snapshot.trains))
    throw Error('Ambiguous SRT identifier')
  for (const [code, name] of stations) {
    const local = known.get(name)
    const id = local && !labels[local] ? local : 'SRT:' + code
    ids.set(code, id)
    // Match the code AND the source name. A future reassignment must not
    // silently carry over a previous station's translations.
    const row = directory[code]
    const mapped = Array.isArray(row) && row[0] === name
    const knownLabels = local ? translations[local] : []
    if (mapped) {
      const [, th, ja, hans, hant, ko, latin, ...aliases] = row
      labels[id] = [
        th,
        latin,
        ja,
        hans,
        hant,
        ko,
        knownLabels[6] || latin,
        knownLabels[7] || latin,
        name,
        ...knownLabels,
        ...aliases,
      ]
    } else {
      labels[id] = local ? [...knownLabels, name] : Array(langs.length).fill(name)
    }
    metadata[id] = {
      srtCode: code,
      sourceName: name,
      ...(!mapped && !local && { nameFallback: true }),
    }
  }
  const services = [],
    records = new Map()
  const stats = {
    sourceRows: 0,
    duplicateRows: 0,
    passRows: 0,
    originRows: 0,
    scheduledRows: 0,
    secondDayTimes: 0,
    thirdDayTimes: 0,
    sections: 0,
  }
  for (const [train, rows] of snapshot.trains) {
    const seen = new Map(),
      groups = []
    let previous = -1
    for (const r of rows) {
      const [code, a, d, stop] = r
      if (!ids.has(code)) throw Error('Missing SRT station')
      stats.sourceRows++
      for (const time of [a, d]) {
        if (day(time) === 1) stats.secondDayTimes++
        if (day(time) === 2) stats.thirdDayTimes++
      }
      // At midnight train 874 repeats an identical dwell with different day labels.
      const key = JSON.stringify([code, a, d, stop])
      if (seen.has(key)) {
        stats.duplicateRows++
        if (!r[4]) seen.get(key)[4] = 0
        continue
      }
      const row = [...r]
      seen.set(key, row)
      // An earlier absolute day/time is a distinct working with the same ID.
      // Do not invent an extra day or join journeys across this boundary.
      if (!groups.length || (a ?? d) < previous) groups.push([])
      groups.at(-1).push(row)
      previous = d
    }
    const type = category(train)
    const sections = groups.map((group, i) => {
      const points = group.map(([code, arr, dep, stop], j) => {
        const origin = j === 0 && !stop
        const pass = !stop && !origin
        const end = j === group.length - 1
        const leave = end || pass ? null : dep
        if (pass) stats.passRows++
        else if (origin) stats.originRows++
        else stats.scheduledRows++
        return {
          id: ids.get(code),
          sequence: j + 1,
          kind: pass ? 'pass' : origin ? 'origin' : 'scheduled',
          arrival: clock(arr),
          arrivalDay: day(arr),
          departure: clock(leave),
          departureDay: day(leave),
          ...(pass && { passTime: clock(dep), passDay: day(dep) }),
        }
      })
      const service = {
        train,
        section: i + 1,
        category: type,
        dayLabel: group[0][4] ? 'Daily' : 'Not defined',
        points,
        stops: points.filter((p) => p.kind !== 'pass'),
        source: resource,
      }
      if (['997', '998'].includes(train)) service.days = [0, 6]
      if (type === 'passenger_candidate' && service.stops.length >= 2) services.push(service)
      return service
    })
    stats.sections += sections.length
    records.set(train, { train, category: type, sections })
  }
  return { labels, metadata, services, records, stats, importedAt: snapshot.importedAt }
}
