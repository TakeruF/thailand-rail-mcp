// Optional spelling audit against the SRT passenger station directory (after16).
// The directory is independent of the operating plan and has no plan station codes.
import { mkdirSync, writeFileSync } from 'node:fs'
import { rows } from '../src/csv.js'

const url = 'https://datagov.mot.go.th/datastore/dump/cfb766a9-7051-41af-b966-f2465843f641'
const response = await fetch(url, { signal: AbortSignal.timeout(45000), redirect: 'error' })
if (!response.ok) throw Error('Directory export HTTP ' + response.status)
const [header, ...data] = rows(await response.text())
const station = header.indexOf('ชื่อสถานีรถไฟ')
if (station < 0) throw Error('Unexpected station directory header ' + header.join(', '))
const names = [...new Set(data.map((row) => row[station]).filter((name) => /[ก-ฮ]/u.test(name)))]
if (!names.length) throw Error('Empty station directory')
console.log('Thai passenger station names', names.length)
mkdirSync('dist', { recursive: true })
writeFileSync('dist/station-names.json', JSON.stringify(names) + '\n')
