# MCP đường sắt Thái Lan

[ภาษาไทย](th.md) · [English](../README.md) · [日本語](ja.md) · [简体中文](zh-CN.md) · [繁體中文](zh-Hant.md) · [한국어](ko.md) · [Bahasa Indonesia](id.md) · Tiếng Việt

Nếu tải mã nguồn từ GitHub, hãy chạy các lệnh sau tại thư mục gốc của dự án với Node.js 22 trở lên.

```sh
npm ci
npm run build
```

Hỗ trợ stdio và Streamable HTTP. Dùng `/mcp?lang=vi` để chọn tiếng Việt. [EdgeOne · v0.4.0](../README.md#v040--streamable-http)

## search_round_trips

So sánh các chuyến khứ hồi đi thẳng theo thời gian lưu lại, kể cả thời gian di chuyển tại địa phương. Dùng returnDate nếu về ngày khác. homeBy là giờ muộn nhất để về đến ga ban đầu. Lệnh sau chỉ kiểm tra tệp CSV và không thay thế lịch tàu.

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

Tra cứu ngoại tuyến 30 chuyến tàu tại 44 ga chọn lọc trên các tuyến phía bắc, phía nam, đông bắc và phía đông, bao gồm cả tàu đi Viêng Chăn, Lào. Dịch vụ không yêu cầu tài khoản và không hỗ trợ đặt vé.

## Kết nối

Dùng Node.js 22 trở lên. Mở thư mục đã giải nén và chạy `node config.mjs vi`. Thêm mục vừa tạo vào mcpServers của ứng dụng. Ứng dụng sẽ chạy `node dist/server.mjs` qua stdio mà không cần cài thêm gói. MCP_LANG đặt ngôn ngữ mặc định cho mô tả công cụ và kết quả. Dùng lang để đổi ngôn ngữ cho từng yêu cầu.

| Công cụ | Ví dụ |
|---|---|
| search_stations | `{"query":"Ga Bangkok"}` |
| search_trains | `{"from":"Băng Cốc","to":"Viêng Chăn","date":"2026-12-31"}` |
| get_station_departures | `{"query":"Ga Chiang Mai","after":"15:30"}` |
| get_train_details | `{"train":"133"}` |
| search_connections | `{"from":"Chiang Mai","to":"Hua Hin","date":"2026-12-31","minTransfer":45}` |

Ngày tìm kiếm là ngày lên tàu tại ga đã chọn, theo giờ địa phương UTC+7. Tàu đi Pattaya khởi hành từ Hua Lamphong (HLP), còn tàu đi Chiang Mai khởi hành từ Krung Thep Aphiwat (KTA). Nếu nhập ngày, tàu 997 và 998 chỉ hiện vào thứ Bảy và Chủ nhật.

Chỉ tìm hành trình đổi tàu một lần tại cùng một ga, mặc định chờ từ 45 đến 360 phút. Lịch này chỉ để tham khảo. Hãy xác nhận ngày chạy và chỗ trống với [SRT](https://dticket.railway.co.th/).
