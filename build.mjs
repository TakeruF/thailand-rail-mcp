// Rebuild with esbuild 0.28.2 installed in the development environment.
import { build } from 'esbuild'
import { readFileSync, writeFileSync, chmodSync } from 'node:fs'
const outfile = 'dist/server.mjs'
const { metafile } = await build({
  entryPoints: ['src/server.js'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  banner: {
    js: "import {createRequire as _createRequire} from 'node:module';const require=_createRequire(import.meta.url);",
  },
  outfile,
  metafile: true,
  legalComments: 'inline',
})
chmodSync(outfile, 0o755)
const packages = new Set(
  Object.keys(metafile.inputs)
    .map((file) => file.match(/^node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0])
    .filter(Boolean),
)
const notices = [...packages].sort().map((dir) => {
  const { name, version } = JSON.parse(readFileSync(dir + '/package.json'))
  return name + ' ' + version + '\n\n' + readFileSync(dir + '/LICENSE', 'utf8')
})
writeFileSync('dist/THIRD-PARTY.txt', notices.join('\n\n'))
