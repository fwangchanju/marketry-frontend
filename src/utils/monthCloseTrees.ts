import type { HeatmapItem, HeatmapGroupNode, MonthCloses, MonthCloseGroup } from '../types/api.ts'

// 한 달 자료에서 하루를 꺼내 ratesOnlyTree와 같은 모양으로 만든다. 그날 지도에 없던 종목은 빠진다.
function dayNode(group: MonthCloseGroup, day: number): HeatmapGroupNode {
  const children = group.children.map(child => dayNode(child, day))
  const items = group.stocks.flatMap(({ stockCode, stockName, currentPrices, changeRates, totalMarketValues }): HeatmapItem[] => {
    const currentPrice = currentPrices[day]
    const changeRate = changeRates[day]
    const totalMarketValue = totalMarketValues[day]
    return currentPrice === null || changeRate === null || totalMarketValue === null ? [] : [{ stockCode, stockName, currentPrice, changeRate, totalMarketValue } as HeatmapItem]
  })
  return {
    sectorId: group.sectorId,
    stableKey: group.stableKey,
    sectorName: group.sectorName,
    isExcluded: group.isExcluded,
    totalMarketValue: [...items, ...children].reduce((sum, { totalMarketValue }) => sum + totalMarketValue, 0),
    children,
    items,
  }
}

// 날짜별 종가 시각 → 그날의 그룹.
export function monthCloseTrees({ days, sectors: groups }: MonthCloses): Map<string, HeatmapGroupNode[]> {
  return new Map(days.map(({ snapshotTime }, day) => [snapshotTime, groups.map(group => dayNode(group, day))]))
}
