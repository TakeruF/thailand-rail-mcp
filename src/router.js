import { tr, verify, clockSeconds, names } from './timetable.js'
import { resource } from './planning.js'
// Keep Thai vowels and tone marks. Only fold accents attached to Latin
// letters (not the combining characters used in Thai or voiced kana).
const norm = (s) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[๐-๙]/gu, (x) => String(x.charCodeAt(0) - 0xe50))
    .replace(/[ぁ-ゖ]/gu, (x) => String.fromCharCode(x.charCodeAt(0) + 0x60))
    .replace(/[à-öø-ÿā-žẠ-ỹ]/gu, (x) =>
      x
        .normalize('NFD')
        .replace(/\p{Mark}/gu, '')
        .replace('đ', 'd'),
    )
    .replace(/[\s._()·・’'‐‑–—-]+/gu, '')
const cities = [
  'Bangkok',
  'Băng Cốc',
  '曼谷',
  'バンコク',
  '방콕',
  'กรุงเทพ',
  'กรุงเทพมหานคร',
  'BKK',
].map(norm)
const stripStation = (q) =>
  q
    .replace(/^(?:stasiunkeretaapi|stasiun|nhaga|ga|สถานีรถไฟ|สถานี|ที่หยุดรถ|ป้ายหยุดรถ)/u, '')
    .replace(/(?:역|駅|火车站|火車站|车站|車站|站|railwaystation|trainstation|station)$/u, '')
const isCity = (q) => cities.includes(stripStation(norm(q)))

export function createRail({
  services,
  labels,
  records,
  metadata = {},
  stats,
  importedAt,
  custom = false,
}) {
  const ids = Object.keys(labels)
  const codes = new Map(Object.entries(metadata).map(([id, m]) => [m.srtCode.toUpperCase(), id]))
  // Preserve every candidate under a shared name, even if the English
  // timetable distinguishes those stations only by punctuation.
  const index = new Map()
  for (const id of ids) {
    const keys = new Set()
    for (const alias of labels[id]) {
      const q = norm(alias)
      keys.add(q)
      if (/(?:分岐駅|분기역|枢纽站?|樞紐站?|junction)$/u.test(q)) {
        keys.add(q.replace(/(?:分岐駅|분기역|枢纽站?|樞紐站?|junction)$/u, ''))
        keys.add(stripStation(q))
      }
    }
    for (const key of keys) {
      if (!key) continue
      if (!index.has(key)) index.set(key, [])
      index.get(key).push(id)
    }
  }
  const terminals = ['KTA', 'BSJ', 'HLP'].filter((id) => Object.hasOwn(labels, id))
  const exact = (text) => index.get(text) || []
  function find(query, partial = true) {
    const raw = query.trim().toUpperCase()
    if (records && raw.startsWith('SRT:')) {
      const id = codes.get(raw.slice(4))
      return id ? [id] : []
    }
    if (Object.hasOwn(labels, raw)) return [raw]
    if (records && Object.hasOwn(names, raw)) return []
    let q = norm(query)
    if (!q) return []
    if (cities.includes(q)) return terminals
    if (codes.has(raw)) return [codes.get(raw)]
    let found = exact(q)
    if (!found.length) {
      q = stripStation(q)
      if (!q) return []
      if (cities.includes(q)) return terminals
      found = exact(q)
    }
    if (found.length || !partial) return found
    const matches = new Set()
    for (const [alias, stationIds] of index) {
      if (alias.includes(q)) for (const id of stationIds) matches.add(id)
    }
    return [...matches]
  }
  function station(id, lang) {
    return {
      id,
      name: tr(lang, labels[id]),
      ...(!metadata[id]?.nameFallback && { localName: labels[id][0] }),
      ...metadata[id],
      country:
        id === 'VTE'
          ? 'LA'
          : metadata[id]?.srtCode === 'PBS'
            ? 'MY'
            : id.startsWith('TH:')
              ? undefined
              : 'TH',
    }
  }
  const noData = [
    'ไม่พบในข้อมูลที่มีอยู่',
    'Outside the loaded timetable',
    '収録範囲に該当する情報がありません',
    '当前时刻表未收录',
    '目前時刻表未收錄',
    '수록된 시간표에 정보가 없습니다.',
    'Tidak ditemukan dalam jadwal yang tersedia.',
    'Không tìm thấy trong lịch tàu hiện có.',
  ]
  const caution = [
    'ใช้เวลาเดินรถเพื่อวางแผนเท่านั้น โปรดตรวจสอบวันเดินรถและที่นั่งกับ รฟท.',
    'Reference times only. Confirm service dates and seats with SRT.',
    '参考時刻です。運転日と空席はタイ国鉄にご確認ください。',
    '仅供参考，开行日期及余票请向泰国国家铁路局核实。',
    '僅供參考，行駛日期及餘票請向泰國國家鐵路局確認。',
    '참고용 시간표입니다. 운행일과 잔여 좌석은 태국 국철에서 확인하세요.',
    'Jadwal ini hanya sebagai acuan. Konfirmasikan tanggal perjalanan dan ketersediaan kursi kepada SRT.',
    'Lịch tàu chỉ để tham khảo. Hãy kiểm tra ngày chạy và chỗ trống với Đường sắt Thái Lan.',
  ]
  function info(lang) {
    return {
      timezone: 'Asia/Bangkok',
      dataset: records ? 'official_plan' : custom ? 'operator_csv' : 'selected_stops',
      ...(records && { source: resource, importedAt, passengerServiceConfirmed: false }),
      ...(!records && !custom && { checked: '2026-12-26', partial: true }),
      verifiedForDate: false,
      note: tr(lang, caution),
      verify,
    }
  }
  function stations({ query, lang, offset = 0, limit = 30 }) {
    const ids = find(query)
    return {
      count: ids.length,
      dataset: info(lang).dataset,
      nextOffset: offset + limit < ids.length ? offset + limit : null,
      stations: ids.slice(offset, offset + limit).map((id) => station(id, lang)),
      ...(!ids.length && { note: tr(lang, noData) }),
    }
  }
  const sorted = records
    ? [...records.values()].sort((a, b) => a.train.localeCompare(b.train, 'en', { numeric: true }))
    : []
  function list({ lang, offset = 0, limit = 50, category, prefix = '' }) {
    const matches = sorted.filter(
      (r) =>
        (!category || r.category === category) &&
        r.train.toUpperCase().startsWith(prefix.toUpperCase()),
    )
    return {
      ...info(lang),
      totalTrains: records.size,
      stationCount: ids.length,
      sourceRows: stats.sourceRows,
      count: matches.length,
      offset,
      nextOffset: offset + limit < matches.length ? offset + limit : null,
      trains: matches.slice(offset, offset + limit).map(({ train, category, sections }) => ({
        train,
        category,
        sectionCount: sections.length,
      })),
    }
  }
  function detail({ train, lang, includePasses = false, section }) {
    if (records) {
      const record = records.get(train.toUpperCase())
      if (!record || (section && !record.sections[section - 1]))
        return { error: tr(lang, noData), ...info(lang) }
      const selected = section ? [record.sections[section - 1]] : record.sections
      const sections = selected.map((t) => ({
        section: t.section,
        originDayLabel: t.dayLabel,
        operatingWeekdays: t.days,
        pointCount: t.points.length,
        stopCount: t.stops.length,
        stops: (includePasses ? t.points : t.stops).map((stop) => ({
          ...station(stop.id, lang),
          ...stop,
        })),
      }))
      return {
        ...info(lang),
        train: record.train,
        category: record.category,
        sectionCount: record.sections.length,
        ...(sections.length === 1 ? sections[0] : { sections }),
      }
    }
    const t = services.find((s) => s.train === train)
    if (!t) return { error: tr(lang, noData), verify }
    return {
      ...info(lang),
      train,
      source: t.source,
      operatingWeekdays: t.days,
      stops: t.stops.map((stop) => ({ ...station(stop.id, lang), ...stop })),
    }
  }
  const shift = (date, days) =>
    new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10)
  const stamp = (date, time, days = 0) =>
    date ? shift(date, days) + 'T' + time + (time.length === 5 ? ':00' : '') + '+07:00' : time
  function runs(t, date, boarding) {
    if (!t.days || !date) return true
    return t.days.includes(new Date(shift(date, -boarding.departureDay)).getUTCDay())
  }
  function pair({ from, to, lang }) {
    let a = find(from),
      b = find(to)
    // Resolve the two Bangkok terminals only if the opposite station disambiguates them.
    if ((a.length === 2 && isCity(from)) || (b.length === 2 && isCity(to))) {
      const direct = services.filter((t) =>
        t.stops.some(
          (s, i) => a.includes(s.id) && t.stops.slice(i + 1).some((x) => b.includes(x.id)),
        ),
      )
      const has = (id) => direct.some((t) => t.stops.some((s) => s.id === id))
      if (isCity(from)) a = a.filter(has)
      if (isCity(to)) b = b.filter(has)
    }
    if (a.length !== 1 || b.length !== 1 || a[0] === b[0])
      return {
        error: tr(lang, [
          'โปรดระบุสถานีต้นทางและปลายทางที่ต่างกันให้ชัดเจน',
          'Choose distinct, unambiguous stations',
          '異なる出発駅・到着駅をそれぞれ一つ指定してください',
          '请各选一个不同的出发站和到达站',
          '請各選一個不同的出發站和到達站',
          '출발역과 도착역을 하나씩 다르게 지정하세요.',
          'Pilih satu stasiun asal dan satu tujuan yang berbeda.',
          'Chọn hai ga đi và đến khác nhau, mỗi nơi một ga.',
        ]),
        from: stations({ query: from, lang }),
        to: stations({ query: to, lang }),
      }
    return { a: a[0], b: b[0] }
  }
  function leg(t, x, y, date) {
    const arrivalDay = y.arrivalDay - x.departureDay
    return {
      train: t.train,
      ...(records && { section: t.section, category: t.category }),
      departure: stamp(date, x.departure),
      arrival: stamp(date, y.arrival, arrivalDay),
      arrivalDay,
      durationMinutes:
        (arrivalDay * 86400 + clockSeconds(y.arrival) - clockSeconds(x.departure)) / 60,
      source: t.source,
      operatingWeekdays: t.days,
    }
  }
  function search(args) {
    const { date, after = '00:00', sort = 'departure', lang, limit = 20 } = args
    const selected = pair(args)
    if (selected.error) return selected
    const { a, b } = selected,
      results = []
    for (const t of services) {
      for (const [i, x] of t.stops.entries()) {
        if (x.id !== a || !x.departure || x.departure < after || !runs(t, date, x)) continue
        for (const y of t.stops.slice(i + 1)) {
          if (y.id === b && y.arrival) results.push(leg(t, x, y, date))
        }
      }
    }
    results.sort((x, y) =>
      sort === 'duration'
        ? x.durationMinutes - y.durationMinutes
        : sort === 'arrival'
          ? x.arrivalDay - y.arrivalDay || x.arrival.localeCompare(y.arrival)
          : x.departure.localeCompare(y.departure),
    )
    return {
      ...info(lang),
      from: station(a, lang),
      to: station(b, lang),
      count: results.length,
      results: results.slice(0, limit),
      ...(!results.length && { coverage: tr(lang, noData) }),
    }
  }
  function departures({ query, date, after = '00:00', limit = 20, lang }) {
    const ids = find(query)
    if (ids.length !== 1 && !isCity(query))
      return { error: tr(lang, noData), choices: stations({ query, lang }) }
    const results = []
    for (const t of services) {
      for (const x of t.stops) {
        if (!ids.includes(x.id)) continue
        if (!x?.departure || x.departure < after || !runs(t, date, x)) continue
        results.push({
          train: t.train,
          ...(records && { section: t.section, category: t.category }),
          station: station(x.id, lang),
          departure: stamp(date, x.departure),
          lastListedStop: station(t.stops.at(-1).id, lang),
          operatingWeekdays: t.days,
          source: t.source,
        })
      }
    }
    results.sort((a, b) => a.departure.localeCompare(b.departure))
    return { ...info(lang), count: results.length, results: results.slice(0, limit) }
  }
  // One change at exactly the same station. Search the first eligible departure
  // after the minimum interchange interval, on the same or next local date.
  function connections(args) {
    const { lang, date, after = '00:00', minTransfer = 45, maxTransfer = 360, limit = 8 } = args
    const resolved = pair(args)
    if (resolved.error) return resolved
    const { a, b } = resolved,
      results = []
    if (maxTransfer < minTransfer)
      return {
        error: tr(lang, [
          'เวลารอสูงสุดต้องไม่น้อยกว่าเวลาขั้นต่ำ',
          'Maximum wait must cover minimum transfer',
          '最大待ち時間を最低乗換時間以上に設定してください',
          '最长等待时间不能短于最短换乘时间',
          '最長等候時間不可短於最短轉乘時間',
          '최대 대기 시간은 최소 환승 시간 이상이어야 합니다.',
          'Waktu tunggu maksimum harus mencakup waktu transit minimum.',
          'Thời gian chờ tối đa phải đủ để chuyển tàu.',
        ]),
      }
    // Index potential onward legs by their exact boarding station and visit.
    const onward = new Map()
    for (const u of services) {
      for (const [end, y] of u.stops.entries()) {
        if (y.id !== b || !y.arrival) continue
        for (let j = 0; j < end; j++) {
          const next = u.stops[j]
          if (!next.departure || next.id === b) continue
          if (!onward.has(next.id)) onward.set(next.id, [])
          onward.get(next.id).push({ u, y, end, next, j })
        }
      }
    }
    const best = new Map()
    for (const t of services) {
      for (const [start, x] of t.stops.entries()) {
        if (x.id !== a || !x.departure || x.departure < after || !runs(t, date, x)) continue
        const visited = new Set([a])
        for (const mid of t.stops.slice(start + 1)) {
          if (mid.id === b) break
          if (!mid.arrival) continue
          for (const { u, y, end, next, j } of onward.get(mid.id) || []) {
            if (t.train === u.train || visited.has(mid.id)) continue
            if (u.stops.slice(j + 1, end + 1).some((s) => visited.has(s.id))) continue
            let wait = clockSeconds(next.departure) - clockSeconds(mid.arrival)
            const nextDay = wait < minTransfer * 60 ? 1 : 0
            wait += nextDay * 86400
            if (wait < minTransfer * 60 || wait > maxTransfer * 60) continue
            const first = leg(t, x, mid, date)
            const secondDate = shift(date, first.arrivalDay + nextDay)
            if (!runs(u, secondDate, next)) continue
            const second = leg(u, next, y, secondDate)
            const key = JSON.stringify([t.train, u.train])
            const current = best.get(key)
            const waitMinutes = wait / 60
            if (
              !current ||
              second.arrival < current.second.arrival ||
              (second.arrival === current.second.arrival && waitMinutes > current.waitMinutes)
            ) {
              best.set(key, {
                first,
                transfer: station(mid.id, lang),
                waitMinutes,
                second,
                durationMinutes: (Date.parse(second.arrival) - Date.parse(first.departure)) / 60000,
              })
            }
          }
          visited.add(mid.id)
        }
      }
    }
    results.push(...best.values())
    results.sort(
      (x, y) =>
        x.second.arrival.localeCompare(y.second.arrival) || x.durationMinutes - y.durationMinutes,
    )
    return {
      ...info(lang),
      from: station(a, lang),
      to: station(b, lang),
      count: results.length,
      results: results.slice(0, limit),
      transferNote: tr(lang, [
        'เปลี่ยนรถที่สถานีเดียวกัน ไม่รับประกันการต่อรถ',
        'Same-station transfers only. Connections are not guaranteed.',
        '同一駅での乗り換え候補です。接続保証はありません。',
        '只列同站换乘方案，不保证接续。',
        '僅列同站轉乘方案，不保證銜接。',
        '같은 역에서 환승하는 경우만 표시하며 연결은 보장되지 않습니다.',
        'Hanya transit di stasiun yang sama. Sambungan tidak dijamin.',
        'Chỉ chuyển tàu tại cùng một ga. Không bảo đảm kịp chuyến sau.',
      ]),
    }
  }

  // Direct trips in both directions. The return date is the local boarding date,
  // while homeBy limits arrival back at the origin, including overnight trains.
  function roundTrips(args) {
    const {
      lang,
      date,
      after = '00:00',
      returnDate = date,
      minStayMinutes = 120,
      homeBy = '23:59',
      limit = 8,
    } = args
    const resolved = pair(args)
    if (resolved.error) return resolved
    if (returnDate < date)
      return {
        error: tr(lang, [
          'วันกลับต้องไม่ก่อนวันเดินทาง',
          'Return date must be on or after departure',
          '復路の日付は往路と同日以降にしてください',
          '返程日期不得早于去程',
          '回程日期不可早於去程',
          '돌아오는 날짜는 출발일보다 빠를 수 없습니다.',
          'Tanggal kembali tidak boleh sebelum keberangkatan.',
          'Ngày về không thể trước ngày đi.',
        ]),
      }
    const { a, b } = resolved
    const outbound = search({ from: a, to: b, date, after, lang, limit: Infinity })
    const returns = search({
      from: b,
      to: a,
      date: returnDate,
      lang,
      limit: Infinity,
    }).results.filter((r) => r.arrival <= stamp(returnDate, homeBy))
    const results = []
    for (const out of outbound.results) {
      for (const back of returns) {
        const stayMinutes = (Date.parse(back.departure) - Date.parse(out.arrival)) / 60000
        if (stayMinutes < minStayMinutes) continue
        results.push({
          outbound: out,
          inbound: back,
          stayMinutes,
          trainMinutes: out.durationMinutes + back.durationMinutes,
        })
      }
    }
    results.sort((a, b) => b.stayMinutes - a.stayMinutes || a.trainMinutes - b.trainMinutes)
    return {
      ...info(lang),
      from: outbound.from,
      to: outbound.to,
      returnDate,
      homeBy,
      count: results.length,
      results: results.slice(0, limit),
      stayNote: tr(lang, [
        'เวลาที่ปลายทางนับจากถึงสถานีจนถึงเวลารถขากลับออก',
        'Stay spans station arrival to return departure, including local travel.',
        '滞在時間は到着駅で降りてから帰りの列車が出るまでです。現地での移動時間を含みます。',
        '停留时间从抵达目的地车站算到返程发车，包含当地交通时间。',
        '停留時間從抵達目的地車站算至回程列車開出，包含當地交通時間。',
        '체류 시간은 도착역 도착부터 돌아오는 열차 출발까지이며 현지 이동 시간이 포함됩니다.',
        'Waktu di tujuan dihitung dari tiba di stasiun hingga kereta pulang berangkat, termasuk perjalanan lokal.',
        'Thời gian lưu lại tính từ lúc đến ga đến khi tàu về khởi hành, bao gồm thời gian đi lại tại địa phương.',
      ]),
    }
  }

  return {
    stations,
    detail,
    list,
    search,
    departures,
    connections,
    roundTrips,
    hasStation: (text) => find(text, false).length > 0,
  }
}
