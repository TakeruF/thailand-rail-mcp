# MCP Kereta Api Thailand

[ภาษาไทย](th.md) · [English](../README.md) · [日本語](ja.md) · [简体中文](zh-CN.md) · [繁體中文](zh-Hant.md) · [한국어](ko.md) · Bahasa Indonesia · [Tiếng Việt](vi.md)

Untuk kode sumber dari GitHub, jalankan perintah berikut di direktori utama proyek dengan Node.js 22 atau lebih baru.

```sh
npm ci
npm run build
```

Mendukung stdio dan Streamable HTTP. Gunakan `/mcp?lang=id` untuk bahasa Indonesia. [EdgeOne · v0.6.0](../README.md#streamable-http)

## search_stations

Cari 648 lokasi dalam delapan bahasa. Coba `search_stations` dengan `{"query":"Stasiun Kanchanaburi","lang":"id"}`. Gunakan kode seperti `SRT:KCB` jika nama sama. Beberapa nama Jepang, Mandarin, dan Korea merupakan alih aksara proyek ini. Bahasa Inggris, Indonesia, dan Vietnam menggunakan nama berhuruf Latin.

## list_official_trains

Saat pertama kali menjalankan `npm run build`, sistem mengunduh rencana operasi Kementerian Perhubungan Thailand. Gunakan `list_official_trains` untuk melihat seluruh 491 nomor kereta. Masukkan nilai `nextOffset` ke `offset` untuk membuka halaman berikutnya. Pencarian rute mencakup 180 kereta yang diperkirakan melayani penumpang. Rincian kereta barang dan kereta yang belum diklasifikasikan tetap tersedia. Periksa hari operasi dan izin naik dengan SRT.

Panggil `get_train_details` dengan `{"train":"9","dataset":"official","includePasses":true}` untuk melihat titik lintas. Ada 648 kode stasiun, termasuk `SRT:BSJ` untuk Bang Sue Junction. Pilih `reference` pada `dataset` untuk jadwal acuan stasiun utama.

## search_round_trips

Bandingkan perjalanan langsung pulang pergi berdasarkan lama singgah, termasuk perjalanan lokal. Gunakan returnDate jika pulang pada hari lain. homeBy membatasi waktu tiba kembali di stasiun asal. Perintah berikut hanya memeriksa CSV tanpa mengganti jadwal.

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

Server lokal ini memuat jadwal acuan 30 kereta di 44 stasiun pilihan pada jalur utara, selatan, timur laut dan timur, termasuk perjalanan ke Vientiane, Laos. Pencarian berfungsi tanpa internet dan tidak memerlukan akun.

## Menghubungkan server

Gunakan Node.js 22 atau lebih baru. Di folder hasil ekstraksi, jalankan `node config.mjs id`. Tambahkan entri yang dihasilkan ke mcpServers pada aplikasi Anda. Aplikasi akan menjalankan `node dist/server.mjs` melalui stdio. Tidak perlu menginstal paket tambahan. MCP_LANG mengatur bahasa deskripsi alat dan hasil bawaan. Gunakan lang untuk mengubah bahasa satu permintaan.

| Alat | Contoh masukan |
|---|---|
| search_stations | `{"query":"Stasiun Bangkok"}` |
| search_trains | `{"from":"Bangkok","to":"Pattaya","date":"2026-12-26"}` |
| get_station_departures | `{"query":"Chiang Mai","after":"15:30"}` |
| get_train_details | `{"train":"9"}` |
| search_connections | `{"from":"Chiang Mai","to":"Hua Hin","date":"2026-12-31","minTransfer":45}` |

Gunakan tanggal naik kereta dalam waktu setempat (UTC+7). Untuk Pattaya, pilih Hua Lamphong (HLP). Untuk Chiang Mai, pilih Krung Thep Aphiwat (KTA). Kereta 997 dan 998 hanya muncul pada Sabtu dan Minggu jika tanggal diisi.

Pencarian transit hanya mencakup satu kali ganti kereta di stasiun yang sama. Waktu tunggu bawaan 45 hingga 360 menit. Hasil bersifat perkiraan. Periksa hari operasi dan ketersediaan kursi di [SRT](https://dticket.railway.co.th/) sebelum berangkat.
