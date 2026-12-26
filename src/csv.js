import { readFileSync } from 'node:fs'
import { names, sequence, langs } from './timetable.js'
export const catalog = 'https://datagov.mot.go.th/en/dataset/after32'
export function rows(text) {
  const out = []
  let row = [],
    field = '',
    quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && (c === ',' || c === '\n')) {
      row.push(field.trim())
      field = ''
      if (c === '\n') {
        if (row.some(Boolean)) out.push(row)
        row = []
      }
    } else field += c
  }
  if (quoted) throw Error('Unclosed CSV quote')
  if (field || row.length) out.push([...row, field.trim()])
  return out
}
function clock(value) {
  if (!value || value === '-') return null
  const m = /^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?$/.exec(value)
  if (!m || Number(m[1]) > 23) throw Error('Expected local HH:mm or HH:mm:ss')
  return m[1].padStart(2, '0') + ':' + m[2]
}
// Local file selected by the operator only. No file arguments exposed to clients.
// Input must contain one ordered, passenger-stop-only pattern per train.
export function importCsv(path) {
  return parseCsv(readFileSync(path, 'utf8'))
}
export function columns(text) {
  const [headers, ...data] = rows(text.replace(/^\uFEFF/, ''))
  const col = (...keys) => {
    const index = headers?.findIndex((s) => keys.includes(s.toLowerCase()))
    if (!(index >= 0)) throw Error('Missing CSV column: ' + keys.join('/'))
    return index
  }
  const n = col('หมายเลขขบวนรถ', 'train_no'),
    s = col('สถานี', 'station'),
    a = col('arrival_time'),
    d = col('departure_time')
  return { headers, data, n, s, a, d }
}

// Summarize input quality without publishing source rows or assuming that
// each train number represents one unique passenger service.
export function auditCsv(text) {
  const { headers, data, n, s, a, d } = columns(text)
  const trainIds = new Set(),
    stationNames = new Set(),
    stops = new Set(),
    formats = new Map()
  let invalidRows = 0,
    repeatedStops = 0,
    invalidTimes = 0,
    untimedRows = 0
  for (const row of data) {
    if (row.length !== headers.length || !row[n] || !row[s]) {
      invalidRows++
      continue
    }
    trainIds.add(row[n])
    stationNames.add(row[s])
    const key = JSON.stringify([row[n], row[s]])
    if (stops.has(key)) repeatedStops++
    stops.add(key)
    if ([row[a], row[d]].every((x) => !x || x === '-')) untimedRows++
    for (const value of [row[a], row[d]]) {
      try {
        clock(value)
      } catch {
        invalidTimes++
        const pattern = value
          .slice(0, 20)
          .replace(/\d/g, 'D')
          .replace(/[^D:. +/-]/g, '?')
        if (formats.size < 16 || formats.has(pattern))
          formats.set(pattern, (formats.get(pattern) ?? 0) + 1)
      }
    }
  }
  return {
    rows: data.length,
    uniqueTrainIds: trainIds.size,
    uniqueStationNames: stationNames.size,
    invalidRows,
    repeatedStops,
    untimedRows,
    invalidTimes,
    invalidPatterns: Object.fromEntries(formats),
  }
}

export function parseCsv(text) {
  const { headers, data, n, s, a, d } = columns(text)
  const trains = new Map(),
    labels = {}
  for (const row of data) {
    const train = row[n],
      name = row[s]
    if (!train || !name || row.length !== headers.length) throw Error('Invalid CSV row')
    const id = Object.keys(names).find((k) => names[k].includes(name) || k === name) || 'TH:' + name
    labels[id] = names[id] || Array(langs.length).fill(name)
    const arrival = clock(row[a]),
      departure = clock(row[d])
    if (!arrival && !departure) throw Error('Station has no time')
    if (!trains.has(train)) trains.set(train, [])
    const stops = trains.get(train)
    if (stops.some((stop) => stop.id === id))
      throw Error('Duplicate station or multiple patterns for train ' + train)
    stops.push({ id, arrival, departure })
  }
  if (!trains.size) throw Error('Empty timetable')
  const services = Array.from(trains, ([train, stops]) => {
    if (stops.length < 2 || !stops[0].departure || !stops.at(-1).arrival)
      throw Error('Incomplete route for ' + train)
    return { train, stops: sequence(stops), source: 'operator_csv', schemaReference: catalog }
  })
  return { services, labels }
}
