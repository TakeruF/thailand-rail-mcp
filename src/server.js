#!/usr/bin/env node
import { roundTrips } from './rail.js'
import { z } from 'zod'
import { serve } from './mcp.js'
import { langs } from './timetable.js'
import { stations, detail, search, departures, connections } from './rail.js'
const name = z.string().trim().min(1).max(120)
const date = z.iso.date().describe('วันขึ้นรถ / Boarding date YYYY-MM-DD (Gregorian)')
const window = {
  after: z
    .string()
    .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
    .optional()
    .describe('เวลาออกตั้งแต่ / earliest departure HH:mm'),
  limit: z.number().int().min(1).max(50).optional(),
}
const pair = { from: name, to: name }
const fields = {
  ko: {
    date: '탑승일 (양력 YYYY-MM-DD)',
    after: '출발 시각 하한 HH:mm',
    train: '열차 번호',
    from: '출발역',
    to: '도착역',
    query: '역명 또는 역 코드',
    minTransfer: '최소 환승 시간(분)',
    maxTransfer: '최대 대기 시간(분)',
  },
  vi: {
    date: 'Ngày lên tàu YYYY-MM-DD',
    after: 'Giờ khởi hành sớm nhất HH:mm',
    train: 'Số hiệu tàu',
    from: 'Ga đi',
    to: 'Ga đến',
    query: 'Tên hoặc mã ga',
    minTransfer: 'Thời gian đổi tàu tối thiểu (phút)',
    maxTransfer: 'Thời gian chờ tối đa (phút)',
  },
  id: {
    date: 'Tanggal naik kereta YYYY-MM-DD',
    after: 'Jam keberangkatan paling awal HH:mm',
    train: 'Nomor kereta',
    from: 'Stasiun asal',
    to: 'Stasiun tujuan',
    query: 'Nama atau kode stasiun',
    minTransfer: 'Waktu transit minimum (menit)',
    maxTransfer: 'Waktu tunggu maksimum (menit)',
  },
}
await serve(
  'thailand-rail-mcp',
  langs,
  [
    [
      'search_stations',
      [
        'ค้นหาสถานีตามชื่อหรือรหัส',
        'Find stations by name or local ID.',
        '駅名またはIDで検索します。',
        '按站名或编号查询车站。',
        '以站名或編號查詢車站。',
        '역 이름이나 코드로 역을 검색합니다.',
        'Cari stasiun berdasarkan nama atau kode.',
        'Tìm ga theo tên hoặc mã ga.',
      ],
      { query: name },
      stations,
    ],
    [
      'search_trains',
      [
        'เปรียบเทียบรถไฟตรงตามวันที่ขึ้นรถ',
        'Compare direct trains by boarding date.',
        '乗車日を基準に直通列車を比較します。',
        '按上车日期比较直达列车。',
        '按上車日期比較直達列車。',
        '탑승일 기준으로 직통 열차를 비교합니다.',
        'Bandingkan kereta langsung berdasarkan tanggal naik.',
        'So sánh các chuyến tàu đi thẳng theo ngày lên tàu.',
      ],
      {
        ...pair,
        date: date.optional(),
        ...window,
        sort: z.enum(['departure', 'arrival', 'duration']).default('departure'),
      },
      search,
    ],
    [
      'get_train_details',
      [
        'ดูเวลาเข้าออกสถานีตามหมายเลขขบวน',
        'Look up recorded arrival and departure times by train number.',
        '列車番号で各収録駅の発着時刻を検索します。',
        '按车次查询已收录的到发时刻。',
        '依車次查詢已收錄的到發時間。',
        '열차 번호로 각 역의 도착 및 출발 시각을 확인합니다.',
        'Lihat jam tiba dan berangkat berdasarkan nomor kereta.',
        'Tra giờ đến và đi tại từng ga theo số hiệu tàu.',
      ],
      { train: name.describe('หมายเลขขบวน / train number') },
      detail,
    ],
    [
      'get_station_departures',
      [
        'ดูขบวนรถที่ออกจากสถานี',
        'List departures by station or Bangkok terminal.',
        '駅別の出発列車を確認します。',
        '查询车站发车时刻，曼谷按实际始发站显示。',
        '查詢車站發車時間，曼谷按實際始發站顯示。',
        '역별 출발 열차를 조회합니다.',
        'Lihat daftar keberangkatan dari stasiun.',
        'Xem các chuyến khởi hành tại ga.',
      ],
      { query: name, date: date.optional(), ...window },
      departures,
    ],
    [
      'search_connections',
      [
        'ค้นหาเส้นทางเปลี่ยนรถหนึ่งครั้งที่สถานีเดียวกัน',
        'Find trips with one change at the same station. Wait limits in minutes.',
        '同じ駅で1回乗り換える旅程を検索します。待ち時間は分単位です。',
        '查一次同站换乘方案，等候时间以分钟计。',
        '查詢一次同站轉乘方案，等候時間以分鐘計。',
        '같은 역에서 한 번 환승하는 경로를 찾습니다.',
        'Cari rute dengan satu kali transit di stasiun yang sama.',
        'Tìm hành trình đổi tàu một lần tại cùng một ga.',
      ],
      {
        ...pair,
        date,
        ...window,
        minTransfer: z.number().int().min(1).max(720).default(45),
        maxTransfer: z.number().int().min(1).max(1440).default(360),
      },
      connections,
    ],
    [
      'search_round_trips',
      [
        'ค้นหารถไฟไปกลับแบบตรง เรียงตามเวลาที่อยู่ปลายทาง กำหนดวันกลับหรือไปเช้าเย็นกลับได้',
        'Compare direct round trips by time at destination. Default same day. homeBy is the latest arrival on the return date.',
        '直通列車の往復を滞在時間順に比較。既定は日帰りです。homeBy は復路当日の帰着期限です。',
        '按停留时间比较直达往返，默认当天。homeBy 为返程日最晚抵达时间。',
        '按停留時間比較直達來回行程，預設即日來回。homeBy 是回程日最遲抵達時間。',
        '직통 왕복 열차를 체류 시간이 긴 순으로 비교합니다. 기본값은 당일 왕복이며 homeBy는 귀착 시한입니다.',
        'Bandingkan perjalanan pulang pergi langsung berdasarkan lama singgah. Standar satu hari. homeBy adalah batas waktu tiba kembali.',
        'So sánh tàu khứ hồi đi thẳng theo thời gian lưu lại. Mặc định đi về trong ngày. homeBy là hạn về đến ga ban đầu.',
      ],
      {
        ...pair,
        date,
        ...window,
        returnDate: z.iso.date().optional(),
        minStayMinutes: z.number().int().min(1).max(525600).default(120),
        homeBy: z
          .string()
          .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
          .default('23:59'),
      },
      roundTrips,
    ],
  ],
  fields,
)
