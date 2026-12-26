# Thailand Rail MCP

[ภาษาไทย](docs/th.md) · English · [日本語](docs/ja.md) · [简体中文](docs/zh-CN.md) · [繁體中文](docs/zh-Hant.md) · [한국어](docs/ko.md) · [Bahasa Indonesia](docs/id.md) · [Tiếng Việt](docs/vi.md)

Search multilingual station names, compare direct trains and inspect overnight journeys. This independent, read-only server runs offline after the build. It never books tickets or checks inventory.

## Quick start

For local stdio, run these commands from the project root with Node.js 22 or later.

```sh
npm ci
npm run build
node config.mjs en
```

Merge the printed entry into your client's `mcpServers`. The client starts `node dist/server.mjs`. Use `MCP_LANG` for tool descriptions and default replies, or `lang` for individual requests. The default is Thai. The example selects English.

## v0.6.0 · Station names

The official build supports all 648 station codes in the December 2026 plan. Search in Thai, English, Japanese, Simplified Chinese, Traditional Chinese, Korean, Indonesian or Vietnamese. Choose the reply language independently with `lang`. Train details, departure boards and route searches share the same station dictionary.

| Tool | Arguments | Result |
|---|---|---|
| search_stations | `{"query":"北碧站","lang":"ja"}` | カンチャナブリー · กาญจนบุรี · KCB |
| search_stations | `{"query":"Stasiun Kanchanaburi","lang":"th"}` | กาญจนบุรี |
| search_stations | `{"query":"Ga Kanchanaburi","lang":"ko"}` | 깐짜나부리 |
| search_stations | `{"query":"Khlong Sai"}` | Two choices, คลองไทร and คลองทราย |
| search_trains | `{"from":"กาญจนบุรี","to":"桂河大橋","lang":"ja"}` | Kanchanaburi to the River Kwai Bridge |

Use the returned `srtCode` with the `SRT:` prefix to select a specific station, for example `SRT:KOI`. `localName` is the Thai label. `sourceName` preserves the operating plan spelling. Japanese, Chinese and Korean include project transliterations, which may differ from signage. English, Indonesian and Vietnamese use Latin-script station names. The search accepts station prefixes and suffixes, hiragana, katakana, Thai and Arabic numerals, and variants of Latin spellings.

### Sources and verification

The [station dictionary](src/station-names.json) joins the plan code and source name to Thai, Japanese, Simplified Chinese, Traditional Chinese, Korean and Latin labels, followed by optional aliases. The plan includes operational points and some sites absent from the passenger directory. A searchable name alone does not imply passenger service.

