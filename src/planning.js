import { columns } from './csv.js'

export const resource =
  'https://datagov.mot.go.th/en/dataset/after32/resource/da06de08-1c8d-4ecd-88f1-67652f65cb95'
export const mirror =
  'https://datagov.mot.go.th/datastore/dump/da06de08-1c8d-4ecd-88f1-67652f65cb95'

// Absolute seconds from day zero. The export uses e.g. "1  0:05:00" and "2 10:00:00".
export function seconds(text) {
  if (!text) return null
  const match = /^(?:([0-9])\s+)?(\d{1,2}):([0-5]\d):([0-5]\d)$/.exec(text)
  if (!match || +match[2] > 23) throw Error('Invalid SRT clock')
  return +(match[1] || 0) * 86400 + +match[2] * 3600 + +match[3] * 60 + +match[4]
}

// Keep only routing facts. Preserve all original IDs and visit order, including passes.
export function compilePlan(text) {
  const { headers, data, n, s, a, d } = columns(text)
  const field = (name) => {
    const i = headers.indexOf(name)
    if (i < 0) throw Error('Missing field ' + name)
    return i
  }
  const code = field('อักษรย่อ'),
    type = field('stop_type'),
    day = field('public_day_of_operation')
  const stations = new Map(),
    trains = new Map()
  for (const [index, r] of data.entries()) {
    const id = r[code],
      train = r[n],
      name = r[s],
      kind = r[type]
    if (
      r.length !== headers.length ||
      !id ||
      !name ||
      !train ||
      !r[d] ||
      !['Scheduled stop', 'No stop'].includes(kind) ||
      (kind === 'Scheduled stop' && !r[a]) ||
      (kind === 'No stop' && r[a])
    )
      throw Error('Invalid planning row ' + (index + 2))
    if (stations.has(id) && stations.get(id) !== name) throw Error('Ambiguous station code ' + id)
    stations.set(id, name)
    if (!trains.has(train)) trains.set(train, [])
    const arr = seconds(r[a]),
      dep = seconds(r[d])
    if (arr !== null && arr > dep) throw Error('Invalid dwell on row ' + (index + 2))
    trains
      .get(train)
      .push([id, arr, dep, kind === 'Scheduled stop' ? 1 : 0, r[day] === 'Daily' ? 1 : 0])
  }
  if (!trains.size) throw Error('Empty official timetable')
  return { format: 1, stations: [...stations], trains: [...trains] }
}
