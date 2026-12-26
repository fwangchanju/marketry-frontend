import type { MarketFlag } from './marketFlag.ts'

// HOME 간밤 지표의 이름·소수 자리·국기와 그래프 계산. 값은 서버(/api/overnight-indicators)가 정한다.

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
  // 20시 값. 출처가 주지 않은 밤은 null이다(미국 조기 폐장일의 선물).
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
  flag?: MarketFlag
}

export interface IndicatorGroup {
  title: string
  // 목록에서 아무것도 고르지 않았을 때의 차트. 없으면 목록의 첫 지표를 보인다.
  chart?: IndicatorLabel
  items: readonly IndicatorLabel[]
}

// 묶음 네 개와 목록의 지표. 왼쪽은 위부터 미국 시장·금리·원자재, 오른쪽은 반도체·아시아다(2026-12-26 사용자 결정). 국기는 상장된 곳이 아니라 무엇을 보여 주는지로 정한다(EWY는 태극기).
export const INDICATOR_GROUPS: readonly IndicatorGroup[] = [
  {
    title: '미국 시장',
    chart: { code: 'SP500_FUTURES', name: 'S&P 500 선물', decimals: 2, flag: 'US' },
    items: [
      { code: 'DOW_FUTURES', name: '다우 선물', decimals: 0, flag: 'US' },
      { code: 'NASDAQ100_FUTURES', name: '나스닥 선물', decimals: 2, flag: 'US' },
      { code: 'RUSSELL2000_FUTURES', name: '러셀 2000 선물', decimals: 2, flag: 'US' },
      { code: 'VIX', name: 'VIX', decimals: 2, flag: 'US' },
    ],
  },
  {
    title: '반도체',
    chart: { code: 'SOXX', name: '반도체 ETF (SOXX)', decimals: 2, flag: 'US' },
    items: [
      { code: 'NVIDIA', name: '엔비디아', decimals: 2, flag: 'US' },
      { code: 'BROADCOM', name: '브로드컴', decimals: 2, flag: 'US' },
      { code: 'MICRON', name: '마이크론', decimals: 2, flag: 'US' },
      { code: 'SANDISK', name: '샌디스크', decimals: 2, flag: 'US' },
    ],
  },
  {
    title: '금리·원자재',
    chart: { code: 'US_TREASURY_10Y', name: '미국 10년물 금리', decimals: 3, flag: 'US' },
    items: [
      { code: 'DOLLAR_INDEX', name: 'DXY', decimals: 2, flag: 'US' },
      { code: 'WTI_FUTURES', name: 'WTI 유가 선물', decimals: 2 },
      { code: 'GOLD_FUTURES', name: '금 선물', decimals: 1 },
      { code: 'COPPER_FUTURES', name: '구리 선물', decimals: 3 },
    ],
  },
  {
    title: '아시아',
    items: [
      { code: 'EWY', name: '한국 ETF (EWY)', decimals: 2, flag: 'KR' },
      { code: 'NIKKEI225_FUTURES', name: '닛케이 선물', decimals: 0, flag: 'JP' },
      { code: 'USD_KRW', name: '달러/원', decimals: 2, flag: 'KR' },
      { code: 'USD_JPY', name: '달러/엔', decimals: 2, flag: 'JP' },
    ],
  },
]

// 목록에서 지표를 눌렀을 때 고른 지표. 기본 차트가 따로 있는 묶음은 고른 지표를 다시 누르면 기본 차트로 돌아간다(null).
export function nextSelection(group: IndicatorGroup, current: string | null, pressed: string): string | null {
  return group.chart && current === pressed ? null : pressed
}

// 차트에 그릴 지표.
export function chartLabelOf(group: IndicatorGroup, selected: string | null): IndicatorLabel {
  return group.items.find(item => item.code === selected) ?? group.chart ?? group.items[0]
}

export function formatPrice(value: number, decimals: number): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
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
