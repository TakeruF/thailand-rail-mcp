# MCP đường sắt Thái Lan

[ภาษาไทย](th.md) · [English](../README.md) · [日本語](ja.md) · [简体中文](zh-CN.md) · [繁體中文](zh-Hant.md) · [한국어](ko.md) · [Bahasa Indonesia](id.md) · Tiếng Việt

Nếu tải mã nguồn từ GitHub, hãy chạy các lệnh sau tại thư mục gốc của dự án với Node.js 22 trở lên.

```sh
npm ci
npm run build
```

Hỗ trợ stdio và Streamable HTTP. Dùng `/mcp?lang=vi` để chọn tiếng Việt. [EdgeOne · v0.6.0](../README.md#streamable-http)

## search_stations

Tìm cả 648 địa điểm bằng tám ngôn ngữ. Thử gọi `search_stations` với `{"query":"Ga Kanchanaburi","lang":"vi"}`. Nếu trùng tên, hãy dùng mã như `SRT:KCB`. Một số tên tiếng Nhật, Trung và Hàn do dự án phiên âm. Tiếng Anh, Indonesia và Việt dùng tên ga viết bằng chữ Latinh.

## list_official_trains

Lần đầu chạy `npm run build`, hệ thống tải kế hoạch chạy tàu của Bộ Giao thông Thái Lan. Dùng `list_official_trains` để xem toàn bộ 491 số hiệu tàu và truyền giá trị `nextOffset` vào `offset` để sang trang tiếp theo. Tìm kiếm hành trình sử dụng 180 tàu có khả năng chở khách. Bạn vẫn có thể tra chi tiết tàu hàng và tàu chưa phân loại. Hãy xác nhận ngày chạy và khả năng đón khách với SRT.

Gọi `get_train_details` với `{"train":"9","dataset":"official","includePasses":true}` để xem cả điểm tàu đi qua. Có 648 mã ga, trong đó `SRT:BSJ` là Bang Sue Junction. Chọn `reference` trong `dataset` để dùng lịch tham khảo tại các ga chính.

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
