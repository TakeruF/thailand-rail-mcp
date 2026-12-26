import { z } from 'zod'
import { defineServer } from './mcp.js'
import { langs } from './timetable.js'
import { stations, detail, search, departures, connections, roundTrips, list } from './rail.js'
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
const dataset = z
  .enum(['auto', 'official', 'reference'])
  .default('auto')
  .describe(
    'auto prefers the SRT plan. Use official to require it or reference for selected passenger stops.',
  )
const page = { limit: window.limit, offset: z.number().int().min(0).optional() }
const pair = { from: name, to: name, dataset }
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
const planFields = [
  [
    'auto เลือกแผน รฟท. ก่อน ใช้ official เพื่อบังคับหรือ reference สำหรับข้อมูลอ้างอิง',
    'รวมจุดผ่านที่ขึ้นรถไม่ได้',
    'ลำดับช่วงเดินรถ เริ่มที่ 1',
    'จำนวนรายการที่ข้าม',
  ],
  [
    'auto prefers the SRT plan. Use official to require it or reference for selected passenger stops.',
    'Include passing points where boarding is unavailable',
    'Section number starting at 1',
    'Number of entries to skip',
  ],
  [
    'auto は運行計画を優先。official は公式データ限定、reference は主要駅の参考時刻表',
    '乗車できない通過地点も表示',
    '運行区間の番号（1から）',
    '読み飛ばす件数',
  ],
  [
    'auto 优先使用运行计划，official 仅限官方数据，reference 使用主要车站参考时刻表',
    '显示不能上车的通过点',
    '区段编号，从 1 开始',
    '跳过的条目数',
  ],
  [
    'auto 優先使用運行計畫，official 僅限官方資料，reference 使用主要車站參考時刻表',
    '顯示不能上車的通過點',
    '區段編號，從 1 開始',
    '略過的筆數',
  ],
  [
    'auto는 운행 계획 우선, official은 공식 자료만, reference는 주요 역 참고 시간표',
    '탑승할 수 없는 통과 지점도 표시',
    '운행 구간 번호 (1부터)',
    '건너뛸 항목 수',
  ],
  [
    'auto mengutamakan rencana SRT, official hanya data resmi, reference jadwal acuan',
    'Sertakan titik lintas tanpa naik penumpang',
    'Nomor bagian mulai dari 1',
    'Jumlah entri yang dilewati',
  ],
  [
    'auto ưu tiên kế hoạch SRT, official chỉ dùng dữ liệu chính thức, reference dùng lịch tham khảo',
    'Hiện cả điểm tàu đi qua không đón khách',
    'Số thứ tự chặng, bắt đầu từ 1',
    'Số mục bỏ qua',
  ],
]
for (const [i, lang] of langs.entries()) {
  const [dataset, includePasses, section, offset] = planFields[i]
  fields[lang] = { ...fields[lang], dataset, includePasses, section, offset }
}
export const createServer = defineServer(
  langs,
  [
    [
      'search_stations',
      [
        'ค้นหาสถานีด้วยชื่อภาษาไทย ชื่อภาษาอื่น หรือรหัส SRT: ระบุรหัสเมื่อชื่อซ้ำ',
        'Search Thai or localized names and station IDs. Use SRT: followed by the exact code to resolve ambiguous names.',
        'タイ語名・各言語の表記・駅IDで検索します。同名駅は SRT: に続けて公式コードを指定してください。',
        '按泰文站名、多语言别名或编号查询车站。重名时用 SRT: 加官方代码。',
        '以泰文站名、多語別名或編號查詢車站。同名時請用 SRT: 加官方代碼。',
        '태국어와 다른 언어의 역명 또는 역 코드로 검색합니다. 같은 이름은 SRT: 뒤에 공식 코드를 입력하세요.',
        'Cari stasiun dengan nama Thai, nama lokal, atau kode. Gunakan awalan SRT: untuk kode resmi.',
        'Tìm ga bằng tên tiếng Thái, tên đa ngôn ngữ hoặc mã ga. Dùng tiền tố SRT: với mã chính thức.',
      ],
      { query: name, dataset, ...page },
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
      {
        train: name.describe('หมายเลขขบวน / exact train ID including punctuation'),
        dataset,
        section: z
          .number()
          .int()
          .positive()
          .optional()
          .describe('One-based section of a repeated official ID'),
        includePasses: z
          .boolean()
          .optional()
          .describe('Include non-boarding points in the official plan'),
      },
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
      { query: name, dataset, date: date.optional(), ...window },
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
    [
      'list_official_trains',
      [
        'ดูหมายเลขขบวนรถทั้งหมดในแผนการเดินรถ รวมขบวนสินค้า ไม่รับประกันว่าขึ้นโดยสารได้',
        'Browse all SRT plan IDs, including freight and unclassified trains. Use nextOffset for the next page. Passenger access is unconfirmed.',
        '貨物・用途不明を含むタイ国鉄の運行計画を列車番号で一覧表示します。乗車可否は未確認です。',
        '列出泰国国家铁路局运行计划的所有车次，包括货运和类别不明的列车。能否乘车尚未核实。',
        '列出泰國國家鐵路局運行計畫的所有車次，包含貨運與類別不明的列車。能否乘車尚未核實。',
        '화물 및 미분류 열차를 포함해 태국 국철 운행 계획의 모든 열차 번호를 조회합니다. 탑승 가능 여부는 확인되지 않았습니다.',
        'Lihat semua nomor kereta dalam rencana SRT, termasuk kereta barang dan yang belum diklasifikasikan. Layanan penumpang belum dikonfirmasi.',
        'Xem mọi số hiệu tàu trong kế hoạch SRT, kể cả tàu hàng và tàu chưa phân loại. Khả năng chở khách chưa được xác nhận.',
      ],
      {
        ...page,
        prefix: name.optional(),
        category: z.enum(['passenger_candidate', 'freight_range', 'unclassified']).optional(),
      },
      list,
    ],
  ],
  fields,
)
