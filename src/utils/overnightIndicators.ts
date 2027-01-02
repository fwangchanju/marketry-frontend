import { toShortDateLabel, toSnapshotDateLabel } from './format.ts'

// TONIGHT 간밤 지표의 이름·소수 자리와 그래프 계산. 값은 서버(/api/overnight-indicators)가 정한다.

export interface IndicatorPoint {
  time: string
  price: number
}

export interface OvernightIndicator {
  code: string
  // 미국 정규장 마감 값(마감 전이면 지금 값)
  price: number
  // 그 밤에 거래가 없으면 null
  previousClose: number | null
  // 20시 값. 출처가 주지 않으면 null이다(미국 10년물 금리는 늘, 선물은 미국 조기 폐장일).
  basePrice: number | null
  // 08시까지의 마지막 값
  endPrice: number | null
  points: readonly IndicatorPoint[]
}

export interface NightTimes {
  start: string
  end: string
  regularOpen: string
  regularClose: string
}

export interface IndicatorLabel {
  code: string
  name: string
  decimals: number
}

export interface IndicatorGroup {
  title: string
  // 첫 지표가 처음에 보이는 차트다.
  items: readonly IndicatorLabel[]
}

// 묶음마다 목록에 두는 칸 수. 지표가 모자란 묶음(상품)은 남는 칸을 비워 줄 높이를 다른 묶음과 맞춘다(2026-12-26 사용자 결정).
export const GROUP_ROW_COUNT = 5

// 묶음 네 개와 목록의 지표. 왼쪽은 위부터 `미국 시장`·`환율·금리`, 오른쪽은 `반도체`·`상품`이다(2026-12-26 사용자 결정). 미국 10년물 금리는 밤 10시 무렵까지 값이 없어 기본 차트로 두지 않고 목록 끝에 둔다(2026-12-28 사용자 결정).
// 다우 선물은 정수로만 거래되지만 다른 지표처럼 소수 두 자리로 적는다(2026-12-26 사용자 결정).
export const INDICATOR_GROUPS: readonly IndicatorGroup[] = [
  {
    title: '미국 시장',
    items: [
      { code: 'SP500_FUTURES', name: 'S&P 500 선물', decimals: 2 },
      { code: 'NASDAQ100_FUTURES', name: '나스닥 선물', decimals: 2 },
      { code: 'DOW_FUTURES', name: '다우 선물', decimals: 2 },
      { code: 'RUSSELL2000_FUTURES', name: '러셀 2000 선물', decimals: 2 },
      { code: 'VIX', name: 'VIX', decimals: 2 },
    ],
  },
  {
    title: '반도체',
    items: [
      { code: 'SOXX', name: 'SOXX', decimals: 2 },
      { code: 'NVIDIA', name: '엔비디아', decimals: 2 },
      { code: 'MICRON', name: '마이크론', decimals: 2 },
      { code: 'SANDISK', name: '샌디스크', decimals: 2 },
      { code: 'EWY', name: 'EWY', decimals: 2 },
    ],
  },
  {
    title: '환율·금리',
    items: [
      { code: 'DOLLAR_INDEX', name: 'DXY', decimals: 3 },
      { code: 'USD_EUR', name: '달러/유로', decimals: 4 },
      { code: 'USD_JPY', name: '달러/엔', decimals: 3 },
      { code: 'USD_KRW', name: '달러/원', decimals: 2 },
      { code: 'US_TREASURY_10Y', name: '미국 10년물 금리', decimals: 3 },
    ],
  },
  {
    title: '상품',
    items: [
      { code: 'WTI_FUTURES', name: 'WTI 선물', decimals: 2 },
      { code: 'GOLD_FUTURES', name: '금 선물', decimals: 1 },
      { code: 'SILVER_FUTURES', name: '은 선물', decimals: 3 },
      { code: 'COPPER_FUTURES', name: '구리 선물', decimals: 3 },
    ],
  },
]

