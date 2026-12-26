import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync('package.json'))
const thai = pkg.name === 'thailand-rail-mcp'
test(
  'SDK initializes, lists localized tools, validates input and calls over stdio',
  { timeout: 12000 },
  async () => {
    const client = new Client({ name: 'integration', version: '1' })
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [process.env.SERVER_ENTRY || 'src/server.js'],
      env: { MCP_LANG: 'zh-TW' },
    })
    try {
      await client.connect(transport)
      const { tools } = await client.listTools()
      assert.equal(tools.length, 6)
      assert.ok(tools.every((tool) => tool.annotations.readOnlyHint))
      assert.match(tools[0].description, thai ? /查詢車站/ : /當地時間/)
      const name = thai ? 'search_trains' : 'compare_crossings'
      const args = thai
        ? { from: 'バンコク', to: 'เชียงใหม่', after: '18:00' }
        : { from: 'hk', to: 'sz', at: '2027-01-01T02:00' }
      const response = await client.callTool({ name, arguments: args })
      assert.ok(!response.isError)
      const value = response.structuredContent
      assert.equal(thai ? value.to.name : value.results[0].name, thai ? '清邁' : '羅湖')
      const localized = await client.callTool({ name, arguments: { ...args, lang: 'zh-HK' } })
      assert.deepEqual(localized.structuredContent, value)
      const bad = await client.callTool({
        name,
        arguments: { ...args, ...(thai ? { date: '2026-02-30' } : { at: '2026-02-29T23:03' }) },
      })
      assert.ok(bad.isError)
    } finally {
      await client.close()
    }
  },
)
const locales = thai
  ? ['th', 'en', 'ja', 'zh-CN', 'zh-HK', 'ko-KR', 'vi-VN', 'id-ID']
  : ['zh-CN', 'zh-HK', 'en', 'ja', 'ko-KR']
for (const locale of locales)
  test('localized MCP tools ' + locale, { timeout: 12000 }, async () => {
    const client = new Client(
      { name: 'locale', version: '1' },
      { versionNegotiation: { mode: 'auto' } },
    )
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [process.env.SERVER_ENTRY || 'src/server.js'],
      env: { MCP_LANG: locale },
    })
    try {
      await client.connect(transport)
      assert.equal(client.getProtocolEra(), 'modern')
      assert.equal(client.getServerVersion().version, pkg.version)
      const tools = (await client.listTools()).tools
      for (const tool of tools) {
        assert.ok(tool.description?.length)
        if (locale === 'ko-KR') assert.match(tool.description, /[가-힣]/u)
      }
      const name = thai ? 'search_connections' : 'plan_crossing'
      const args = thai
        ? { from: 'Chiang Mai', to: 'Hua Hin', date: '2026-12-27' }
        : { from: 'hk', to: 'sz', at: '2026-12-28T12:00' }
      const reply = await client.callTool({ name, arguments: args })
      assert.ok(!reply.isError)
      const data = reply.structuredContent
      assert.ok(data.note && data.results.length)
      const added = await client.callTool(
        thai
          ? {
              name: 'search_round_trips',
              arguments: { from: 'Bangkok', to: 'Pattaya', date: '2026-12-26' },
            }
          : {
              name: 'search_mainland_trains',
              arguments: { to: '广州', at: '2026-12-28T09:00', preview: true },
            },
      )
      assert.ok(!added.isError, JSON.stringify(added.content))
      assert.equal(
        thai
          ? added.structuredContent.results[0].stayMinutes
          : added.structuredContent.routes.length,
        thai ? 433 : 3,
      )
      if (locale === 'ko-KR') assert.match(data.note, /[가-힣]/u)
      if (locale === 'vi-VN') assert.match(data.note, /Lịch tàu/)
      if (locale === 'id-ID') assert.match(data.note, /Jadwal/)
    } finally {
      await client.close()
    }
  })
