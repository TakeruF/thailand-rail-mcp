# 泰國鐵路 MCP

[ภาษาไทย](th.md) · [English](../README.md) · [日本語](ja.md) · [简体中文](zh-CN.md) · 繁體中文 · [한국어](ko.md) · [Bahasa Indonesia](id.md) · [Tiếng Việt](vi.md)

從 GitHub 下載原始碼後，請先在專案根目錄使用 Node.js 22 或以上版本建置。

```sh
npm ci
npm run build
```

支援 stdio 與 Streamable HTTP。使用 `/mcp?lang=zh-HK` 即可切換至繁體中文。 [EdgeOne · v0.4.0](../README.md#v040--streamable-http)

## search_round_trips

依停留時間比較直達來回行程，預設即日來回。returnDate 可指定回程日期。homeBy 是最遲返回出發站的時間。停留時間包含當地交通。下方指令只檢查 CSV 格式，不會取代時間表。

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

在解壓縮後的目錄使用 Node.js 22 或以上版本執行 `node config.mjs zh-HK`，將輸出的設定加入用戶端的 mcpServers。用戶端會透過 stdio 啟動 `node dist/server.mjs`。無需安裝相依套件或登入。MCP_LANG 設定工具說明及預設語言，每次查詢可另行指定 lang。

- search_stations 支援泰文、英文、日文及繁簡中文，例如 `{"query":"เชียงใหม่"}`。
- search_trains 比較直達列車，例如 `{"from":"曼谷","to":"清邁","date":"2026-12-31","after":"18:00"}`。
- get_train_details 依車次查詢已收錄的停靠站及跨日時間，例如 `{"train":"9"}`。

收錄 44 座車站、30 班列車的參考時間，涵蓋芭堤雅及萬象。依目的地區分曼谷的 KTA 與 HLP 站。指定日期時，997 及 998 次僅於週末顯示。get_station_departures 可查車站發車時間，search_connections 可查同站轉乘一次的行程，預設等候 45 至 360 分鐘。行駛日期、餘票與轉乘銜接均須另行確認。[D-Ticket](https://dticket.railway.co.th/)。[資料來源及 CSV 匯入說明](../README.md#local-csv)
