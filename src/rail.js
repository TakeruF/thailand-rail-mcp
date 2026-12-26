import snapshot from '../dist/srt.json' with { type: 'json' }
import { names, bundled, tr } from './timetable.js'
import { importCsv } from './csv.js'
import { normalize } from './normalize.js'
import { createRail } from './router.js'

const custom = process.env.SRT_CSV
export const reference = createRail(
  custom ? { ...importCsv(custom), custom: true } : { services: bundled, labels: names },
)
const official = !custom && snapshot ? createRail(normalize(snapshot)) : null
const unavailable = [
  'ไม่มีข้อมูลแผนเดินรถของ รฟท. ในเซิร์ฟเวอร์นี้',
  'The SRT operating plan is unavailable on this server.',
  'このサーバーにはタイ国鉄の運行計画がありません。',
  '此服务器没有泰国国家铁路局的运行计划。',
  '此伺服器沒有泰國國家鐵路局的運行計畫。',
  '이 서버에 태국 국철 운행 계획이 없습니다.',
  'Rencana operasi SRT tidak tersedia di server ini.',
  'Máy chủ này chưa có kế hoạch chạy tàu của SRT.',
]
const requiresPlan = [
  'หากต้องการดูจุดผ่านหรือช่วงเดินรถ ให้เลือก official',
  'Select the official dataset to request sections or passing points.',
  '区間や通過地点を指定する場合は official を選択してください。',
  '请选用 official 数据集查询区段或通过点。',
  '請選用 official 資料集查詢區段或通過點。',
  '구간 또는 통과 지점을 조회하려면 official을 선택하세요.',
  'Pilih official untuk melihat bagian perjalanan atau titik lintas.',
  'Chọn official để tra chặng hoặc điểm tàu đi qua.',
]
function reader(tool) {
  return (args) => {
    const required =
      tool === 'list' ||
      args.dataset === 'official' ||
      args.includePasses ||
      args.section !== undefined
    if (required && args.dataset === 'reference')
      return { error: tr(args.lang, requiresPlan), code: 'official_plan_required' }
    if (required && !official)
      return { error: tr(args.lang, unavailable), code: 'official_plan_unavailable' }
    if (required) return official[tool](args)
    if (!official || args.dataset === 'reference') return reference[tool](args)
    // A reference-only endpoint (e.g. Vientiane) selects the entire reference
    // timetable. Never splice two sources into a single journey.
    const endpoints = [args.query, args.from, args.to].filter(Boolean)
    if (endpoints.some((q) => !official.hasStation(q) && reference.hasStation(q)))
      return reference[tool](args)
    return official[tool](args)
  }
}
export const stations = reader('stations')
export const list = reader('list')
export const detail = reader('detail')
export const search = reader('search')
export const departures = reader('departures')
export const connections = reader('connections')
export const roundTrips = reader('roundTrips')
