import { NEW_LISTING_SECTOR_NAME } from './protectedSector.ts'

// 신규 상장 이외 항목의 최대 등락폭(상승·하락 모두)의 1.5배까지는 그대로 두고, 그 너머의 길이만 30% 비율로 압축한다.
// 큰 값은 해당 상승률 지점에서 간격을 두고 압축 구간(꼬리)을 이어 그린다. 사선은 쓰지 않는다.
// 숫자 라벨과 순위는 원래 등락률을 사용한다.
const EXTREME_RATE_COMPRESSION = 0.3
// 꼬리는 자르는 지점의 절반을 넘지 않는다. 상장 당일 +300%처럼 큰 값이 나와도 나머지 막대가 눌리지 않게 하며
// (이때 나머지 최대 막대는 축의 약 44%), 크기는 끊김 표시와 숫자 라벨로 전한다.
const MAX_TAIL_RATIO = 0.5
// 다른 항목 최대치(또는 아래 하한)의 이 배수를 넘어야 자르기 시작한다. 2등보다 조금 큰 값에 끊김 표시가 붙으면
// "튀는 값"처럼 보이므로, 눈에 띄게 큰 값에만 붙인다.
const RANK_AXIS_BREAK_START_RATIO = 1.5

export const RANK_AXIS_BREAK_CUT_PX = 6
export const RANK_AXIS_BREAK_BRIDGE_PX = 8
// 가운데 막대는 양쪽 테두리 1px씩을 포함해 8px로 그려 내부 색상이 6px 남아, 눈에 보이는 폭이 빈틈 6px과 같다.
// 빈틈 6px + 막대 8px + 빈틈 6px.
export const RANK_AXIS_BREAK_GAP_PX = RANK_AXIS_BREAK_CUT_PX * 2 + RANK_AXIS_BREAK_BRIDGE_PX

// 다른 항목 최대치가 이보다 작아도 이 값(%·%p)을 기준으로 삼는다.
// N분 전 대비처럼 값이 작은 그래프에서 신규 상장이 조금만 커도 끊김 표시가 붙는 것을 막는다.
const RANK_AXIS_BREAK_MIN = 2

interface RankAxisItem {
  sectorName: string
  value: number
  // 추려서 보여줄 때 들어가는 "외 N개" 칸 — 막대가 없어 축 계산에서 뺀다.
  hiddenCount?: number
}

function rankAxisBreakAt(items: readonly RankAxisItem[]): number {
  const othersMax = Math.max(0, ...items.filter(item => item.hiddenCount === undefined && item.sectorName !== NEW_LISTING_SECTOR_NAME).map(item => Math.abs(item.value)))
  return othersMax > 0 ? Math.max(othersMax, RANK_AXIS_BREAK_MIN) * RANK_AXIS_BREAK_START_RATIO : 0
}

function compressTail(magnitude: number, breakAt: number): number {
  return Math.min((magnitude - breakAt) * EXTREME_RATE_COMPRESSION, breakAt * MAX_TAIL_RATIO)
}

// 세로 막대(RankColumns)와 가로 막대(RankBars)가 함께 쓰는 축. 막대 길이는 축 전체에 대한 비율(0~1)로 준다.
export function buildRankAxis(items: readonly RankAxisItem[], applyBreak: boolean) {
  const breakAt = applyBreak ? rankAxisBreakAt(items) : 0
  const measure = (item: RankAxisItem) => {
    const magnitude = Math.abs(item.value)
    const hasBreak = breakAt > 0 && item.sectorName === NEW_LISTING_SECTOR_NAME && magnitude > breakAt
    return { hasBreak, primary: hasBreak ? breakAt : magnitude, total: hasBreak ? breakAt + compressTail(magnitude, breakAt) : magnitude }
  }
  const bars = items.filter(item => item.hiddenCount === undefined).map(measure)
  // 축 끝은 0.5 단위로 올림하고 1보다 작아지지 않는다.
  const max = Math.ceil(Math.max(1, ...bars.map(bar => bar.total)) * 2) / 2
  return {
    hasBreak: bars.some(bar => bar.hasBreak),
    barOf: (item: RankAxisItem) => {
      const { hasBreak, primary, total } = measure(item)
      // primary: 끊긴 곳까지(끊김이 없으면 전체), tail: 끊긴 뒤 압축해 이어 그리는 길이.
      return { hasBreak, primaryRatio: primary / max, totalRatio: total / max, tailRatio: (total - primary) / max }
    },
  }
}
