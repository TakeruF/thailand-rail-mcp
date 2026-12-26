# 泰国铁路 MCP

[ภาษาไทย](th.md) · [English](../README.md) · [日本語](ja.md) · 简体中文 · [繁體中文](zh-Hant.md) · [한국어](ko.md) · [Bahasa Indonesia](id.md) · [Tiếng Việt](vi.md)

从 GitHub 下载源码后，请先在项目根目录使用 Node.js 22 或更高版本构建。

```sh
npm ci
npm run build
```

支持 stdio 和 Streamable HTTP。使用 `/mcp?lang=zh-CN` 即可切换至简体中文。 [EdgeOne · v0.6.0](../README.md#streamable-http)

## search_stations

全部 648 个地点均支持八种语言查询。向 `search_stations` 传入 `{"query":"กาญจนบุรี","lang":"zh-CN"}` 即可查到北碧。重名时请指定 `SRT:KCB` 等代码。中、日、韩文名称含项目自拟音译。英语、印尼语和越南语使用拉丁字母站名。

## list_official_trains

首次运行 `npm run build` 时会下载泰国交通部的运行计划。用 `list_official_trains` 分页查询全部 491 个车次，将 `nextOffset` 的值传给下一页的 `offset`。路线搜索使用 180 个可能载客的车次。货运编号段和未分类车次可查详情。开行日期和能否乘车仍需核实。

用 `get_train_details` 查询 `{"train":"9","dataset":"official","includePasses":true}` 可查看通过点。共收录 648 个车站代码，`SRT:BSJ` 代表邦苏枢纽站。将 `dataset` 设为 `reference` 可使用主要车站参考时刻表。

## search_round_trips

按目的地停留时间比较直达往返。默认当天，returnDate 可指定返程日期。homeBy 为回到出发站的最晚时间。停留时间包含当地交通。下方命令仅检查 CSV 格式，不会替换时刻表。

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

在解压目录中用 Node.js 22 或以上版本运行 `node config.mjs zh-CN`，把输出的配置合并到客户端的 mcpServers。客户端通过 stdio 启动 `node dist/server.mjs`。无需安装依赖或登录。MCP_LANG 设置工具说明与默认语言，lang 可单独设置每次查询的返回语言。

- search_stations 支持泰语、英语、日语及简繁中文，例如 `{"query":"เชียงใหม่"}`。
- search_trains 可比较直达列车，例如 `{"from":"曼谷","to":"清迈","date":"2026-12-31","after":"18:00"}`。
- get_train_details 按车次返回已收录的车站和跨日时间，例如 `{"train":"9"}`。

收录 44 座车站、30 趟列车的参考时刻，包括芭提雅和万象。按目的地区分曼谷的 KTA 和 HLP 站。指定日期时，997 和 998 次仅在周末显示。get_station_departures 可查车站发车时刻，search_connections 可查同站换乘一次的行程，默认等候 45 至 360 分钟。开行日期、余票和接续均需核实。[D-Ticket](https://dticket.railway.co.th/)。[来源与 CSV 导入说明](../README.md#local-csv)
