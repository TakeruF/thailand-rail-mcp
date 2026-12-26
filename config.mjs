import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
const { name } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)))
const entry = fileURLToPath(new URL('./dist/server.mjs', import.meta.url))
const lang = process.argv[2] || (name === 'thailand-rail-mcp' ? 'th' : 'zh-CN')
console.log(
  JSON.stringify(
    {
      mcpServers: {
        [name]: {
          command: process.execPath,
          args: [entry],
          env: { MCP_LANG: lang },
        },
      },
    },
    null,
    2,
  ),
)
