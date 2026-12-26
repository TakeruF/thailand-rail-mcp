import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'

export async function serve(name, languages, tools, fieldsByLocale = {}) {
  const synonyms = {
    'ko-KR': 'ko',
    'en-US': 'en',
    'ja-JP': 'ja',
    ...(languages.includes('th') ? { 'th-TH': 'th', 'id-ID': 'id', 'vi-VN': 'vi' } : {}),
    'zh-Hant': 'zh-TW',
    'zh-HK': 'zh-TW',
    'zh-MO': 'zh-TW',
    'zh-Hans': 'zh-CN',
  }
  const normalized = (value) => (Object.hasOwn(synonyms, value) ? synonyms[value] : value)
  const configured = normalized(process.env.MCP_LANG)
  const locale = languages.includes(configured) ? configured : languages[0]
  const server = new McpServer({ name, version: '0.3.0' })
  for (const [id, descriptions, fields, run, online = false] of tools) {
    server.registerTool(
      id,
      {
        description: descriptions[languages.indexOf(locale)],
        inputSchema: {
          ...Object.fromEntries(
            Object.entries(fields).map(([key, field]) => {
              const translated =
                id === 'search_mainland_trains' ? undefined : fieldsByLocale[locale]?.[key]
              return [key, translated ? field.describe(translated) : field]
            }),
          ),
          lang: z.enum([...languages, ...Object.keys(synonyms)]).default(locale),
        },
        annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: online },
      },
      async (args) => {
        const value = await run({ ...args, lang: normalized(args.lang) })
        return {
          content: [{ type: 'text', text: JSON.stringify(value) }],
          structuredContent: value,
          isError: Boolean(value.error),
        }
      },
    )
  }
  await server.connect(new StdioServerTransport())
}
