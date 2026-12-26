import { localServer } from './local.js'

const server = localServer(process.env)
server.listen(Number(process.env.PORT || 8787), '127.0.0.1', () => {
  console.log('http://127.0.0.1:' + server.address().port + '/mcp')
})
