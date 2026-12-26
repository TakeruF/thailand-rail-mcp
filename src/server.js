#!/usr/bin/env node
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { createServer } from './tools.js'

serveStdio(() => createServer(process.env.MCP_LANG))
