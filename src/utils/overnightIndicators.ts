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

// 큰 칸. 국기는 상장된 곳이 아니라 무엇을 보여 주는지로 정한다(EWY는 태극기, 2026-12-26 사용자 결정).
export const CHART_INDICATORS: readonly IndicatorLabel[] = [
  { code: 'SP500_FUTURES', name: 'S&P 500 선물', decimals: 2, flag: 'US' },
  { code: 'SOXX', name: '반도체 ETF (SOXX)', decimals: 2, flag: 'US' },
  { code: 'NIKKEI225_FUTURES', name: '닛케이 선물', decimals: 0, flag: 'JP' },
  { code: 'EWY', name: '한국 ETF (EWY)', decimals: 2, flag: 'KR' },
  { code: 'US_TREASURY_10Y', name: '미국 10년물 금리', decimals: 3, flag: 'US' },
  { code: 'WTI_FUTURES', name: 'WTI 유가 선물', decimals: 2 },
  { code: 'NASDAQ100_FUTURES', name: '나스닥 선물', decimals: 2, flag: 'US' },
  { code: 'USD_KRW', name: '원/달러', decimals: 2, flag: 'KR' },
  { code: 'VIX', name: 'VIX', decimals: 2, flag: 'US' },
]

// 아래 띠에 숫자만 두는 지표.
export const SIDE_INDICATORS: readonly IndicatorLabel[] = [
  { code: 'RUSSELL2000_FUTURES', name: '러셀 2000 선물', decimals: 2 },
  { code: 'NVIDIA', name: '엔비디아', decimals: 2 },
  { code: 'MICRON', name: '마이크론', decimals: 2 },
  { code: 'GOLD_FUTURES', name: '금 선물', decimals: 1 },
  { code: 'COPPER_FUTURES', name: '구리 선물', decimals: 3 },
]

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
