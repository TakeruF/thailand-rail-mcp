# 태국 국철 MCP

[ภาษาไทย](th.md) · [English](../README.md) · [日本語](ja.md) · [简体中文](zh-CN.md) · [繁體中文](zh-Hant.md) · 한국어 · [Bahasa Indonesia](id.md) · [Tiếng Việt](vi.md)

GitHub에서 받은 소스는 프로젝트 루트에서 Node.js 22 이상으로 먼저 빌드하세요.

```sh
npm ci
npm run build
```

stdio 및 Streamable HTTP를 지원합니다. 한국어로 연결하려면 `/mcp?lang=ko`를 사용하세요. [EdgeOne · v0.6.0](../README.md#streamable-http)

## search_stations

648개 지점을 8개 언어로 검색할 수 있습니다. `search_stations`에 `{"query":"กาญจนบุรี","lang":"ko"}`를 입력하면 깐짜나부리(KCB)가 나옵니다. 같은 이름은 `SRT:KCB`처럼 코드로 구분하세요. 한국어, 일본어, 중국어 이름에는 자체 음역이 포함됩니다. 영어, 인도네시아어, 베트남어에는 로마자 역명을 사용합니다.

## list_official_trains

첫 `npm run build` 실행 시 태국 교통부의 운행 계획을 내려받습니다. `list_official_trains`로 열차 번호 491개를 조회하고 다음 페이지의 `offset`에 `nextOffset` 값을 넣으세요. 경로 검색에는 여객 열차로 추정되는 180개만 포함됩니다. 화물 번호대와 미분류 열차도 상세 조회할 수 있습니다. 운행일과 탑승 가능 여부는 별도로 확인하세요.

`get_train_details`에 `{"train":"9","dataset":"official","includePasses":true}`를 전달하면 통과 지점도 표시됩니다. 역 코드 648개 중 `SRT:BSJ`는 방스 분기역입니다. 주요 역 참고 시간표는 `dataset`에서 `reference`를 선택하세요.

## search_round_trips

직통 왕복 열차를 체류 시간이 긴 순으로 비교합니다. 기본값은 당일 왕복이며 returnDate로 돌아오는 날짜를 정할 수 있습니다. homeBy는 출발역으로 돌아올 시한입니다. 체류 시간에는 현지 이동도 포함됩니다. 아래 명령은 CSV를 검사하며 시간표를 교체하지 않습니다.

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

태국 북부·남부·동북부·동부 및 라오스 비엔티안 방면의 주요 역 44곳과 열차 30편을 검색할 수 있습니다. 인터넷 연결 없이 동작하는 비공식 조회 전용 서비스입니다.

## 연결

Node.js 22 이상에서 압축을 푼 폴더로 이동한 다음 `node config.mjs ko`를 실행하세요. 출력된 항목을 클라이언트의 mcpServers 설정에 추가하면 `node dist/server.mjs`가 표준 입출력으로 실행됩니다. 패키지를 별도로 설치할 필요가 없습니다. MCP_LANG은 도구 설명과 기본 응답 언어를 설정합니다. 개별 요청에서는 lang으로 언어를 바꿀 수 있습니다.

## 사용 예시

| 도구 | 입력 |
|---|---|
| search_stations | `{"query":"방콕"}` |
| search_trains | `{"from":"방콕","to":"비엔티안","date":"2026-12-31"}` |
| get_station_departures | `{"query":"치앙마이역","after":"17:00"}` |
| get_train_details | `{"train":"133"}` |
| search_connections | `{"from":"치앙마이","to":"후아힌","date":"2026-12-31","minTransfer":45}` |

방콕에서 파타야로 가는 열차는 후아람퐁역(HLP)에서, 치앙마이행은 끄룽텝 아피왓역(KTA)에서 출발합니다. 날짜는 현지 탑승일을 기준으로 입력하세요. 997·998편은 토요일과 일요일에만 표시됩니다. 날짜를 생략하면 주말 열차도 표시됩니다.

환승 검색은 같은 역에서 한 번 갈아타는 경로만 보여 줍니다. 실제 운행일과 환승, 좌석을 보장하지 않습니다. 출발 전 [태국 국철](https://dticket.railway.co.th/)에서 확인하세요.
