import { priceSuffix, type CurrencyUnit } from '@/utils/currencyUnit'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CandlestickSeries, ColorType, HistogramSeries, LineSeries, LineStyle, createChart, TickMarkType, type ISeriesApi, type Logical, type Time } from 'lightweight-charts'
import { AXIS_BADGE_HEIGHT, AXIS_FONT } from '@/utils/chartAxis'
import { dateWithWeekday } from '@/utils/format'
import { getJapanStockDailyCandles, getStockDailyCandles, getTaiwanStockDailyCandles, getUsaStockDailyCandles, type StockDailyCandle } from '@/api/stockChart'
import EmptyMessage, { EMPTY_DATA_MESSAGE } from '@/components/EmptyMessage'
import { useIsNarrowScreen } from '@/hooks/useIsNarrowScreen'
import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'
import { MainLoadError, MainLoading } from '@/components/LoadState'

type Market = 'korea' | 'japan' | 'usa' | 'taiwan'
type Interval = 'day' | 'week' | 'month'

interface Props {
  stockCode: string
  stockName: string
  // 어느 시장의 일봉인지 — 한국은 키움 일봉, 일본·미국은 야후 일봉을 읽는다.
  market: Market
}

// 받아 오는 기간(일) — 서버가 허용하는 최대치(10년)라 보관된 일봉을 전부 받는다. 왼쪽으로 끌면 이전 기록이 나온다.
const CANDLE_DAYS = 3650
// 봉 단위마다 처음 보이는 봉 수 — 일봉 약 1년(2027-01-01 사용자 결정, 예전 6개월), 주봉 약 2년, 월봉은 전체.
const VISIBLE_BARS: Record<Interval, number | null> = { day: 245, week: 104, month: null }
// 오른 봉·내린 봉 색(2026-11-20 사용자 결정: 증권사 앱 시안의 빨강·파랑). 차트에는 이 두 색 말고는 회색만 쓴다.
const UP_COLOR = '#f04452'
const DOWN_COLOR = '#3182f6'
// 봉 한 칸의 최소 폭(px) — 끝까지 축소하면 봉이 선처럼 보이지만 긴 흐름을 볼 수 있다. 처음 화면은 위의 봉 수로 정해진다.
// 4px(2026-12-06)·3px(2026-12-09)는 보이는 기간이 너무 짧아 0.5px로 낮췄다(2027-01-01 사용자 결정).
const MIN_BAR_SPACING = 0.5
// 날짜 줄 글자 하나가 차지한다고 볼 글자 수(라이브러리 기본 8). 연도를 두 자리로 줄인 뒤에도 눈금이 촘촘해지지 않게 그대로 둔다.
const TICK_MARK_CHARACTERS = 4
// 회색은 새 값을 만들지 않고 공통 무채색 단계(docs/ui-colors.md)만 쓴다(2026-12-16 사용자 결정). 캔버스에 그리는 곳은 resolveColor로 실제 값을 읽어 넘긴다.
// 커서 가격 배지와 0% 현재가 배지의 회색.
const FLAT_BADGE_COLOR = 'var(--ui-control)'
// 이동평균선 — 키움 HTS 차트와 같은 색 계열(자홍·노랑·초록·회색, 2026-12-16 사용자 결정)을 어두운 배경에 맞춰 밝게 쓴다. 2026-11-20의 초록 금지를 대체한다.
const MOVING_AVERAGES = [
  { days: 5, color: '#f04fd0' },
  { days: 20, color: '#efae00' },
  { days: 60, color: '#2fc463' },
  { days: 120, color: 'var(--ui-muted)' },
] as const
// 장중 임시 봉의 몸통 — 같은 빨강·파랑을 옅게 칠해 확정된 봉과 구분한다(테두리·심지는 진한 색 그대로).
const PROVISIONAL_UP_BODY = 'rgba(240, 68, 82, 0.35)'
const PROVISIONAL_DOWN_BODY = 'rgba(49, 130, 246, 0.35)'
const VOLUME_COLOR = 'var(--ui-control)'
const GRID_COLOR = 'var(--ui-surface)'
const LINE_COLOR = 'var(--ui-panel)'
const CROSSHAIR_COLOR = 'var(--ui-control-hover)'
const AXIS_TEXT_COLOR = 'var(--ui-muted)'
// 차트 라이브러리는 캔버스에 그려 CSS 변수를 못 읽는다. 변수의 실제 색을 rgb()로 바꾼다(섞은 색은 브라우저가 color(srgb 0~1)로 돌려준다).
function resolveColor(container: HTMLElement, color: string): string {
  const probe = document.createElement('span')
  probe.style.color = color
  container.append(probe)
  const computed = getComputedStyle(probe).color
  probe.remove()
  const mixed = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(computed)
  return mixed ? `rgb(${mixed.slice(1).map(channel => Math.round(Number(channel) * 255)).join(', ')})` : computed
}
const VOLUME_PANE_HEIGHT = 110
// MOBILE 거래량 칸 높이 — 좁은 화면에서 110px는 가격 칸을 너무 많이 가린다(2026-12-09 사용자 결정).
const MOBILE_VOLUME_PANE_HEIGHT = 70
// 아래 날짜 축의 높이(라이브러리 기본 글자 크기 기준).
const TIME_AXIS_HEIGHT = 28
// 마지막 봉과 오른쪽 가격축 사이에 비워 둘 봉 칸 수.
const RIGHT_OFFSET_BARS = 5
// 가격축 왼쪽 끝에서 축 숫자가 시작하는 거리(라이브러리 눈금 자리 5px, 안쪽 여백은 vite.config.ts에서 0으로 뺐다) — 직접 그리는 가격 배지 글자를 축 숫자 줄에 맞춘다.
const PRICE_TEXT_INSET = 5
// 가격 배지(현재가·커서) — 축 너비를 다 채우지 않고 자기 숫자에 맞춘 칸을 축 오른쪽 끝에 붙인다. 숫자 상하좌우가 약 4px로 보이게 한다.
// 축 너비에 맞추면 축에서 가장 긴 숫자(거래량 등)에 따라 왼쪽이 들쭉날쭉 비었다(2026-12-09 사용자 요청). 배지 둘레를 축 바탕색으로 덮던 칸은 눈금 숫자와 다른 배지를 잘라 보이게 해 없앴다(2026-12-16 사용자 결정).
const PRICE_BADGE_PAD_X = 4
const PRICE_BADGE_PAD_TOP = 3
const PRICE_BADGE_PAD_BOTTOM = 2
const PRICE_BADGE_LINE_GAP = 4

// 가격축 맨 위의 LH·LC·HC 세 줄(화면에 보이는 최저가→최고가, 최저가→현재가, 최고가→현재가의 등락률) 자리 높이. 이 안의 가격 눈금은 비우고,
// 봉과 현재가 배지가 이 줄을 가리지 않게 가격 칸 위 여백을 그 아래로 잡는다(2027-01-01 사용자 결정).
const RATE_ROWS_HEIGHT = 62
const PRICE_TOP_SPACE = 74
const PRICE_BOTTOM_MARGIN = 0.05
// 최고·최저 봉 옆 글자 — 봉을 가리키는 화살표까지의 폭과, 옆자리가 모자랄 때 봉 위·아래로 띄우는 거리.
const EXTREME_FONT_SIZE = 12
const EXTREME_LEADER_WIDTH = 25
const EXTREME_OFFSET_Y = 11
// 프리마켓의 오늘 칸 가로선 — 현재가 점선과 같은 높이라 굵고 희게 덧그린다. 축소해 봉이 가늘어져도 이 폭보다 짧아지지 않는다(2027-01-01 사용자 요청).
const AWAITING_LINE_HEIGHT = 3
const AWAITING_LINE_MIN_WIDTH = 8