Thai names were checked against the [State Railway of Thailand passenger directory](https://datagov.mot.go.th/en/dataset/after16), published by SRT through the Ministry of Transport. On 26 December, 635 of 648 Thai labels matched that directory literally. The remaining 13 use these conventions.

- BKK and LBR use the familiar terminal and city labels. YMRE and YMRN distinguish the two Yommarat points by direction. PBT and PBS indicate the side of the Thai–Malaysian border.
- BTA, CLD, KHY, KLM, NOH, NOR and WPU use names cross-checked with the [station and halt list by Wikipedia contributors](https://en.wikipedia.org/w/index.php?title=List_of_railway_stations_in_Thailand&oldid=1369510810) ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)). The project also uses alternative romanizations from that list. The project matched codes and added language-specific labels and aliases.

Run `node scripts/station-directory.mjs` for an optional spelling comparison. `npm run test:official` calls every station in eight languages on both transports and verifies the original names. The build never downloads language data at runtime.

## SRT operating plan

The first build downloads the [Ministry of Transport export](https://datagov.mot.go.th/en/dataset/after32/resource/da06de08-1c8d-4ecd-88f1-67652f65cb95). The 26 December 2026 import has 491 distinct train IDs, 648 station codes and 21,841 rows. These are planned movements. Check passenger service, dates and seats with [SRT](https://dticket.railway.co.th/).

| What to look up | Tool | Arguments |
|---|---|---|
| All train IDs | list_official_trains | `{"limit":50,"offset":0}` |
| IDs beginning with D. | list_official_trains | `{"prefix":"D."}` |
| A train including passing points | get_train_details | `{"dataset":"official","train":"9","includePasses":true}` |
| Second working under a shared ID | get_train_details | `{"dataset":"official","train":"722","section":2}` |
| Exact station code | search_stations | `{"query":"SRT:DMK","dataset":"official"}` |
| An overnight trip from Bang Sue Junction | search_trains | `{"from":"SRT:BSJ","to":"SRT:CGM","dataset":"official","date":"2026-12-31"}` |
| Selected cross-border stops | get_train_details | `{"dataset":"reference","train":"133"}` |

Use `nextOffset` until it is null. Preserve punctuation in IDs such as `501(2)`, `D.655` and `607.`. The optional `category` filter follows a conservative [train numbering convention](https://openjicareport.jica.go.jp/pdf/12389565.pdf#page=174).

| Category | IDs in this import | Included in passenger searches |
|---|---:|---|
| passenger_candidate | 180 | Yes, numbers 1–499 and the two reference weekend services 997 and 998 |
| freight_range | 162 | No, plain numbers 500–899 |
| unclassified | 149 | No, including compound IDs |

All 491 IDs are available for detail lookup. The numbering convention cannot confirm passenger access at individual stops. The plan records `verifiedForDate: false` and `passengerServiceConfirmed: false`. The origin's day label is informational. The weekend filter for 997 and 998 comes from the reference timetable.

- `dataset` defaults to `auto`. It prefers the official plan. A reference-only station such as Vientiane switches the entire journey to the selected-stop reference. Train 133 ends at Nong Khai in the plan. Its reference entry continues to Vientiane. Use `official` or `reference` to pin the source. The response identifies the dataset.
- Use `SRT:` for exact source codes. Local DMK means Don Mueang, while SRT:DMK identifies Dong Maku. BSJ is Bang Sue Junction. KTA is a reference ID for Krung Thep Aphiwat. They are separate stations. Unknown future stations keep the original name with `nameFallback: true`.
- Times in the plan retain seconds and explicit day offsets, including day 2. An initial departure marked `No stop` is treated as an origin. Intermediate passes are hidden unless requested and cannot be used for boarding or transfers. The last departure placeholder is discarded.
- Identical visits collapse. Later returns to the same station are retained. A backward jump in absolute time splits a train into separate sections. IDs 721 and 722 each have two. Without a section argument, a multi-section result contains `sections` instead of a through itinerary.

### Build and refresh

`npm run build` uses the local snapshot if present. `npm run build:official` refreshes it and rebuilds the standalone server. To use a complete UTF-8 export downloaded separately, run `SRT_PLAN_FILE=/absolute/path/plan.csv npm run build:official`. An invalid or incomplete refresh fails before replacing the previous snapshot. The source CSV stays outside Git. Rebuild and restart the server after updates.

`npm run build:offline` skips the download. Without a previous snapshot it uses the 30-train reference and official-only requests return `official_plan_unavailable`. EdgeOne runs `npm run build:official` and requires network access to the ministry during the build. No call downloads a timetable at runtime.

## Streamable HTTP

The same seven tools work over stdio and at `/mcp`. SDK 2.5.0 supports both MCP 2026-07-28 discovery and the 2025-11-25 initialization handshake. Each HTTP request is independent. Use `/mcp?lang=en` to get English tool descriptions and replies. The default is Thai. A tool's `lang` argument overrides the reply language for that call.

### Deploy to EdgeOne

1. Import the repository into EdgeOne Makers from the root of `main`. Choose acceleration outside mainland China. The build uses `edgeone.json`, with static files in `public` and the Cloud Function in Singapore (`ap-singapore`). On a Free plan, remove `cloudFunctions.overseasRegions` to use the same default region.
2. Set a unique random `MCP_TOKEN` in the function runtime environment. Use at least 32 characters without whitespace. Generate it with `openssl rand -hex 32` and store it in a secret manager. Keep it out of URLs and source control. Set `MCP_LANG` if needed. Leave `SRT_CSV` unset to use the official plan.
3. After deployment, connect a Streamable HTTP client to `https://your-domain/mcp` with `Authorization: Bearer <token>`. The client must support custom headers. The server uses a static bearer token and has no OAuth login.

Missing configuration returns 503. Invalid credentials return 401. To offer anonymous access, configure rate limits at the edge first, remove the token and explicitly set `MCP_PUBLIC=true`. Requests are limited to 64 KiB. If an Origin header is present, it must match the endpoint's origin. Disable caching for `/mcp`.

### Test calls

```sh
npm run check
npm run test:official
```

The first command runs the offline regression suite and calls the tools on a temporary authenticated loopback server. The second requires an official build. It checks every ID over bundled stdio and authenticated HTTP, looks up all station codes, checks each passenger candidate by its endpoints and exercises all seven tools. To test a deployment, set the matching token in your shell environment and substitute your own endpoint below.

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

With `dataset: "reference"`, the reference set covers 30 trains at 44 selected stations including Pattaya, Ubon Ratchathani, Nong Khai and Vientiane (Khamsavath). Data was checked on 26 December 2026 against [Thai Tracks](https://www.thaitracks.com/), [Southeast Asia Trains](https://southeastasiatrains.com/) and [Thailand Trains](https://www.thailandtrains.com/). Each result links to its source. Services 997 and 998 cover the Bangkok–Pattaya segment only. With a date, they appear on weekends only. Without a date, operatingWeekdays uses Sunday 0 and Saturday 6. Coverage is partial. Verify availability, operating days and times with [SRT](https://dticket.railway.co.th/) before travel.

- get_station_departures lists departures from one station. Try `{"query":"Bangkok","after":"17:00"}` to see both terminals.
- search_connections finds one change at the same station. Try `{"from":"Chiang Mai","to":"Hua Hin","date":"2026-12-31","minTransfer":45,"maxTransfer":360}`. Wait limits are inclusive in minutes. Results use the earliest arrival first, retaining one interchange per train pair. Connections are not guaranteed.

## Local CSV

For a custom passenger-only file, set `SRT_CSV` in the server environment to an absolute path. This **replaces** both built-in datasets and disables the official inventory. Use `SRT_PLAN_FILE` at build time for the full ministry export. File paths cannot be supplied through MCP. The importer targets columns from the [SRT data dictionary](https://datagov.mot.go.th/en/dataset/after32/resource/da06de08-1c8d-4ecd-88f1-67652f65cb95). The official check tries SRT first, then the Ministry of Transport [catalog export](https://datagov.mot.go.th/datastore/dump/da06de08-1c8d-4ecd-88f1-67652f65cb95) for the same resource if download or validation fails. The mirror may be older. The report records failures separately and never installs either file. Prepare the data before importing.

- Use UTF-8, comma separators, a header and quoted fields for embedded commas. Train and station columns accept หมายเลขขบวนรถ and สถานี or train_no and station. Use arrival_time and departure_time in HH:mm or HH:mm:ss. Seconds are discarded.
- Select one valid passenger timetable per train number. Keep passenger calls only, in route order, without repeated stations. Provide departure at origin and arrival at destination. A decreasing clock advances one day.
- Check your file against current schedules. This importer does not interpret service calendars, cancellations or operating rules. Unknown stations retain their source names in all languages. Invalid files stop startup.

For development run `npm ci`, `npm test` and `npm run build`. Tests include an SDK stdio client, CSV fixtures, date rollover and multilingual search.
