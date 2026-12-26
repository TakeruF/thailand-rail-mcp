// Summarize the planning export without copying the source file into the repository.
import { readFileSync } from 'node:fs'
import { columns } from '../src/csv.js'
import { names } from '../src/data.js'
const { headers, data, n, s, a, d } = columns(readFileSync(process.argv[2], 'utf8'))
const index = (field) => headers.indexOf(field)
const tally = (list) => {
  const counts = new Map()
  for (const key of list) counts.set(key, (counts.get(key) || 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1])
}
const trains = new Map()
for (const r of data) {
  if (!trains.has(r[n])) trains.set(r[n], [])
  trains.get(r[n]).push(r)
}
const report = (metric, x) => console.log(metric, JSON.stringify(x))
report('Headers', headers)
report('Overview', [data.length, trains.size, new Set(data.map((r) => r[s])).size])
for (const k of [
  'stop_type',
  'name_of_train_type',
  'public_day_of_operation',
  'print_arrival',
  'print_departure',
  'route_เส้นทางแต่ละสาย',
  'อักษรย่อ',
  'train_route',
  'ขบวนรถต้นแบบ',
  'fixation_of_arrival_or_departure_time',
]) {
  const i = index(k)
  const counts = tally(data.map((r) => r[i]))
  report(k, [counts.length, counts.slice(0, 18)])
}
const at = index('stop_type'),
  tp = index('name_of_train_type'),
  ab = index('อักษรย่อ')
report('By train type', tally(Array.from(trains.values(), (g) => g[0][tp])))
report(
  'By stop and display',
  tally(
    data.map((r) =>
      [r[at], r[index('print_arrival')], r[index('print_departure')], !!r[a], !!r[d]].join('|'),
    ),
  ).slice(0, 30),
)
const times = data.flatMap((r) => [r[a], r[d]]).filter(Boolean)
report('Clocks', [
  tally(times.map((t) => (t.includes(' ') ? t.split(' ')[0] : 'local'))),
  times.slice(0, 9),
  times.filter((t) => t.includes(' ')).slice(0, 8),
])
const describe = (r) => [
  r[s],
  r[ab],
  r[a],
  r[d],
  r[at],
  r[index('print_arrival')],
  r[index('print_departure')],
]
const repeats = [],
  anomalies = []
function seconds(v) {
  const m = v.match(/^(?:(\d+)\s+)?(\d+):(\d+):(\d+)$/)
  return m ? +(m[1] || 0) * 86400 + +m[2] * 3600 + +m[3] * 60 + +m[4] : NaN
}
for (const [train, g] of trains) {
  let previous = -1
  const seen = new Map()
  for (const [i, r] of g.entries()) {
    if (seen.has(r[s]))
      repeats.push([train, seen.get(r[s]), i, ...[g[seen.get(r[s])], r].map(describe)])
    seen.set(r[s], i)
    for (const clock of [r[a], r[d]].filter(Boolean)) {
      const t = seconds(clock)
      if (!Number.isFinite(t) || t < previous) anomalies.push([train, i, previous, clock])
      previous = t
    }
  }
}
report('Repeated calls', repeats.slice(0, 32))
report('Nonmonotonic', [anomalies.length, anomalies.slice(0, 16)])
report(
  'Endpoints',
  tally(
    Array.from(trains.values(), (g) =>
      [g[0][at], g.at(-1)[at], !!g[0][a], !!g.at(-1)[d]].join('|'),
    ),
  ),
)
report('Service IDs', [...trains.keys()])
const keys = ['9', '10', '133', '997', '283', '201', '1', '3', '7', '37', '31']
for (const train of new Set([...keys, ...[...trains.keys()].slice(0, 2)])) {
  const g = trains.get(train)
  if (g)
    report('Sample ' + train, [
      g.length,
      g[0][tp],
      ...g.slice(0, 3).map(describe),
      ...g.slice(-2).map(describe),
    ])
}
const stations = [...new Set(data.map((r) => r[s]))]
report(
  'Aliases missing',
  Object.entries(names)
    .filter(([id, v]) => !v.some((n) => stations.includes(n)))
    .map(([id, v]) => [id, v[0]]),
)
report('Common origins', tally([...trains.values()].map((g) => g[0][s])).slice(0, 44))
