// Operator-only import check. Never changes the active timetable or saves a download.
import { readFile } from 'node:fs/promises'
import { parseCsv, catalog } from './src/csv.js'
import { pathToFileURL } from 'node:url'
const source =
  'https://gdc.railway.co.th/dataset/9a71a793-ff5f-4b9a-9950-cdafba84eee6/resource/da06de08-1c8d-4ecd-88f1-67652f65cb95/download/s30_.csv'
export function inspect(bytes) {
  if (bytes.length > 25 * 1024 * 1024) throw Error('File exceeds 25 MiB')
  if (bytes[0] === 80 && bytes[1] === 75)
    throw Error('Spreadsheet or ZIP received. Export passenger stops to CSV first.')
  let encoding = 'utf-8',
    text
  try {
    text = new TextDecoder(encoding, { fatal: true }).decode(bytes)
  } catch {
    encoding = 'windows-874'
    text = new TextDecoder(encoding, { fatal: true }).decode(bytes)
  }
  if (/^\s*</.test(text)) throw Error('Received HTML/XML instead of a CSV')
  const { services, labels } = parseCsv(text)
  const unusual = services.filter((t) => t.stops.at(-1).arrivalDay > 1).length
  return {
    readable: true,
    encoding,
    trainCount: services.length,
    stationCount: Object.keys(labels).length,
    unmappedStations: Object.keys(labels).filter((id) => id.startsWith('TH:')).length,
    multipleRollovers: unusual,
    verifiedForTravel: false,
    activated: false,
    catalog,
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const file = process.argv[2]
    if (!file) throw Error('Pass a local CSV path or --official')
    let bytes
    if (file === '--official') {
      const r = await fetch(source, { signal: AbortSignal.timeout(20000), redirect: 'error' })
      if (!r.ok) throw Error('HTTP ' + r.status)
      let size = 0
      const parts = []
      for await (const chunk of r.body) {
        size += chunk.length
        if (size > 25 * 1024 * 1024) throw Error('File exceeds 25 MiB')
        parts.push(chunk)
      }
      bytes = Buffer.concat(parts)
    } else bytes = await readFile(file)
    console.log(JSON.stringify(inspect(bytes), null, 2))
  } catch (e) {
    console.error(JSON.stringify({ error: e.cause?.code || e.message, catalog, activated: false }))
    process.exitCode = 1
  }
}
