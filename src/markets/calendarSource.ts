import type { CurrencyUnit } from '@/utils/currencyUnit'
import type { MarketDataState, MarketColors, MarketFilters } from '@/markets/marketContract'
import type { GroupRate } from '@/utils/leadingGroups'

export interface CalendarDay {
  // 대·중·소분류 차례이고, 저마다 등락률이 높은 순서다. null이면 아직 받는 중이다.
  groups: GroupRate[][] | null
  indexes: { name: string; value: number | null }[]
}

export interface CalendarSource {
  // 시세가 있는 날만 들어 있다.
  days: ReadonlyMap<string, CalendarDay>
  // 가장 최근 시세의 날짜. 이 앞의 평일에 시세가 없으면 휴장이고, 뒤의 휴장일은 marketHolidays가 안다.
  liveDate: string | null
  // liveDate를 종가 대신 지금 시세로 채웠으면 그 시각이고, 종가면 null이다.
  liveTime: string | null
  state: MarketDataState
  colors: MarketColors
  // GRAPH와 같은 값을 쓰는 시가총액 범위. 여기서 바꾸면 MAP·GRAPH도 바뀐다.
  filters: MarketFilters
  currencyUnit: CurrencyUnit
  // 그룹 평균 방식(그 국가 GRAPH의 MARKETRY 분류와 같은 값). 여기서 바꾸면 GRAPH도 바뀐다.
  useSimpleAverage: boolean
  setUseSimpleAverage: (useSimple: boolean) => void
  // 가장 최근 시세 기준의 `n/m종목`.
  stockCountLabel: string
  isComplete: boolean
}

// 달력이 시작하는 달. 저장된 시세는 2019년 마지막 거래일부터다.
export const CALENDAR_FIRST_MONTH = '2020-01'