// HOME의 간밤 해외 지표 열 개. 다섯 개씩 두 줄로 세로로 놓는다(2027-01-02 사용자 결정).
const HOME_INDICATOR_CODES = ['SP500_FUTURES', 'NASDAQ100_FUTURES', 'VIX', 'SOXX', 'NVIDIA', 'MICRON', 'EWY', 'USD_KRW', 'WTI_FUTURES', 'GOLD_FUTURES']
const ALL_LABELS = INDICATOR_GROUPS.flatMap(group => group.items)
export const HOME_INDICATORS: readonly IndicatorLabel[] = HOME_INDICATOR_CODES.flatMap(code => ALL_LABELS.find(label => label.code === code) ?? [])

// 차트에 그릴 지표. 아무것도 고르지 않았으면 목록의 첫 지표다.
export function chartLabelOf(group: IndicatorGroup, selected: string | null): IndicatorLabel {
  return group.items.find(item => item.code === selected) ?? group.items[0]
}

export function formatPrice(value: number, decimals: number): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

export interface ListPrice {
  // 소수 두 자리까지의 값
  main: string
  // 작게 올려 쓰는 세 번째 소수 자리
  tail: string | null
  // 이 묶음에서 이 지표만 세 자리라 작은 자리를 줄 끝선 밖에 단다. 그래야 소수점이 세로로 맞는다.
  isTailOutside: boolean
}

// 목록의 현재 값은 소수점을 세로로 맞춘다(2026-12-26 사용자 결정). 세 자리 지표가 절반을 넘는 묶음(환율·금리)은 모두 세 자리로 적고, 그 밖에는 세 자리 지표(은·구리)만 작은 자리를 끝선 밖에 단다.
export function listPrice(value: number, label: IndicatorLabel, group: IndicatorGroup): ListPrice {
  const hasTailColumn = group.items.filter(item => item.decimals >= 3).length * 2 > group.items.length
  if (!hasTailColumn && label.decimals < 3) return { main: formatPrice(value, 2), tail: null, isTailOutside: false }
  const text = formatPrice(value, 3)
  return { main: text.slice(0, -1), tail: text.slice(-1), isTailOutside: !hasTailColumn }
}

// 묶음의 현재 값 가운데 가장 긴 것. 목록의 현재 값 칸 폭을 이 값에 맞춘다.
export function widestListPrice(group: IndicatorGroup, indicators: readonly OvernightIndicator[]): ListPrice | null {
  const prices = group.items.flatMap(label => {
    const indicator = indicators.find(item => item.code === label.code)
    return indicator ? [listPrice(indicator.price, label, group)] : []
  })
  return prices.reduce<ListPrice | null>((widest, price) => widest === null || price.main.length > widest.main.length ? price : widest, null)
}

export interface IndicatorChange {
  amount: string
  rate: string
  direction: 1 | -1 | 0
}

// 기준 값에서 얼마나 움직였는지. 표시 자리(소수 2자리)에서 0이면 부호와 색이 없다.
export function changeFrom(value: number | null, base: number | null, decimals: number): IndicatorChange | null {
  if (value === null || base === null || base === 0) return null
  const amount = value - base
  const rate = (amount / base) * 100
  const direction = Math.abs(rate) < 0.005 ? 0 : amount > 0 ? 1 : -1
  const sign = direction === 0 ? '' : direction > 0 ? '+' : '-'
  return { amount: `${sign}${formatPrice(Math.abs(amount), decimals)}`, rate: `${sign}${formatPrice(Math.abs(rate), 2)}%`, direction }
}

// 밤(20시~08시) 안에서의 가로 자리(%).
export function nightPosition(time: string, night: NightTimes): number {
  const start = Date.parse(night.start)
  return ((Date.parse(time) - start) / (Date.parse(night.end) - start)) * 100
}

// 값은 5분 간격이라 툴바 막대도 5분 단위로 내려 채운다(2026-12-28 사용자 결정).
const SLOT_MS = 5 * 60_000

// 밤의 어디까지 값을 받았는지(%). 받은 지표 중 가장 늦은 시각이고, 08시가 지났으면 거래가 일찍 끝난 밤이라도 끝까지 찬 것으로 본다.
export function nightProgress(indicators: readonly OvernightIndicator[], night: NightTimes, now: number): { position: number; time: string } {
  if (now >= Date.parse(night.end)) return { position: 100, time: night.end }
  const last = Math.max(Date.parse(night.start), ...indicators.flatMap(indicator => indicator.points.slice(-1)).map(point => Date.parse(point.time)))
  const time = new Date(Math.floor(last / SLOT_MS) * SLOT_MS).toISOString()
  return { position: Math.min(100, nightPosition(time, night)), time }
}

