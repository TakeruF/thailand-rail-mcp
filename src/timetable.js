import { names, references } from './data.js'
export { names }
export const langs = ['th', 'en', 'ja', 'zh-CN', 'zh-TW', 'ko', 'id', 'vi']
export const tr = (lang, values) => values[langs.indexOf(lang)]
export const verify = 'https://dticket.railway.co.th/'
export function minutes(clock) {
  return clockSeconds(clock) / 60
}
export function clockSeconds(clock) {
  const [h, m, s = 0] = clock.split(':').map(Number)
  return h * 3600 + m * 60 + s
}
export function sequence(stops) {
  let previous = -1,
    day = 0
  return stops.map(({ id, arrival, departure }) => {
    const offset = (clock) => {
      if (!clock) return null
      const m = minutes(clock)
      if (m < previous) day++
      previous = m
      return day
    }
    return { id, arrival, arrivalDay: offset(arrival), departure, departureDay: offset(departure) }
  })
}

export const bundled = references.map(({ stops, ...meta }) => ({
  ...meta,
  stops: sequence(stops.map(([id, arrival, departure]) => ({ id, arrival, departure }))),
}))
