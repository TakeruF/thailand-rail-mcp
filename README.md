# Thailand Rail MCP

[ภาษาไทย](docs/th.md) · English · [日本語](docs/ja.md) · [简体中文](docs/zh-CN.md) · [繁體中文](docs/zh-Hant.md) · [한국어](docs/ko.md) · [Bahasa Indonesia](docs/id.md) · [Tiếng Việt](docs/vi.md)

Search multilingual station names, compare direct trains and inspect overnight journeys. This independent, read-only server works offline. It never books tickets or checks inventory.

## Quick start

For local stdio, run these commands from the project root with Node.js 22 or later.

```sh
npm ci
npm run build
node config.mjs en
```

Merge the printed entry into your client's `mcpServers`. The client starts `node dist/server.mjs`. Use `MCP_LANG` for tool descriptions and default replies, or `lang` for individual requests. The default is Thai. The example selects English.

## v0.4.0 · Streamable HTTP

The same six tools work over stdio and at `/mcp`. SDK 2.5.0 supports both MCP 2026-07-28 discovery and the 2025-11-25 initialization handshake. Each HTTP request is independent. Use `/mcp?lang=en` to get English tool descriptions and replies. The default is Thai. A tool's `lang` argument overrides the reply language for that call.

### Deploy to EdgeOne

1. Import the repository into EdgeOne Makers from the root of `main`. Choose acceleration outside mainland China. The build uses `edgeone.json`, with static files in `public` and the Cloud Function in Singapore (`ap-singapore`). On a Free plan, remove `cloudFunctions.overseasRegions` to use the same default region.
2. Set a unique random `MCP_TOKEN` in the function runtime environment. Use at least 32 characters without whitespace. Generate it with `openssl rand -hex 32` and store it in a secret manager. Keep it out of URLs and source control. Set `MCP_LANG` if needed. Leave `SRT_CSV` unset to use the included timetable.
3. After deployment, connect a Streamable HTTP client to `https://your-domain/mcp` with `Authorization: Bearer <token>`. The client must support custom headers. The server uses a static bearer token and has no OAuth login.

Missing configuration returns 503. Invalid credentials return 401. To offer anonymous access, configure rate limits at the edge first, remove the token and explicitly set `MCP_PUBLIC=true`. Requests are limited to 64 KiB. If an Origin header is present, it must match the endpoint's origin. Disable caching for `/mcp`.

### Test calls

```sh
npm run check
```

This builds the project, runs the test suite, starts a temporary authenticated loopback server and exercises all six tools with the bundled timetable. To test a deployment, set the matching token in your shell environment and substitute your own endpoint below.

```sh
MCP_URL=https://example.org/mcp npm run smoke
```

Use `npm run http` to keep a local server running at `http://127.0.0.1:8787/mcp`. The same access settings apply. When upgrading the SDK, update the client and server together, rerun `npm run check` and verify the negotiated protocol. Run `node check-timetable.mjs --official` separately to inspect the upstream CSV without activating it.

## search_round_trips

Find direct round trips with a minimum stay at the destination. The default is a day trip. Use returnDate for another day. homeBy limits arrival back at the starting station on that date. Stay includes local travel. The optional check below inspects an operator CSV without installing it. Convert Windows-874 input to UTF-8 before setting SRT_CSV. File structure alone cannot establish valid passenger service.

```json
{
  "from": "Bangkok",
  "to": "Pattaya",
  "date": "2026-12-26",
  "minStayMinutes": 240,
  "homeBy": "19:00"
}
```

```sh
node check-timetable.mjs --official
```

## Examples

| Tool | Example |
|---|---|
| search_stations | `{"query":"เชียงใหม่"}` |
| search_trains | `{"from":"Bangkok","to":"Chiang Mai","date":"2026-12-31","after":"18:00","sort":"duration"}` |
| get_train_details | `{"train":"9"}` |

Dates use the Gregorian calendar. The search date is the local boarding date in Asia/Bangkok. Arrival day 1 means the next day. Train detail offsets are relative to the first listed stop. Bangkok resolves by destination. Use HLP for Hua Lamphong and KTA for Krung Thep Aphiwat. IDs are local aliases. Sort by departure, arrival or duration.

The reference set covers 30 trains at 44 selected stations including Pattaya, Ubon Ratchathani, Nong Khai and Vientiane (Khamsavath). Data was checked on 26 December 2026 against [Thai Tracks](https://www.thaitracks.com/), [Southeast Asia Trains](https://southeastasiatrains.com/) and [Thailand Trains](https://www.thailandtrains.com/). Each result links to its source. Services 997 and 998 cover the Bangkok–Pattaya segment only. With a date, they appear on weekends only. Without a date, operatingWeekdays uses Sunday 0 and Saturday 6. Coverage is partial. Verify availability, operating days and times with [SRT](https://dticket.railway.co.th/) before travel.

- get_station_departures lists departures from one station. Try `{"query":"Bangkok","after":"17:00"}` to see both terminals.
- search_connections finds one change at the same station. Try `{"from":"Chiang Mai","to":"Hua Hin","date":"2026-12-31","minTransfer":45,"maxTransfer":360}`. Wait limits are inclusive in minutes. Results use the earliest arrival first, retaining one interchange per train pair. Connections are not guaranteed.

## Local CSV

Set SRT_CSV in the server environment to an absolute path. This **replaces** the built-in dataset. File paths cannot be supplied through MCP. The importer targets columns from the [SRT data dictionary](https://datagov.mot.go.th/en/dataset/after32/resource/da06de08-1c8d-4ecd-88f1-67652f65cb95). The official check tries SRT first, then the Ministry of Transport [catalog export](https://datagov.mot.go.th/datastore/dump/da06de08-1c8d-4ecd-88f1-67652f65cb95) for the same resource if download or validation fails. The mirror may be older. The report records failures separately and never installs either file. Prepare the data before importing.

- Use UTF-8, comma separators, a header and quoted fields for embedded commas. Train and station columns accept หมายเลขขบวนรถ and สถานี or train_no and station. Use arrival_time and departure_time in HH:mm or HH:mm:ss. Seconds are discarded.
- Select one valid passenger timetable per train number. Keep passenger calls only, in route order, without repeated stations. Provide departure at origin and arrival at destination. A decreasing clock advances one day.
- Check your file against current schedules. This importer does not interpret service calendars, cancellations or operating rules. Unknown stations retain their source names in all languages. Invalid files stop startup.

For development run `npm ci`, `npm test` and `npm run build`. Tests include an SDK stdio client, CSV fixtures, date rollover and multilingual search.