// 그 밤에 아직 거래가 없는 지표(밤 10시 무렵까지의 미국 금리). 정규장이 끝나도록 거래가 없으면 쉰 날이라 시작 전이 아니다.
export function isBeforeTrading(indicator: OvernightIndicator, night: NightTimes, progress: { time: string }): boolean {
  return indicator.points.length === 0 && Date.parse(progress.time) < Date.parse(night.regularClose)
}

const KST_OFFSET_MS = 9 * 60 * 60_000

// 차트에 아직 그릴 값이 없을 때의 문구. 10년물 금리는 그 시간에도 거래되지만 출처(야후)가 미국 08:20부터만 값을 주므로 그 시각을 적는다(2026-12-28 사용자 결정).
// 정규장 시작(미국 09:30)에서 거꾸로 세어 서머타임에는 21:20이 된다.
const TREASURY_MINUTES_BEFORE_OPEN = 70

export function waitingMessage(code: string, night: NightTimes): string {
  if (code !== 'US_TREASURY_10Y') return '거래 시작 전'
  const start = new Date(Date.parse(night.regularOpen) - TREASURY_MINUTES_BEFORE_OPEN * 60_000).toISOString()
  return `${kstDateTime(start).clock}부터 데이터 제공`
}

// 한국 날짜와 시각. 좁은 창에서는 연도를 뺀 shortDate를 쓴다.
export function kstDateTime(time: string): { date: string; shortDate: string; clock: string } {
  const kst = new Date(Date.parse(time) + KST_OFFSET_MS).toISOString().slice(0, 19)
  return { date: toSnapshotDateLabel(kst), shortDate: toShortDateLabel(kst), clock: kst.slice(11, 16) }
}

// 이보다 길게 거래가 비면 선을 끊는다. 선물의 정산 휴식(1시간)은 잇는다.
const LINE_BREAK_MS = 90 * 60_000
// 첫 거래가 20시에서 이 안이면 선을 20시 값에서 시작한다.
const BASE_JOIN_MS = 30 * 60_000
// 선이 위아래 끝에 붙지 않게 비우는 자리(%).
const EDGE = 2

export interface NightChart {
  line: string
  area: string
  // 기준 값의 세로 자리(%). 위는 상승색, 아래는 하락색이다.
  baseY: number
}

// 20시 값이 기준이다. 20시 값이 없는 밤에는 전일 종가를 기준으로 색만 나눈다.
export function nightChart(indicator: OvernightIndicator, night: NightTimes): NightChart | null {
  const base = indicator.basePrice ?? indicator.previousClose
  if (base === null || indicator.points.length === 0) return null
  const start = Date.parse(night.start)
  const segments: { x: number; price: number }[][] = []
  let previousTime: number | null = null
  for (const point of indicator.points) {
    const time = Date.parse(point.time)
    if (previousTime === null) {
      segments.push(indicator.basePrice !== null && time - start < BASE_JOIN_MS ? [{ x: 0, price: indicator.basePrice }] : [])
    } else if (time - previousTime > LINE_BREAK_MS) {
      segments.push([])
    }
    segments[segments.length - 1].push({ x: nightPosition(point.time, night), price: point.price })
    previousTime = time
  }
  const prices = [base, ...indicator.points.map(point => point.price)]
  const high = Math.max(...prices)
  const span = high - Math.min(...prices) || 1
  const yOf = (price: number) => Number((((high - price) / span) * (100 - EDGE * 2) + EDGE).toFixed(2))
  const baseY = yOf(base)
  const paths = segments.map(segment => ({
    line: `M${segment.map(point => `${point.x.toFixed(2)} ${yOf(point.price)}`).join('L')}`,
    from: segment[0].x.toFixed(2),
    to: segment[segment.length - 1].x.toFixed(2),
  }))
  return {
    line: paths.map(path => path.line).join(''),
    area: paths.map(path => `${path.line}L${path.to} ${baseY}L${path.from} ${baseY}Z`).join(''),
    baseY,
  }
}
