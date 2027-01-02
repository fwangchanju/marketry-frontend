import type { HeatmapGroupNode, MarketValueTierItem } from '@/types/api'

// 일본·대만·미국의 종목 범위는 금액이 아니라 시가총액이 큰 순서의 종목 수로 나눈다(2026-12-25 사용자 결정).
// 돈 단위가 달라도 "상위 200개"는 어느 나라에서나 같은 뜻이고, 주가가 올라도 칸을 다시 맞추지 않아도 된다. 한국은 전 종목이라 금액 그대로다.
// 작은 종목까지 넣는 칸부터 적는다(시가총액 눈금이 오름차순인 것과 같은 순서). 첫 칸은 화면에 넣는 종목 전체다. 일본·대만은 상위 500개이고, 미국은 500개보다 많아 '전체'로 적는다.
export const SNAPSHOT_STOCK_COUNTS = [500, 300, 200, 100, 50] as const
export const SNAPSHOT_STOCK_COUNT_ALL = SNAPSHOT_STOCK_COUNTS[0]
export const SNAPSHOT_STOCK_COUNT_DEFAULT = 200

const COUNT_STEPS: readonly unknown[] = SNAPSHOT_STOCK_COUNTS

// 저장 이름은 금액일 때의 tierRangeMinValue(몇 위까지)·tierRangeMaxValue(위에서 몇 개를 뺄지, 없으면 null)를 그대로 쓴다.
// 금액으로 저장한 옛 값(0, 500억 등)은 종목 수 칸에 없으므로 처음 값으로 본다.
export function snapshotCountRange(storedMin: unknown, storedMax: unknown): { count: number; skip: number | null } {
  const count = COUNT_STEPS.includes(storedMin) ? storedMin as number : SNAPSHOT_STOCK_COUNT_DEFAULT
  const skip = COUNT_STEPS.includes(storedMax) && (storedMax as number) < count ? storedMax as number : null
  return { count, skip }
}

// 미국은 S&P 500과 거래대금 200위 안의 종목이라 500개가 넘는다(2027-01-01 사용자 결정). 첫 칸을 종목 수로 적으면 실제와 다르다.
const WHOLE_LABEL_PREFIX = 'usa.'

export function snapshotCountRangeLabel(settingPrefix: string, count: number, skip: number | null): string {
  if (count === SNAPSHOT_STOCK_COUNT_ALL && settingPrefix.startsWith(WHOLE_LABEL_PREFIX)) return skip === null ? '전체' : `${skip + 1}위부터 전체`
  if (skip !== null) return `${skip + 1}위 ~ ${count}위`
  return `상위 ${count}개`
}

// 저장값이 가리키는 막대의 칸과 이름.
export function snapshotCountSelection(settingPrefix: string, storedMin: unknown, storedMax: unknown): { minIndex: number; maxIndex: number; label: string } {
  const { count, skip } = snapshotCountRange(storedMin, storedMax)
  return {
    minIndex: COUNT_STEPS.indexOf(count),
    maxIndex: skip === null ? COUNT_STEPS.length - 1 : COUNT_STEPS.indexOf(skip) - 1,
    label: snapshotCountRangeLabel(settingPrefix, count, skip),
  }
}

function collectMarketValues(nodes: readonly HeatmapGroupNode[], values: number[]) {
  for (const node of nodes) {
    for (const item of node.items) values.push(item.totalMarketValue)
    collectMarketValues(node.children, values)
  }
}

// 칸마다의 하한 금액(전일 종가 시가총액). N위까지 넣는 칸은 N위 종목의 시가총액이고, 종목이 그보다 적으면 0(전체)이다.
export function snapshotMarketValueSteps(tree: readonly HeatmapGroupNode[]): MarketValueTierItem[] {
  const values: number[] = []
  collectMarketValues(tree, values)
  values.sort((a, b) => b - a)
  return SNAPSHOT_STOCK_COUNTS.map((count, index) => ({
    id: -index - 1,
    label: '',
    thresholdValue: count === SNAPSHOT_STOCK_COUNT_ALL || values.length <= count ? 0 : values[count - 1],
    isExcludedByDefault: false,
  }))
}
