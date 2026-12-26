import { readFileSync, writeFileSync, existsSync, renameSync, mkdirSync } from 'node:fs'
import { compilePlan, mirror, resource } from '../src/planning.js'
import { normalize } from '../src/normalize.js'
const output = 'dist/srt.json'
mkdirSync('dist', { recursive: true })
if (
  process.argv.includes('--cached') &&
  !process.env.SRT_PLAN_FILE &&
  existsSync(output) &&
  JSON.parse(readFileSync(output, 'utf8'))
) {
  console.log('Using cached SRT export')
} else if (process.argv.includes('--offline')) {
  if (!existsSync(output)) writeFileSync(output, 'null\n')
} else {
  const file = process.env.SRT_PLAN_FILE
  const plan = file ? compilePlan(readFileSync(file, 'utf8')) : await download()
  const { stats, services } = normalize(plan)
  const rows = stats.sourceRows
  console.log(
    'Official export',
    JSON.stringify({
      trains: plan.trains.length,
      stations: plan.stations.length,
      rows,
      candidateServices: services.length,
      ...stats,
    }),
  )
  if (plan.trains.length < 491 || plan.stations.length < 648 || rows < 21841)
    throw Error('Incomplete planning data, keeping the previous copy')
  const snapshot = { ...plan, resource, importedAt: new Date().toISOString() }
  writeFileSync(output + '.tmp', JSON.stringify(snapshot) + '\n')
  renameSync(output + '.tmp', output)
}
async function download() {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(mirror, { signal: AbortSignal.timeout(70000), redirect: 'error' })
      if (!r.ok) {
        await r.body?.cancel()
        throw Error('HTTP ' + r.status)
      }
      let size = 0
      const parts = []
      for await (const chunk of r.body) {
        size += chunk.length
        if (size > 25 * 1024 * 1024) throw Error('SRT resource too large')
        parts.push(chunk)
      }
      return compilePlan(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(parts)))
    } catch (e) {
      if (
        attempt === 2 ||
        !(e.cause || e.name === 'TimeoutError' || e.message.startsWith('HTTP 5'))
      )
        throw e
      console.warn('Retrying MOT export', e.cause?.code || e.name)
      await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)))
    }
  }
}
