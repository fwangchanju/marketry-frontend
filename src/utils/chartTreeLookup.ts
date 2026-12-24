import type { HeatmapSectorNode } from '@/types/api'

// 차트로 열 종목. sectorPath는 종목이 속한 분류(대분류부터)로, 차트 위 경로 줄에 보인다.
export type ChartStock = { code: string; name: string; sectorPath: string[] }

// 분류 트리의 종목을 경로(대분류부터)와 함께 하나씩 돌려준다.
function eachStock(nodes: readonly HeatmapSectorNode[], visit: (item: HeatmapSectorNode['items'][number], path: string[]) => void, parents: string[] = []) {
  for (const node of nodes) {
    const path = [...parents, node.sectorName]
    for (const item of node.items) visit(item, path)
    eachStock(node.children, visit, path)
  }
}

// 시가총액이 가장 큰 종목 — CHART 배지 목록에서 나라를 고르면 이 종목으로 간다. 종목이 없으면 null.
export function findTopStock(nodes: readonly HeatmapSectorNode[]): ChartStock | null {
  let top: (ChartStock & { value: number }) | null = null
  eachStock(nodes, (item, path) => {
    if (!top || item.totalMarketValue > top.value) top = { code: item.stockCode, name: item.stockName, sectorPath: path, value: item.totalMarketValue }
  })
  if (!top) return null
  const { code, name, sectorPath } = top
  return { code, name, sectorPath }
}

// 종목 코드로 이름과 경로를 찾는다 — 주소로 바로 들어와(공유·직접 입력) 이름·경로를 모를 때 쓴다. 트리에 없으면 null.
export function findStockInTree(nodes: readonly HeatmapSectorNode[], code: string): ChartStock | null {
  let found: ChartStock | null = null
  eachStock(nodes, (item, path) => {
    if (!found && item.stockCode === code) found = { code, name: item.stockName, sectorPath: path }
  })
  return found
}