// 숨긴 이동평균선(일수 목록)의 처음 값 — 모두 보인다. 매 렌더 새 배열을 넘기지 않게 상수로 둔다.
const NO_HIDDEN_AVERAGES: number[] = []

type PriceBadge = { top: number; text: string; color: string; sub?: string }
type ExtremeLabel = { text: string; x: number; y: number; side: 'left' | 'right' | 'center' }
type Extremes = { high: ExtremeLabel; low: ExtremeLabel; rangeRate: string; lowRate: string; highRate: string }
// 가격축 글자와 현재가·커서 배지 글자가 같은 크기로 보이도록 둘 다 이 값(px)을 쓴다.
const AXIS_FONT_SIZE = 12
// 오른쪽 축(가격·거래량 공통) — 글자는 오른쪽 끝에 붙이고, 글자 크기는 차트 너비에 맞춘 축 너비 안에 가장 긴 숫자가 들어가는 크기로 정한다(2026-11-28 사용자 요청).
const AXIS_WIDTH_RATIO = 0.22
const AXIS_MIN_WIDTH = 64
const AXIS_MAX_WIDTH = 104
const AXIS_SIDE_PADDING = 28
const AXIS_MIN_FONT = 9
// MOBILE 축 글자 최대 크기 — 14px까지 키우면 축이 화면 가로의 약 21%를 차지한다(2026-12-09 사용자 결정).
const MOBILE_AXIS_MAX_FONT = 11
// 축 바탕색 — 공통 색 기준(--ui-surface, #1a1a1a)이라 야간·주간 모드를 따라간다. 차트 바탕(--ui-background)보다 한 단계 밝다.
const AXIS_BACKGROUND = 'var(--ui-surface)'
// 거래량 칸 축은 천 단위를 K로 줄여 쓴다(40,000,000 → 40,000K). 숫자가 길면 축이 넓어져 가격 글자 오른쪽이 비어 보인다.
const volumeAxisText = (amount: number) => (Math.round(amount / 1000) === 0 ? '0' : `${Math.round(amount / 1000).toLocaleString('ko-KR')}K`)
const INTERVALS: { value: Interval; label: string }[] = [
  { value: 'day', label: '일봉' },
  { value: 'week', label: '주봉' },
  { value: 'month', label: '월봉' },
]

const DAILY_CANDLE_LOADERS = { korea: getStockDailyCandles, japan: getJapanStockDailyCandles, usa: getUsaStockDailyCandles, taiwan: getTaiwanStockDailyCandles }

// 화폐 단위를 붙인 가격 — 단위는 다른 화면과 같은 표기를 쓴다(1,000원, 1,000 JPY).
const CHART_CURRENCY: Record<Market, CurrencyUnit> = { korea: '원', japan: 'JPY', usa: 'USD', taiwan: 'TWD' }
function priceText(market: Market, value: number): string {
  return `${axisPriceText(market, value)}${priceSuffix(CHART_CURRENCY[market])}`
}

function axisPriceText(market: Market, value: number): string {
  return market === 'usa' || market === 'taiwan'
    ? value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : Math.round(value).toLocaleString('ko-KR')
}

// 일봉을 주봉(월요일 기준)·월봉으로 묶는다. 봉의 날짜는 그 묶음의 첫 거래일이다.
function groupCandles(candles: StockDailyCandle[], interval: Interval): StockDailyCandle[] {
  if (interval === 'day') return candles
  const grouped: StockDailyCandle[] = []
  let currentKey = ''
  for (const candle of candles) {
    let key = candle.date.slice(0, 7)
    if (interval === 'week') {
      const date = new Date(`${candle.date}T00:00:00Z`)
      date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
      key = date.toISOString().slice(0, 10)
    }
    const last = grouped[grouped.length - 1]
    if (key !== currentKey || !last) {
      currentKey = key
      grouped.push({ ...candle, todayVolumeMissing: candle.provisional === true && candle.volume === 0 })
    } else if (!candle.awaitingOpen) {
      last.high = Math.max(last.high, candle.high)
      last.low = Math.min(last.low, candle.low)
      last.close = candle.close
      last.volume += candle.volume
      if (candle.provisional) {
        last.provisional = true
        if (candle.volume === 0) last.todayVolumeMissing = true
      }
    }
  }
  return grouped
}

function movingAverage(candles: StockDailyCandle[], days: number) {
  const points: { time: Time; value: number }[] = []
  let sum = 0
  candles.forEach((candle, index) => {
    sum += candle.close
    if (index >= days) sum -= candles[index - days].close
    if (index >= days - 1) points.push({ time: candle.date as Time, value: sum / days })
  })
  return points
}

// 앞 봉의 종가에 견준 등락률.
function changeRate(price: number, previous: StockDailyCandle | undefined): number | null {
  return previous && previous.close !== 0 ? ((price - previous.close) / previous.close) * 100 : null
}

