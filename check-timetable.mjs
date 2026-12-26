// Operator-only import check. Never changes the active timetable or saves a download.
import { readFile } from 'node:fs/promises'
import { parseCsv, auditCsv, catalog } from './src/csv.js'
import { compilePlan, mirror } from './src/planning.js'
import { normalize } from './src/normalize.js'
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
  let parsed
  try {
    if (text.split('\n', 1)[0].includes('stop_type')) {
      const { records, labels, services, stats } = normalize(compilePlan(text))
      return {
        readable: true,
        encoding,
        format: 'official_plan',
        trainCount: records.size,
        stationCount: Object.keys(labels).length,
        candidateServices: services.length,
        ...stats,
        verifiedForTravel: false,
        activated: false,
        catalog,
      }
    }
    parsed = parseCsv(text)
  } catch (error) {
    try {
      error.audit = auditCsv(text)
    } catch {
      // Keep the original format error for data without the required columns.
    }
    throw error
  }
  const { services, labels } = parsed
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
async function download(url, request) {
  const r = await request(url, { signal: AbortSignal.timeout(20000), redirect: 'error' })
  if (!r.ok) {
    await r.body?.cancel()
    throw Error('HTTP ' + r.status)
  }
  let size = 0
  const parts = []
  for await (const chunk of r.body) {
    size += chunk.length
    if (size > 25 * 1024 * 1024) throw Error('File exceeds 25 MiB')
    parts.push(chunk)
  }
  return Buffer.concat(parts)
}

export async function inspectOfficial(request = fetch) {
  const attempts = []
  for (const url of [source, mirror]) {
    let bytes
    try {
      bytes = await download(url, request)
    } catch (e) {
      attempts.push({ url, stage: 'download', error: e.cause?.code || e.message })
      continue
    }
    try {
      return { ...inspect(bytes), url, attempts }
    } catch (e) {
      attempts.push({
        url,
        stage: 'validation',
        bytes: bytes.length,
        error: e.message.slice(0, 120),
        audit: e.audit,
      })
    }
  }
  return { readable: false, verifiedForTravel: false, activated: false, catalog, attempts }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const file = process.argv[2]
    if (!file) throw Error('Pass a local CSV path or --official')
    const report = file === '--official' ? await inspectOfficial() : inspect(await readFile(file))
    console.log(JSON.stringify(report, null, 2))
    if (!report.readable) process.exitCode = 1
  } catch (e) {
    console.error(
      JSON.stringify({
        error: e.cause?.code || e.message,
        audit: e.audit,
        catalog,
        activated: false,
      }),
    )
    process.exitCode = 1
  }
}
