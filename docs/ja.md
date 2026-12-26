# タイ国鉄 MCP

[ภาษาไทย](th.md) · [English](../README.md) · 日本語 · [简体中文](zh-CN.md) · [繁體中文](zh-Hant.md) · [한국어](ko.md) · [Bahasa Indonesia](id.md) · [Tiếng Việt](vi.md)

GitHubから取得した場合は、Node.js 22 以上でプロジェクトのルートから先にビルドしてください。

```sh
npm ci
npm run build
```

stdio と Streamable HTTP に対応しています。日本語で接続する場合は `/mcp?lang=ja` を指定してください。 [EdgeOne · v0.6.0](../README.md#streamable-http)

## search_stations

公式データの648地点を8言語で検索できます。検索語と返信言語は別々に選べます。`search_stations` に `{"query":"北碧駅","lang":"ja"}` を渡すと、カンチャナブリー（กาญจนบุรี、KCB）が返ります。同名の候補がある場合は `SRT:KCB` のように公式コードを指定してください。日本語・中国語・韓国語には独自の音写も含みます。英語・インドネシア語・ベトナム語ではラテン文字の駅名を使います。

## list_official_trains

初回の `npm run build` でタイ運輸省の運行計画を取得します。`list_official_trains` で全491列車番号を一覧表示し、`nextOffset` の値を次の `offset` に指定できます。旅客候補180件を経路検索の対象とし、貨物用の番号帯と用途不明の列車も詳細検索で確認できます。運転日と乗車可否は未確認です。

`get_train_details` に `{"train":"9","dataset":"official","includePasses":true}` を渡すと通過地点も表示します。公式データには648の駅コードがあり、`SRT:BSJ` はバンスー分岐駅です。主要駅の参考時刻表を指定する場合は `dataset` を `reference` にします。

## search_round_trips

直通列車の往復を現地滞在時間の長い順に比較します。既定は日帰りで、returnDate で復路の日付を変更できます。homeBy は出発駅に戻る期限です。滞在時間は現地の移動を含みます。下記コマンドは公式CSVの読み込み可否を検査するだけで、時刻表を置き換えません。SRT_CSV に指定するファイルは UTF-8 にしてください。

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

Node.js 22 以上で展開先から `node config.mjs ja` を実行してください。表示された設定をクライアントの mcpServers に追加すると、標準入出力で `node dist/server.mjs` が起動します。依存パッケージの追加やログインは不要です。既定はタイ語です。MCP_LANG で説明と既定の出力言語、lang で個別の返信言語を選べます。

- search_stations に `{"query":"清邁"}` を渡すと、チェンマイ駅を現地名付きで検索できます。
- search_trains に `{"from":"バンコク","to":"チェンマイ","after":"18:00","date":"2026-12-31","sort":"duration"}` を渡すと、18時以降の直通列車を所要時間順に比較できます。
- get_train_details に `{"train":"9"}` を渡すと、9列車の収録駅を日付の繰り越し付きで表示します。

主要44駅・30列車の参考時刻を収録し、パタヤやラオスのビエンチャンにも対応します。バンコクは行き先に応じてKTA駅とHLP駅を区別します。日付指定時は997・998列車を土日に限って表示します。get_station_departures で駅別の出発時刻、search_connections で同一駅で1回乗り換える経路を確認できます。乗換時間の初期値は45〜360分です。全停車駅や運転日、空席、接続は保証されません。[D-Ticket](https://dticket.railway.co.th/) で確認してください。[出典とCSV差し替え手順](../README.md#local-csv)