// 가격축 LH·LC·HC 숫자 — 자리가 좁아 % 없이 소수점 두 자리로 쓴다.
function extremeRateText(price: number, extreme: number): string {
  return (extreme === 0 ? 0 : (price / extreme - 1) * 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// 출처 배지를 누르면 TradingView 사이트에서 같은 종목 차트를 연다(2026-11-20 사용자 요청).
// 한국은 KRX:종목코드, 일본은 TSE:종목코드, 미국은 티커만 넘기면 TradingView가 거래소를 찾는다(야후 표기 BRK-B는 BRK.B로 바꾼다).
function tradingViewUrl(market: Market, stockCode: string): string {
  // 대만은 상장(TWSE)·장외(TPEX)에 따라 앞머리가 달라 종목 코드만 넘긴다.
  const symbol = market === 'korea' ? `KRX:${stockCode}` : market === 'japan' ? `TSE:${stockCode.replace(/\.T$/i, '')}` : stockCode.replace(/-/g, '.')
  return `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(symbol)}`
}

// 차트 라이브러리가 넘기는 시각(문자열·날짜 객체·초)을 YYYY-MM-DD로 바꾼다.
function timeToDate(time: Time): string {
  if (typeof time === 'string') return time
  if (typeof time === 'number') return new Date(time * 1000).toISOString().slice(0, 10)
  return `${time.year}-${String(time.month).padStart(2, '0')}-${String(time.day).padStart(2, '0')}`
}

const changeClass = (rate: number | null) => (rate === null || rate === 0 ? 'text-ui-white' : rate > 0 ? 'text-[#f04452]' : 'text-[#3182f6]')


// 지도 자리에 그리는 종목 차트 — 위 한 줄에 현재가·오늘 시세·일봉·주봉·월봉 버튼, 가운데 봉과 이동평균선, 아래 칸에 거래량.
// 마우스를 올린 날의 값은 떠 있는 상자로 보인다. TradingView Lightweight Charts(오픈소스)에 우리 일봉 데이터를 넣어 그린다.
export default function StockCandleChart({ stockCode, stockName, market }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [interval, setInterval] = useState<Interval>('day')
  // 마우스를 올린 봉의 순서. 없으면 가장 최근 봉 값을 보인다.
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const isMobile = useIsNarrowScreen()
  // 숨긴 이동평균선 — 일봉 버튼 옆 표시를 눌러 켜고 끈다. 로그인한 사용자만 이 브라우저에 기억한다(2026-11-20 사용자 요청).
  const [hiddenAverages, setHiddenAverages] = useLocalPersistedState<number[]>('chart.hiddenAverages', NO_HIDDEN_AVERAGES)
  const averageLinesRef = useRef(new Map<number, ISeriesApi<'Line'>>())
  const hiddenAveragesRef = useRef(hiddenAverages)
  // 날짜 배지 자리 — 커서의 가로 위치와 차트 크기.
  const [hoverAt, setHoverAt] = useState<{ x: number; width: number; height: number } | null>(null)
  // 거래량 칸의 위쪽 끝과 막대 바닥선 — 칸 높이가 화면 크기를 따라 바뀌므로 실제로 그려진 자리를 잰다.
  const [volumeArea, setVolumeArea] = useState<{ top: number; base: number } | null>(null)
  // 과거 쪽으로 끌어 마지막 봉이 빈칸 자리로 들어오면 그 빈칸 5개 자리를 바탕색으로 덮어 오른쪽 빈칸을 늘 남긴다(2026-12-06 사용자 결정).
  const [rightGapMask, setRightGapMask] = useState<{ left: number; width: number; height: number } | null>(null)
  // 아래 날짜 축 눈금 글자의 실제 세로 중심(컨테이너 위에서부터 px) — 날짜 배지 글자의 중심을 여기에 맞춘다.
  const [timeLabelCenter, setTimeLabelCenter] = useState<number | null>(null)
  // 오른쪽 가격축 위에 직접 그리는 배지 — 커서 가격(위·아래 칸)과 현재가. top은 차트 영역 위에서부터의 거리, left는 축 글자 시작 자리.
  const [priceBadges, setPriceBadges] = useState<{ textLeft: number; axisWidth: number; fontSize: number; textWidth: number; labelRight: number | null; cursor: PriceBadge | null; last: PriceBadge | null }>({ textLeft: 0, axisWidth: 0, fontSize: AXIS_FONT_SIZE, textWidth: 0, labelRight: null, cursor: null, last: null })
  // 화면에 보이는 봉의 최고·최저 글자와 가격축 LH·LC·HC.
  const [extremes, setExtremes] = useState<Extremes | null>(null)
  // 미국 프리마켓의 오늘 칸에 덧그리는 가로선 자리.
  const [awaitingLine, setAwaitingLine] = useState<{ left: number; top: number; width: number } | null>(null)
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['stock-daily-candles', market, stockCode, CANDLE_DAYS],
    queryFn: ({ signal }) => DAILY_CANDLE_LOADERS[market](stockCode, CANDLE_DAYS, signal),
    staleTime: 60_000,
  })
  const bars = useMemo(() => groupCandles(data ?? [], interval), [data, interval])

  useEffect(() => {
    const container = containerRef.current
    if (!container || bars.length === 0) return
    // 날짜 줄: 라이브러리는 달 첫 봉의 "n월" 글자가 옆 글자와 가깝다고 보면 빼고, 그 자리 근처 날짜("4일")를 대신 넣는다(설 연휴처럼 거래일이 적은 달).
    // 그 날짜 글자가 그달 첫 봉에서 글자 한 개 폭(봉 칸 수) 안쪽이면 "n월" 글자가 빠져서 대신 들어온 것이므로 "n월"로 바꿔 쓴다.
    // 글자 한 개 폭 안쪽이 아니면 "n월" 글자와 같이 보이는 보통 날짜라 그대로 둔다(2026-12-06 사용자 지적).
    const indexOfDate = new Map(bars.map((bar, index) => [bar.date, index]))
    const monthStartIndex = new Map<string, number>()
    bars.forEach((bar, index) => { if (!monthStartIndex.has(bar.date.slice(0, 7))) monthStartIndex.set(bar.date.slice(0, 7), index) })
    const tickMarkFormatter = (time: Time, type: TickMarkType) => {
      // 연도는 두 자리(26년)로 쓴다 — 네 자리는 창이 좁을 때 월봉에서 옆 연도와 겹쳤다(2026-12-16 사용자 요청).
      if (type === TickMarkType.Year && typeof time === 'string') return `${time.slice(2, 4)}년`
      if (type !== TickMarkType.DayOfMonth || typeof time !== 'string') return null
      const index = indexOfDate.get(time)
      const start = monthStartIndex.get(time.slice(0, 7))
      const first = bars[0] && chart.timeScale().logicalToCoordinate(0 as Logical)
      const second = bars.length > 1 ? chart.timeScale().logicalToCoordinate(1 as Logical) : null
      if (index === undefined || start === undefined || !first || second === null) return null
      // 라이브러리가 글자 한 개에 잡는 폭(글자 크기 기준, 아래 tickMarkMaxCharacterLength 글자)을 봉 칸 수로 바꾼다.
      const labelWidth = ((chart.options().layout.fontSize + 4) * 5 / 8) * TICK_MARK_CHARACTERS
      const minGap = Math.ceil(labelWidth / Math.max(0.5, second - first))
      return index - start < minGap ? `${Number(time.slice(5, 7))}월` : null
    }
    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: 'rgba(0, 0, 0, 0)' },
        textColor: resolveColor(container, AXIS_TEXT_COLOR),
        fontSize: AXIS_FONT_SIZE,
        // 축·날짜 배지 글자를 사이트 글꼴로 그린다. 기본 글꼴(윈도우에서는 Trebuchet 등)은 한글 요일이 섞이면 글자가 배지 아래로 처진다.
        fontFamily: getComputedStyle(document.body).fontFamily,
        panes: { separatorColor: resolveColor(container, LINE_COLOR) },
        // 라이브러리 기본 로고는 끄고, 아래에서 같은 출처 링크를 둥근 배지로 직접 그린다(출처 표시는 유지한다).
        attributionLogo: false,
      },
      grid: { vertLines: { visible: false }, horzLines: { color: resolveColor(container, GRID_COLOR) } },
      // 가격 칸 아래 빈 공간은 5%(2026-12-10 사용자 지시, 예전 10%). 위는 LH·LC·HC 세 줄 자리만큼 아래 placeBadges에서 칸 높이에 맞춰 다시 정한다.
      rightPriceScale: { borderVisible: false, scaleMargins: { top: PRICE_BOTTOM_MARGIN, bottom: PRICE_BOTTOM_MARGIN } },
      // 휠로 확대·축소할 때 커서 자리가 아니라 오른쪽 끝을 기준으로 해 마지막 봉과 빈칸 5개 자리는 그대로 두고 왼쪽 끝만 움직인다(2026-12-06 사용자 요청).
      // 첫 봉 왼쪽으로는 빈 공간이 생기지 않게 막고, 창 크기가 바뀌어도 보이던 기간을 그대로 둔다(같은 날 사용자 요청).
      // 오른쪽 끝은 라이브러리 fixRightEdge를 쓰면 빈칸 5개까지 없어져서, 아래에서 빈칸 5개를 넘지 않게 직접 되돌린다.
      // 날짜 줄 글자 폭은 실제 글자("3월", "26년")에 맞춰 잡는다. 라이브러리 기본(8글자)은 실제보다 넓어 거래일이 적은 달의 "n월"이 자주 빠졌다.
      timeScale: { borderVisible: false, rightOffset: RIGHT_OFFSET_BARS, rightBarStaysOnScroll: true, fixLeftEdge: true, lockVisibleTimeRangeOnResize: true, tickMarkMaxCharacterLength: TICK_MARK_CHARACTERS, tickMarkFormatter, minBarSpacing: MIN_BAR_SPACING },
      // 터치로 밀고 놓았을 때 미끄러지지 않게 한다. 미끄러지는 동안은 라이브러리가 매 프레임 위치를 다시 정해 빈칸 5개 되돌리기가 먹지 않아서,
      // MOBILE에서 빈칸 너머로 밀렸다가 멈춘 뒤에 제자리로 돌아왔다(2026-12-07 사용자 제보). 마우스는 원래 미끄러지지 않는다.
      kineticScroll: { touch: false },
      crosshair: {
        mode: 0,
        // 커서 십자선은 현재가 선과 같은 점선으로 그린다(기본 큰 점선은 너무 눈에 띈다, 2026-11-20 사용자 결정).
        // 아래 날짜 배지는 라이브러리 것 대신 직접 그린다(글자와 배지 가운데를 정확히 맞추려고, 2026-11-20 사용자 요청).
        vertLine: { color: resolveColor(container, CROSSHAIR_COLOR), style: LineStyle.Dashed, labelVisible: false },
        // 오른쪽 가격 배지(커서 가격·현재가)도 직접 그린다 — 라이브러리 배지는 글자 왼쪽 여백이 더 넓다(2026-11-20 사용자 요청).
        horzLine: { color: resolveColor(container, CROSSHAIR_COLOR), style: LineStyle.Dashed, labelVisible: false },
      },
      // 커서 아래 날짜 표시는 정보 줄과 같은 모양(2026-10-20 (화))으로 쓴다.
      // 가격 표시는 시리즈마다 따로 정한다(전체에 걸면 거래량 칸까지 소수점이 붙는다).
      localization: { locale: 'ko-KR', timeFormatter: (time: Time) => dateWithWeekday(timeToDate(time)) },
    })
    // 축 글자를 오른쪽 끝에 붙이려고 앞을 공백으로 채워 가장 긴 숫자와 폭을 맞춘다. 글자 크기는 축 너비에 맞춘다.
    const measure = document.createElement('canvas').getContext('2d')
    const fontFamily = getComputedStyle(document.body).fontFamily
    const textWidth = (text: string, size: number) => {
      if (!measure) return text.length * size * 0.6
      measure.font = `${size}px ${fontFamily}`
      return measure.measureText(text).width
    }
    const widestTexts = [axisPriceText(market, Math.max(...bars.map(bar => bar.high))), volumeAxisText(Math.max(...bars.map(bar => bar.volume)) * 1.05),
      // LH·LC·HC 줄도 축 안에 들어가게 전체 기간에서 가장 긴 값으로 함께 잰다.
      `LH\u2002${extremeRateText(Math.max(...bars.map(bar => bar.high)), Math.min(...bars.map(bar => bar.low)))}`,
      `HC\u2002${extremeRateText(bars[bars.length - 1].close, Math.max(...bars.map(bar => bar.high)))}`]
    let axisFont = AXIS_FONT_SIZE
    const widestWidth = () => Math.max(...widestTexts.map(text => textWidth(text, axisFont)))
    // 앞을 폭이 큰 공백부터 차례로 채워 오른쪽 끝을 맞춘다. 공백 개수가 많으면 글자 폭 오차가 쌓여서 큰 것(전각·반각)부터 쓰고, 남는 폭만 보통·얇은 공백으로 채운다.
    const PAD_CHARS = ['\u2003', '\u2002', ' ', '\u200A']
    const rightAligned = (text: string) => {
      let rest = widestWidth() - textWidth(text, axisFont)
      let pad = ''
      for (const char of PAD_CHARS) {
        const width = textWidth(char, axisFont)
        if (width < 0.3) continue
        const count = char === '\u200A' ? Math.max(0, Math.round(rest / width)) : Math.max(0, Math.floor(rest / width))
        pad += char.repeat(Math.min(count, 12))
        rest -= count * width
      }
      return pad + text
    }
    const fitFont = () => {
      const target = Math.min(AXIS_MAX_WIDTH, Math.max(AXIS_MIN_WIDTH, container.clientWidth * AXIS_WIDTH_RATIO))
      const base = Math.max(...widestTexts.map(text => textWidth(text, 10)))
      return Math.min(isMobile ? MOBILE_AXIS_MAX_FONT : AXIS_FONT, Math.max(AXIS_MIN_FONT, Math.floor((10 * (target - AXIS_SIDE_PADDING)) / base)))
    }
    axisFont = fitFont()
    chart.applyOptions({ layout: { fontSize: axisFont } })
    const priceFormat = { type: 'custom' as const, minMove: market === 'usa' ? 0.01 : 1, formatter: (price: number) => rightAligned(axisPriceText(market, price)) }
    // 가격축 눈금은 LH·LC·HC 자리에 걸리면 비운다. 눈금 글자는 봉 시리즈의 표기를 따른다.
    const axisTickText = (price: number): string => {
      const y = candles.priceToCoordinate(price)
      return y !== null && y < RATE_ROWS_HEIGHT + axisFont / 2 ? '' : priceFormat.formatter(price)
    }
    const candles: ISeriesApi<'Candlestick'> = chart.addSeries(CandlestickSeries, {
      priceFormat,
      lastValueVisible: false,
      // 현재가 점선은 라이브러리 것을 끄고 아래에서 직접 단다 — 과거를 볼 때 화면 맨 오른쪽 봉의 종가로 옮기려고.
      priceLineVisible: false,
      upColor: UP_COLOR, downColor: DOWN_COLOR, borderUpColor: UP_COLOR, borderDownColor: DOWN_COLOR, wickUpColor: UP_COLOR, wickDownColor: DOWN_COLOR,
    })
    // 장중 임시 봉(오늘, 5분 시세로 만든 값)은 몸통을 옅게 칠해 확정된 봉과 구분한다(2026-11-20 사용자 결정).
    // 미국 프리마켓의 오늘 칸은 네 값이 모두 전일 종가라 가로선으로 보인다(위에 흰 선을 덧그린다)(2027-01-01 사용자 결정).
    const awaitingColor = resolveColor(container, AXIS_TEXT_COLOR)
    candles.setData(bars.map(({ date, open, high, low, close, provisional, awaitingOpen }) => ({
      time: date as Time, open, high, low, close,
      ...(awaitingOpen ? { color: awaitingColor, borderColor: awaitingColor, wickColor: awaitingColor } : provisional ? { color: close >= open ? PROVISIONAL_UP_BODY : PROVISIONAL_DOWN_BODY } : {}),
    })))
    candles.applyOptions({ priceFormat: { ...priceFormat, formatter: axisTickText } })
    const averageLines = averageLinesRef.current
    averageLines.clear()
    for (const average of MOVING_AVERAGES) {
      const line = chart.addSeries(LineSeries, { priceFormat, color: resolveColor(container, average.color), lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, visible: !hiddenAveragesRef.current.includes(average.days) })
      line.setData(movingAverage(bars.filter(bar => !bar.awaitingOpen), average.days))
      averageLines.set(average.days, line)
    }
    // 거래량은 봉과 겹치지 않게 아래 칸(두 번째 판)에 회색 막대로 그린다.
    const volume = chart.addSeries(HistogramSeries, { priceFormat: { type: 'custom', minMove: 1, formatter: (amount: number) => rightAligned(volumeAxisText(amount)) }, color: resolveColor(container, VOLUME_COLOR), priceLineVisible: false, lastValueVisible: false }, 1)
    // 위의 여백은 가격 칸만이고, 거래량 칸은 10% 그대로다(여백 설정이 모든 칸에 걸려서 따로 되돌린다).
    volume.priceScale().applyOptions({ scaleMargins: { top: 0.1, bottom: 0.1 } })
    // 임시 봉은 거래량이 없어서 막대를 비워 둔다(주봉·월봉은 확정된 날의 거래량 합을 그대로 보인다).
    volume.setData(bars.map(({ date, volume: amount, provisional }) => (provisional && amount === 0 ? { time: date as Time } : { time: date as Time, value: amount })))
    chart.panes()[1]?.setHeight(isMobile ? MOBILE_VOLUME_PANE_HEIGHT : VOLUME_PANE_HEIGHT)
    const visible = VISIBLE_BARS[interval]
    // 오른쪽 끝은 일봉·주봉·월봉 모두 마지막 봉 뒤 빈칸 5개 자리다. 처음 보이는 봉 수가 정해지지 않았거나(월봉) 자료가 그보다 적으면 첫 봉부터 다 보인다.
    const rightEdge = bars.length + RIGHT_OFFSET_BARS
    chart.timeScale().setVisibleLogicalRange({ from: visible !== null && bars.length > visible ? bars.length - visible : 0, to: rightEdge })
    const indexByDate = new Map(bars.map((bar, index) => [bar.date, index]))
    const volumeFormat = volumeAxisText
    const lastBar = bars[bars.length - 1]
    // 현재가 배지 둘째 줄의 등락률 — 위 정보 줄과 같은 값(마지막 일봉의 전일 종가 대비)이다.
    const tradedDays = (data ?? []).filter(candle => !candle.awaitingOpen)
    const lastRate = tradedDays.length > 0 ? changeRate(tradedDays[tradedDays.length - 1].close, tradedDays[tradedDays.length - 2]) : null
    // 배지·점선은 화면 맨 오른쪽(빈칸 바로 왼쪽)에 보이는 봉의 종가·등락률을 따른다. 처음 화면에서는 마지막 봉이다(2026-12-06 사용자 결정).
    // 마지막 봉은 위 정보 줄과 같은 값(마지막 일봉의 전일 종가 대비)을, 그 앞 봉은 바로 앞 봉 종가 대비를 쓴다.
    const { priceLineWidth, priceLineStyle } = candles.options()
    let badgeIndex = -1
    const badgeBarIndex = () => {
      const range = chart.timeScale().getVisibleLogicalRange()
      if (!range) return bars.length - 1
      return Math.max(0, Math.min(bars.length - 1, Math.floor(range.to - RIGHT_OFFSET_BARS - 1 + 0.01)))
    }
    const badgeRate = (index: number) => (index === bars.length - 1 ? lastRate : changeRate(bars[index].close, bars[index - 1]))
    const badgeRateText = (rate: number | null) => (rate === null ? undefined : `${rate > 0 ? '+' : ''}${rate.toFixed(2)}%`)
    // 배지·점선 색은 봉 색(시가 대비)이 아니라 등락률 부호로 정한다: 오르면 빨강, 내리면 파랑, 0%거나 비교할 앞 봉이 없으면 커서 배지와 같은 회색(2026-12-06 사용자 지시).
    const flatBadgeColor = resolveColor(container, FLAT_BADGE_COLOR)
    const badgeRateColor = (rate: number | null) => (rate === null || rate === 0 ? flatBadgeColor : rate > 0 ? UP_COLOR : DOWN_COLOR)
    const badgePriceLine = candles.createPriceLine({ price: lastBar.close, color: badgeRateColor(lastRate), lineWidth: priceLineWidth, lineStyle: priceLineStyle, axisLabelVisible: false })
    let cursorBadge: PriceBadge | null = null
    // 라이브러리가 그린 축 숫자의 실제 오른쪽 끝과 날짜 눈금 글자의 세로 중심 — 직접 그리는 배지들을 그 자리에 맞춘다. 글자 크기·축 너비가 바뀔 때만 다시 잰다.
    let labelRight: number | null = null
    let timeLabelAt: number | null = null
    let labelKey = ''
    const measureAxisLabels = (axisWidth: number) => {
      const key = `${axisWidth}|${axisFont}|${container.clientWidth}`
      if (key === labelKey) return
      labelKey = key
      try {
        const shot = chart.takeScreenshot()
        const ctx = shot.getContext('2d')
        if (!ctx) return
        const scale = shot.width / container.clientWidth
        const startX = Math.floor((container.clientWidth - axisWidth) * scale)
        const height = Math.max(1, Math.floor(chart.paneSize(0).height * scale))
        const { data, width } = ctx.getImageData(startX, 0, shot.width - startX, height)
        let maxX = -1
        for (let y = 0; y < height; y += 1) {
          for (let x = width - 1; x > maxX; x -= 1) {
            const at = (y * width + x) * 4
            if (data[at + 3] > 100 && data[at] + data[at + 1] + data[at + 2] > 300) {
              maxX = x
              break
            }
          }
        }
        labelRight = maxX < 0 ? null : (startX + maxX + 1) / scale
        // 날짜 축은 아래쪽 TIME_AXIS_HEIGHT 만큼이다. 그 안에서 글자가 그려진 줄만 골라 가운데를 잰다.
        const timeHeight = Math.max(1, Math.floor((chart.timeScale().height() || TIME_AXIS_HEIGHT) * scale))
        const timeTop = shot.height - timeHeight
        const timePixels = ctx.getImageData(0, timeTop, shot.width, timeHeight).data
        let firstRow = -1
        let lastRow = -1
        for (let y = 0; y < timeHeight; y += 1) {
          let bright = 0
          for (let x = 0; x < shot.width; x += 1) {
            const at = (y * shot.width + x) * 4
            if (timePixels[at + 3] > 100 && timePixels[at] + timePixels[at + 1] + timePixels[at + 2] > 380) bright += 1
          }
          if (bright >= 3) {
            if (firstRow < 0) firstRow = y
            lastRow = y
          }
        }
        timeLabelAt = firstRow < 0 ? null : (timeTop + (firstRow + lastRow + 1) / 2) / scale
      } catch {
        labelRight = null
        timeLabelAt = null
      }
    }
    // 화면에 보이는 봉(오른쪽 빈칸 덮개 아래는 뺀다) 가운데 최고·최저를 찾아 그 봉 옆에 가격을 적는다(날짜는 뺐다, 2027-01-01 사용자 결정).
    // 글자는 자리가 넓은 쪽 옆에 두고, 양옆 모두 모자라면 최고는 봉 위, 최저는 봉 아래에 둔다.
    const findExtremes = (): Extremes | null => {
      const range = chart.timeScale().getVisibleLogicalRange()
      if (!range) return null
      const end = badgeBarIndex()
      const start = Math.min(end, Math.max(0, Math.ceil(range.from)))
      let highest = start
      let lowest = start
      for (let index = start + 1; index <= end; index += 1) {
        if (bars[index].high > bars[highest].high) highest = index
        if (bars[index].low < bars[lowest].low) lowest = index
      }
      const plotWidth = chart.timeScale().width()
      const label = (index: number, price: number, name: string, offset: number): ExtremeLabel | null => {
        const x = chart.timeScale().logicalToCoordinate(index as Logical)
        const y = candles.priceToCoordinate(price)
        if (x === null || y === null) return null
        const text = `${name} ${axisPriceText(market, price)}`
        const width = textWidth(text, EXTREME_FONT_SIZE)
        const side = x > plotWidth / 2 ? 'left' : 'right'
        if ((side === 'left' ? x : plotWidth - x) >= width + EXTREME_LEADER_WIDTH + 4) return { text, x, y, side }
        return { text, x: Math.min(Math.max(x, width / 2 + 4), plotWidth - width / 2 - 4), y: y + offset, side: 'center' }
      }
      const high = label(highest, bars[highest].high, '최고', -EXTREME_OFFSET_Y)
      const low = label(lowest, bars[lowest].low, '최저', EXTREME_OFFSET_Y)
      return high && low ? { high, low, rangeRate: extremeRateText(bars[highest].high, bars[lowest].low), lowRate: extremeRateText(lastBar.close, bars[lowest].low), highRate: extremeRateText(lastBar.close, bars[highest].high) } : null
    }
    let priceTopMargin = 0
    // 현재가 배지 자리는 화면을 끌거나 크기가 바뀌면 달라지므로 그때마다 다시 잰다.
    let hasPlaced = false
    const placeBadges = () => {
      const volumeTop = chart.paneSize(0).height + 1
      hasPlaced = true
      const topMargin = Math.min(0.4, PRICE_TOP_SPACE / Math.max(1, chart.paneSize(0).height))
      if (Math.abs(topMargin - priceTopMargin) > 0.001) {
        priceTopMargin = topMargin
        candles.priceScale().applyOptions({ scaleMargins: { top: topMargin, bottom: PRICE_BOTTOM_MARGIN } })
        schedulePlace()
      }
      setExtremes(findExtremes())
      setVolumeArea({ top: volumeTop, base: volumeTop + (volume.priceToCoordinate(0) ?? chart.paneSize(1).height) })
      const index = badgeBarIndex()
      const badgeBar = bars[index]
      const rate = badgeRate(index)
      const badgeColor = badgeRateColor(rate)
      if (index !== badgeIndex) {
        badgeIndex = index
        badgePriceLine.applyOptions({ price: badgeBar.close, color: badgeColor })
      }
      const lastY = candles.priceToCoordinate(badgeBar.close)
      // 빈칸 자리는 처음 화면에서 마지막 봉 칸의 오른쪽 끝부터 가격축까지다. 과거로 끈 칸 수(rightEdge - range.to)만큼 마지막 봉이 오른쪽으로
      // 가 있으므로 그만큼 되돌린 자리 + 반 칸이 경계다. 라이브러리의 오른쪽 끝 좌표는 칸 번호와 딱 맞지 않아 마지막 봉 좌표로 잰다.
      // 봉 폭은 마지막 두 봉 사이 거리다(라이브러리의 좌표 변환은 소수 칸 번호를 받지 않는다).
      const range = chart.timeScale().getVisibleLogicalRange()
      const lastX = chart.timeScale().logicalToCoordinate((bars.length - 1) as Logical)
      const prevX = chart.timeScale().logicalToCoordinate((bars.length - 2) as Logical)
      const plotWidth = chart.timeScale().width()
      const gapLeft = range && range.to < rightEdge - 0.01 && lastX !== null && prevX !== null ? lastX - (rightEdge - range.to - 0.5) * (lastX - prevX) : null
      setRightGapMask(gapLeft === null || gapLeft >= plotWidth ? null : { left: Math.max(0, gapLeft), width: plotWidth - Math.max(0, gapLeft), height: chart.paneSize(0).height + 1 + chart.paneSize(1).height })
      const awaitingY = lastBar.awaitingOpen ? candles.priceToCoordinate(lastBar.close) : null
      const barWidth = lastX !== null && prevX !== null ? lastX - prevX : 0
      const awaitingLeft = (lastX ?? 0) - barWidth * 0.4
      const awaitingWidth = Math.min(Math.max(AWAITING_LINE_MIN_WIDTH, barWidth * 0.8), plotWidth - awaitingLeft)
      setAwaitingLine(awaitingY === null || lastX === null || awaitingWidth <= 0 ? null : { left: awaitingLeft, top: awaitingY - AWAITING_LINE_HEIGHT / 2, width: awaitingWidth })
      const nextFont = fitFont()
      if (nextFont !== axisFont) {
        axisFont = nextFont
        chart.applyOptions({ layout: { fontSize: axisFont } })
        schedulePlace()
      }
      const axisWidth = chart.priceScale('right').width()
      measureAxisLabels(axisWidth)
      setTimeLabelCenter(timeLabelAt)
      setPriceBadges({
        labelRight,
        textLeft: container.clientWidth - axisWidth + PRICE_TEXT_INSET,
        axisWidth,
        fontSize: axisFont,
        textWidth: widestWidth(),
        cursor: cursorBadge,
        last: lastY === null ? null : { top: lastY, text: axisPriceText(market, badgeBar.close), sub: badgeRateText(rate), color: badgeColor },
      })
    }
    let frame = 0
    const schedulePlace = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(placeBadges)
    }
    chart.timeScale().subscribeVisibleLogicalRangeChange(schedulePlace)
    // 가격축을 끌거나 두 번 눌러 세로 비율이 바뀌면 위 이벤트가 오지 않는다. 차트가 다시 그려질 때마다 최고·최저·배지 자리를 맞춘다.
    candles.attachPrimitive({ updateAllViews: schedulePlace })
    // 마지막 봉 오른쪽 빈칸이 5개를 넘으면 5개 자리로 되돌린다. 끌었을 때는 보이는 폭을 그대로 옮기고,
    // 축소해서 자료 전체보다 넓어졌을 때는(주봉·월봉에서 오른쪽이 텅 비던 문제) 첫 봉부터 빈칸 5개까지로 맞춘다.
    // 끌기를 놓고 움직임이 멈추면 봉이 칸 중간에 걸치지 않게 가장 가까운 봉 칸으로 맞춘다(2026-12-06 사용자 요청).
    // 누르고 있는 동안은 부드럽게 따라가고, 터치로 밀고 놓아 미끄러지는 동안에도 멈춘 뒤에 맞춘다.
    let isPressed = false
    let snapTimer = 0
    const snapToBar = () => {
      const range = chart.timeScale().getVisibleLogicalRange()
      if (!range || isPressed) return
      const shift = Math.round(range.to) - range.to
      if (Math.abs(shift) > 0.01) chart.timeScale().setVisibleLogicalRange({ from: range.from + shift, to: range.to + shift })
    }
    const scheduleSnap = () => {
      window.clearTimeout(snapTimer)
      snapTimer = window.setTimeout(snapToBar, 120)
    }
    const handlePress = () => { isPressed = true; window.clearTimeout(snapTimer) }
    const handleRelease = () => { if (!isPressed) return; isPressed = false; scheduleSnap() }
    container.addEventListener('pointerdown', handlePress)
    window.addEventListener('pointerup', handleRelease)
    window.addEventListener('pointercancel', handleRelease)
    chart.timeScale().subscribeVisibleLogicalRangeChange(range => {
      if (!range) return
      if (range.to > rightEdge + 0.01) {
        const width = range.to - range.from
        chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, rightEdge - width), to: rightEdge })
        return
      }
      if (!isPressed) scheduleSnap()
    })
    const resizeObserver = new ResizeObserver(schedulePlace)
    resizeObserver.observe(container)
    schedulePlace()
    chart.subscribeCrosshairMove(param => {
      // 커서 가격 배지 — 위 칸이면 가격, 아래 칸이면 거래량. 아래 칸 좌표는 위 칸 높이와 칸 사이 선(1px)만큼 내려서 그린다.
      // 마우스가 차트 자리에 있는 채로 열리면 차트가 처음 그려지기 전에 불린다. 그때는 칸 크기를 읽을 수 없어 넘기고, 예약된 첫 자리 잡기에 맡긴다.
      if (!hasPlaced) return
      cursorBadge = null
      if (param.point && param.paneIndex !== undefined) {
        const isVolume = param.paneIndex === 1
        const value = (isVolume ? volume : candles).coordinateToPrice(param.point.y)
        if (value !== null) {
          const top = isVolume ? chart.paneSize(0).height + 1 + param.point.y : param.point.y
          cursorBadge = { top, text: isVolume ? volumeFormat(value) : axisPriceText(market, value), color: FLAT_BADGE_COLOR }
        }
      }
      placeBadges()
      const index = typeof param.time === 'string' ? indexByDate.get(param.time) : undefined
      setHoverIndex(index === undefined || !param.point ? null : index)
      setHoverAt(index === undefined || !param.point ? null : { x: param.point.x, width: container.clientWidth, height: container.clientHeight })
    })
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(snapTimer)
      container.removeEventListener('pointerdown', handlePress)
      window.removeEventListener('pointerup', handleRelease)
      window.removeEventListener('pointercancel', handleRelease)
      resizeObserver.disconnect()
      setHoverIndex(null)
      setHoverAt(null)
      setRightGapMask(null)
      setExtremes(null)
      setAwaitingLine(null)
      setTimeLabelCenter(null)
      setPriceBadges({ textLeft: 0, axisWidth: 0, fontSize: AXIS_FONT_SIZE, textWidth: 0, labelRight: null, cursor: null, last: null })
      chart.remove()
    }
  }, [bars, data, interval, isMobile, market])

  // 이동평균선을 켜고 끌 때는 차트를 다시 만들지 않고 선만 숨긴다.
  useEffect(() => {
    hiddenAveragesRef.current = hiddenAverages
    for (const [days, line] of averageLinesRef.current) line.applyOptions({ visible: !hiddenAverages.includes(days) })
  }, [hiddenAverages])

  if (isLoading) return <MainLoading />
  if (isError) return <MainLoadError onRetry={() => { void refetch() }} />
  if (!data || data.length === 0) return <div className="relative flex-1"><EmptyMessage message={EMPTY_DATA_MESSAGE} topClass="top-0" /></div>

  // 프리마켓의 오늘 칸은 거래된 날이 아니라서 위 정보 줄은 마지막으로 거래된 날의 값을 쓴다.
  const tradedDays = data.filter(candle => !candle.awaitingOpen)
  const latest = tradedDays[tradedDays.length - 1] ?? data[data.length - 1]
  const previous = tradedDays[tradedDays.length - 2]
  const latestRate = changeRate(latest.close, previous)
  const latestDiff = previous ? latest.close - previous.close : 0

  const lastIndex = bars.length > 1 && bars[bars.length - 1].awaitingOpen ? bars.length - 2 : bars.length - 1
  const shownIndex = hoverIndex !== null && hoverIndex < bars.length ? hoverIndex : lastIndex
  const shownBar = bars[shownIndex]
  return (
    <div className="flex min-h-0 flex-1 flex-col tabular-nums">
      {/* 차트를 넓게 보도록 종목명·현재가·등락률과 버튼을 한 줄에 모은다(2026-11-20 사용자 결정). */}
      {/* 첫 줄: 종목명·현재가·등락률, 둘째 줄: 일봉·주봉·월봉과 그 오른쪽에 이동평균선 표시(2026-11-20 사용자 결정). */}
      <div className="flex shrink-0 flex-col gap-1.5 px-3 pb-2 pt-1.5 text-xs">
        <div className="flex items-center gap-4">
          <div className="flex shrink-0 items-baseline gap-1.5 text-base">
            <span className="mr-1 font-bold text-ui-white">{stockName}</span>
            <span className={`font-medium ${changeClass(latestRate)}`}>{priceText(market, latest.close)}</span>
            {latestRate !== null && (
              <span className={`font-medium ${changeClass(latestRate)}`}>
                {latestRate > 0 ? '▲' : latestRate < 0 ? '▼' : ''}{axisPriceText(market, Math.abs(latestDiff))} ({latestRate > 0 ? '+' : ''}{latestRate.toFixed(2)}%)
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div role="group" aria-label="봉 단위" className="flex shrink-0 gap-1">
            {INTERVALS.map(option => (
              <button
                key={option.value}
                type="button"
                aria-pressed={interval === option.value}
                onClick={() => setInterval(option.value)}
                className={`cursor-pointer rounded-md border-0 px-2.5 py-1 text-[13px] leading-4 font-semibold ${interval === option.value ? 'bg-ui-control text-ui-white' : 'bg-transparent text-ui-text hover:bg-ui-panel'}`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div aria-label="이동평균선" className="flex shrink-0 gap-2">
            {MOVING_AVERAGES.map(average => (
              <button
                key={average.days}
                type="button"
                aria-pressed={!hiddenAverages.includes(average.days)}
                aria-label={`${average.days}일 이동평균선 ${hiddenAverages.includes(average.days) ? '보이기' : '숨기기'}`}
                data-hint={`${average.days}일선 ${hiddenAverages.includes(average.days) ? '보이기' : '숨기기'}`}
                onClick={() => setHiddenAverages(hidden => (hidden.includes(average.days) ? hidden.filter(days => days !== average.days) : [...hidden, average.days]))}
                className={`inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[13px] leading-4 ${hiddenAverages.includes(average.days) ? 'opacity-35' : ''}`}
                style={{ color: average.color }}
              >
                <i aria-hidden="true" className="inline-block h-0.5 w-3" style={{ backgroundColor: average.color }} />{average.days}
              </button>
            ))}
          </div>
        </div>
        {/* 셋째 줄: 마우스를 올린 날(없으면 가장 최근 날)의 값. 차트를 가리지 않게 상자 대신 줄로 보인다(2026-11-20 사용자 결정). 가격은 화폐 단위 없이 앞 봉 종가 대비 등락률을 괄호로 붙인다(2026-11-26 사용자 결정). 날짜는 아래 축 배지와 겹쳐 뺐다. 폭이 좁은 MOBILE은 두 칸씩 두 줄이다. */}
        {shownBar && (
          <div className="grid min-h-4 w-fit grid-cols-2 items-center gap-x-3 gap-y-1 whitespace-nowrap min-[769px]:flex">
            {shownBar.awaitingOpen ? (
              <span><span className="mr-1 text-ui-muted">전일 종가</span><span className="text-ui-text">{axisPriceText(market, shownBar.close)}</span></span>
            ) : ([['시가', shownBar.open], ['고가', shownBar.high], ['저가', shownBar.low], ['종가', shownBar.close]] as const).map(([label, value]) => {
              const rate = changeRate(value, bars[shownIndex - 1])
              return (
                <span key={label}>
                  <span className="mr-1 text-ui-muted">{label}</span>
                  <span className="text-ui-text">{axisPriceText(market, value)}</span>
                  {rate !== null && <span className={`ml-1 ${changeClass(rate)}`}>({rate > 0 ? '+' : ''}{rate.toFixed(2)}%)</span>}
                </span>
              )
            })}
          </div>
        )}
      </div>
      <div className="relative min-h-0 flex-1 border-t border-ui-panel">
        {priceBadges.axisWidth > 0 && <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0" style={{ width: priceBadges.axisWidth, backgroundColor: AXIS_BACKGROUND }} />}
        <div ref={containerRef} className="absolute inset-0" />
        {awaitingLine && <div aria-hidden="true" data-chart-awaiting className="pointer-events-none absolute z-[1] bg-ui-white" style={{ ...awaitingLine, height: AWAITING_LINE_HEIGHT }} />}
        {rightGapMask && <div aria-hidden="true" data-chart-right-gap className="pointer-events-none absolute top-0 z-[1] bg-ui-background" style={{ left: rightGapMask.left, width: rightGapMask.width, height: rightGapMask.height }} />}
        {/* 가격축 맨 위 — 화면에 보이는 최저가에서 최고가까지(LH), 최저가(LC)·최고가(HC)에서 현재가까지의 등락률. 숫자는 아래 가격 눈금과 오른쪽 끝을 맞춘다(2027-01-01 사용자 결정). */}
        {extremes && priceBadges.axisWidth > 0 && (
          <div
            data-chart-extreme-rates
            className="pointer-events-none absolute z-[2] flex flex-col whitespace-nowrap"
            style={{ top: 6, left: priceBadges.textLeft, width: (priceBadges.labelRight ?? priceBadges.textLeft + priceBadges.textWidth) - priceBadges.textLeft, fontSize: priceBadges.fontSize, lineHeight: '18px' }}
          >
            <div className="flex justify-between" style={{ color: UP_COLOR }}><span>LH</span><span>{extremes.rangeRate}</span></div>
            <div className="flex justify-between" style={{ color: UP_COLOR }}><span>LC</span><span>{extremes.lowRate}</span></div>
            <div className="flex justify-between" style={{ color: DOWN_COLOR }}><span>HC</span><span>{extremes.highRate}</span></div>
          </div>
        )}
        {extremes && ([['high', extremes.high, UP_COLOR], ['low', extremes.low, DOWN_COLOR]] as const).map(([key, label, color]) => (
          <div
            key={key}
            data-chart-extreme={key}
            className={`pointer-events-none absolute z-[2] flex items-center gap-1 whitespace-nowrap leading-4 ${label.side === 'left' ? 'flex-row-reverse' : ''}`}
            style={{ color, fontSize: EXTREME_FONT_SIZE, top: label.y, left: label.x + (label.side === 'left' ? -3 : label.side === 'right' ? 3 : 0), transform: `translate(${label.side === 'left' ? '-100%' : label.side === 'right' ? '0' : '-50%'}, -50%)` }}
          >
            {/* 가는 선 끝에 작은 화살촉 — 증권사 앱처럼 최고·최저 봉을 가리킨다(2027-01-01 사용자 지시). */}
            {label.side !== 'center' && (
              <svg aria-hidden="true" width="20" height="7" viewBox="0 0 20 7" className={`shrink-0 ${label.side === 'left' ? '-scale-x-100' : ''}`}>
                <path d="M5 3.5H20" stroke="currentColor" />
                <path d="M0 3.5 6 0.5V6.5Z" fill="currentColor" />
              </svg>
            )}
            <span style={{ textShadow: '0 0 3px var(--ui-background), 0 0 3px var(--ui-background)' }}>{label.text}</span>
          </div>
        ))}
        {[priceBadges.last, priceBadges.cursor].map((badge, order) => badge && (
          <div
            key={order === 0 ? 'last' : 'cursor'}
            aria-hidden="true"
            className="pointer-events-none absolute z-10 flex justify-end whitespace-nowrap leading-none text-ui-white"
            style={{ fontSize: priceBadges.fontSize, left: priceBadges.textLeft - PRICE_TEXT_INSET, width: priceBadges.axisWidth, top: badge.top - PRICE_BADGE_PAD_TOP - priceBadges.fontSize / 2 }}
          >
            <div className="flex flex-col items-end" style={{ padding: `${PRICE_BADGE_PAD_TOP}px ${PRICE_BADGE_PAD_X}px ${PRICE_BADGE_PAD_BOTTOM}px`, rowGap: PRICE_BADGE_LINE_GAP, backgroundColor: badge.color }}>
              <span className="shrink-0 font-medium" style={{ height: priceBadges.fontSize }}>{badge.text}</span>
              {badge.sub && <span className="shrink-0 font-medium" style={{ height: priceBadges.fontSize }}>{badge.sub}</span>}
            </div>
          </div>
        ))}
        {hoverAt && shownBar && hoverIndex !== null && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-10 flex -translate-x-1/2 items-center justify-center whitespace-nowrap bg-ui-control px-1.5 leading-none text-ui-white"
            style={{
              left: Math.min(Math.max(hoverAt.x, 70), hoverAt.width - 70),
              // 배지 높이는 22px로 통일하고, 중심만 뒤의 날짜 눈금 글자 중심에 놓는다.
              top: (timeLabelCenter ?? hoverAt.height - TIME_AXIS_HEIGHT / 2) - AXIS_BADGE_HEIGHT / 2,
              height: AXIS_BADGE_HEIGHT,
              fontSize: priceBadges.fontSize,
            }}
          >
            {dateWithWeekday(shownBar.date)}
          </div>
        )}
        {/* 거래량 — 거래량 칸 왼쪽 위에 고정한다. 마우스를 올린 날(없으면 가장 최근 날)의 값이다(2026-11-26 사용자 결정). */}
        {shownBar && volumeArea && (
          <div
            data-chart-volume
            className="pointer-events-none absolute left-3 z-10 text-xs leading-4 whitespace-nowrap"
            style={{ top: volumeArea.top + 4 }}
          >
            <span className="mr-1 text-ui-muted">거래량</span>
            {shownBar.provisional && shownBar.volume === 0
              ? <span className="text-ui-muted">(집계 전)</span>
              : <span className="text-ui-text">{shownBar.volume.toLocaleString('ko-KR')}</span>}
            {/* 한국 임시 봉은 오늘 거래량이 없어 주봉·월봉 합에서 빠진다. 일본은 장중에도 그때까지의 거래량이 와서 따로 적지 않는다(시각은 툴바에 있다). */}
            {shownBar.provisional && shownBar.volume > 0 && shownBar.todayVolumeMissing && <span className="ml-1 text-ui-muted">(오늘 미포함)</span>}
          </div>
        )}
        {/* TradingView 출처 표시 — 차트 라이브러리 사용 조건이라 지우지 않는다. 기본 로고 대신 둥근 배지로 보이고, 누르면 TradingView에서 이 종목 차트를 연다(2026-11-20 사용자 결정). */}
        <a
          href={tradingViewUrl(market, stockCode)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="TradingView에서 이 종목 차트 열기"
          data-hint="TradingView에서 이 종목 차트 열기"
          // 거래량 칸의 왼쪽 아래, 막대 바닥선 바로 위에 막대와 겹쳐 둔다(왼쪽 위는 거래량 글자 자리, 2026-11-26 사용자 결정).
          style={volumeArea ? { top: volumeArea.base - 2, transform: 'translateY(-100%)' } : { bottom: TIME_AXIS_HEIGHT + 14 }}
          className="absolute left-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-ui-control bg-ui-surface text-ui-white hover:border-ui-control-hover"
        >
          <svg aria-hidden="true" width="24" height="13" viewBox="0 0 35 19" fill="currentColor">
            <path fillRule="evenodd" clipRule="evenodd" d="M14 2H2v6h6v9h6V2Zm12 15h-7l6-15h7l-6 15Zm-7-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
          </svg>
        </a>
      </div>
    </div>
  )
}
