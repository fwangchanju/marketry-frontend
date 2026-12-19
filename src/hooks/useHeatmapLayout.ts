import { useMemo } from 'react'
import { changeDirectionOf } from '@/utils/changeDirection'
import { hierarchy, treemap, treemapBinary, treemapSquarify, type HierarchyRectangularNode } from 'd3-hierarchy'
import type { HeatmapItem } from '@/types/api'
import { groupByTag } from '@/utils/sectorTags'
import { currentMarketValueOf } from '@/utils/sectorAverage'

export interface DisplayGroup {
  sectorId: number
  sectorName: string
  totalMarketValue: number
  weightedAvgChangeRate: number | null
  simpleAvgChangeRate: number | null
  items: HeatmapItem[]
  children: DisplayGroup[]
}

interface LaidOutStockBox {
  item: HeatmapItem
  x: number
  y: number
  width: number
  height: number
  // 이 박스 넓이가 전체 히트맵 컨테이너 넓이에서 차지하는 비중(%) — 섹터 뎁스와 무관하게 항상
  // 최상위 컨테이너 기준(d3 heatmap이 전체 트리를 한 좌표계에서 배치하므로, 어느 뎁스의 박스든
  // width*height를 컨테이너 전체 width*height로 나누면 바로 이 비중이 나온다).
  areaPercent: number
}

export interface LaidOutSector {
  sectorId: number
  sectorName: string
  totalMarketValue: number
  // 그룹 팝업·박스 안 숫자로 보여 주는 지금 시가총액 합(현재가 기준). 배치는 totalMarketValue(전일 종가 기준)로 한다.
  currentMarketValue: number
  weightedAvgChangeRate: number | null
  simpleAvgChangeRate: number | null
  advancerCount: number
  declinerCount: number
  unchangedCount: number
  isSelf: boolean
  x: number
  y: number
  width: number
  height: number
  boxes: LaidOutStockBox[]
  subSectors: LaidOutSector[]
}

interface HierarchyDatum {
  name: string
  sectorId?: number
  value?: number
  totalMarketValue?: number
  weightedAvgChangeRate?: number | null
  simpleAvgChangeRate?: number | null
  item?: HeatmapItem
  // 같은 태그의 대분류를 한자리에 모으려고 배치할 때만 끼우는 칸. 화면에는 그리지 않는다.
  isTagGroup?: boolean
  children?: HierarchyDatum[]
}

// 대분류/중분류/소분류 순서로 점점 작게 — 그 이하 뎁스는 소분류와 동일(마지막 값 반복).
const SECTOR_HEADER_FONT_SIZES = [15, 12, 10]
// depth는 화면에 보이는 최상위 섹터를 0으로 하는 렌더링 기준 depth.
export function sectorHeaderFontSize(depth: number): number {
  return SECTOR_HEADER_FONT_SIZES[Math.min(depth, SECTOR_HEADER_FONT_SIZES.length - 1)]
}

// 헤더 높이는 폰트 크기에 항상 비례한다 — 폰트 크기(SECTOR_HEADER_FONT_SIZES)가 얼마든 아래 비율만큼의 높이를 준다. 폰트
// 크기를 바꾸면 높이도 자동으로 같은 비율로 줄어들거나 커지는 구조. SectorBox의 실제
// 렌더링 높이도 이 함수를 그대로 써서 레이아웃 계산과 화면이 어긋나지 않게 한다.
const SECTOR_HEADER_HEIGHT_RATIO = 20 / 16
// 비율 계산 결과에서 모든 뎁스 공통으로 1px씩 뺀다 — 대분류/중분류/소분류 헤더를 전체적으로 살짝
// 더 얇게 보이게 하려는 조정.
const SECTOR_HEADER_HEIGHT_ADJUSTMENT = -1
export function sectorHeaderHeight(depth: number): number {
  return Math.round(sectorHeaderFontSize(depth) * SECTOR_HEADER_HEIGHT_RATIO) + SECTOR_HEADER_HEIGHT_ADJUSTMENT
}
// 분류 줄(헤더)과 그 아래 내용(하위 분류 줄·종목) 사이 틈 — 위아래 배지가 맞닿아 겹쳐 보이지 않게 1px 띄운다(2026-12-19 사용자 결정).
// 헤더 자체 높이(sectorHeaderHeight)는 그대로 두고, 레이아웃이 비워 두는 윗공간(paddingTop)에만 더한다.
export const SECTOR_HEADER_GAP = 1
// 형제 섹터끼리의 간격 — d3 heatmap의 paddingInner(섹터 자식을 둔 노드 기준).
export const SECTOR_SIBLING_GAP = 4
// 형제 종목끼리의 간격 — 자식이 전부 종목(하위 섹터가 하나도 없음)인 노드에서만 적용된다.
// 종목은 border-box라 테두리가 안쪽으로 그려지므로 간격을 테두리 두께만큼만 둬도 안 겹친다.
export const ITEM_SIBLING_GAP = 1
// 섹터 컴포넌트 내부 — 자기 테두리와 그 안의 자식(하위 섹터든 종목이든)들 사이의 여백 — d3
// heatmap의 paddingOuter. SectorBox도 이 값을 그대로 써서, 헤더 바를 자식들과
// 같은 폭만큼 안쪽으로 들여쓴다. 0이라 자식이 섹터면 그 테두리가 부모 테두리와 같은 자리에
// 겹치는데, 형제 간격(SECTOR_SIBLING_GAP)과 같은 이유로 문제없다(평소엔 같은 색이라 한 줄처럼
// 보이고, hover 중인 쪽은 z-index로 항상 위에 그려짐). 상단 헤더 공간은 paddingTop으로 별도 처리.
export const PADDING = 0

// 자식이 전부 종목(하위 섹터 없음)인 노드만 더 좁은 간격을 쓴다 — 섹터와 종목이 섞여 있으면 섹터 헤더 쪽 여유가 더 필요하니
// 섹터 기준 간격을 그대로 쓴다. d3의 paddingInner와 stretch 보정이 같은 값을 쓰도록 한 곳에 둔다.
function siblingGap(node: HierarchyRectangularNode<HierarchyDatum>): number {
  return (node.children ?? []).every(child => child.data.item) ? ITEM_SIBLING_GAP : SECTOR_SIBLING_GAP
}

// 시총 반영 비율을 0~100 지수로 변환한다. 0은 종목별 동일 크기, 100은 시가총액 비례,
// 중간은 거듭제곱으로 시총 격차를 압축한다(예: 50이면 제곱근 비율).
function boxValue(totalMarketValue: number, marketCapRatio: number): number {
  if (marketCapRatio <= 0) return 1
  return Math.pow(Math.max(totalMarketValue, 0), marketCapRatio / 100)
}

function toHierarchyDatum(group: DisplayGroup, marketCapRatio: number): HierarchyDatum {
  return {
    name: group.sectorName,
    sectorId: group.sectorId,
    totalMarketValue: group.totalMarketValue,
    weightedAvgChangeRate: group.weightedAvgChangeRate,
    simpleAvgChangeRate: group.simpleAvgChangeRate,
    children: [
      ...group.children.map(child => toHierarchyDatum(child, marketCapRatio)),
      ...group.items.map(item => ({
        name: item.stockName,
        value: boxValue(item.totalMarketValue, marketCapRatio),
        totalMarketValue: item.totalMarketValue,
        item,
      })),
    ],
  }
}

// 같은 태그의 대분류는 보이지 않는 칸 하나로 묶어, 배치가 그 칸 안에서만 나누게 한다.
function toTaggedData(groups: DisplayGroup[], marketCapRatio: number, tagById: ReadonlyMap<number, number> | undefined): HierarchyDatum[] {
  return groupByTag(groups, tagById).map(members => members.length === 1
    ? toHierarchyDatum(members[0], marketCapRatio)
    : {
        name: '',
        isTagGroup: true,
        totalMarketValue: members.reduce((sum, member) => sum + member.totalMarketValue, 0),
        children: members.map(member => toHierarchyDatum(member, marketCapRatio)),
      })
}

export function useHeatmapLayout(
  groups: DisplayGroup[],
  selfSectorName: string | null,
  width: number,
  height: number,
  marketCapRatio: number,
  // 폭을 1/stretch로 줄인 가상 영역에서 배치한 뒤 가로 좌표를 stretch배로 늘린다(1이면 그대로). 가상 영역이 세로로 길어지면 d3가
  // 박스를 나란히 놓는 가로 줄을 먼저 만들어 시가총액 2위가 1위 오른쪽에 놓이기 쉽고, 모든 박스가 가로로 길어져 한글 종목명이 들어갈
  // 폭이 늘어난다. 순서(큰 것이 좌상단)는 그대로고, 박스 사이 간격은 늘리지 않는다(아래 toRealRange).
  stretch = 1,
  // 박스를 놓는 방식 — squarify는 모양을 정사각형에 맞추고(기본), binary는 시가총액 순서를 지키며 반씩 나눈다(시험용, utils/mapStretch.ts).
  tile: 'squarify' | 'binary' = 'squarify',
  // 맨 위 업종의 태그(업종 번호 → 태그 번호). 들어간 화면에서는 넘기지 않는다.
  tagById?: ReadonlyMap<number, number>,
): LaidOutSector[] {
  return useMemo(() => {
    if (width <= 0 || height <= 0 || groups.length === 0) return []

    const data: HierarchyDatum = {
      name: 'root',
      children: toTaggedData(groups, marketCapRatio, tagById),
    }

    const hierarchyRoot = hierarchy(data)
      .sum(d => d.value ?? 0)
      .sort((a, b) => (b.data.totalMarketValue ?? 0) - (a.data.totalMarketValue ?? 0))

    const layout = treemap<HierarchyDatum>()
      .size([width / stretch, height])
      .tile(tile === 'binary' ? treemapBinary : treemapSquarify)
      .paddingOuter(PADDING)
      .paddingInner(siblingGap)
      // d3 계층에서 node.depth===0은 화면에 안 보이는 합성 root라, 화면 기준 depth로 맞추려면 -1.
      // selfSectorName(드릴다운으로 들어온 자기 자신)은 헤더를 안 그리므로(SectorBox
      // 참고 — breadcrumb과 중복이라 뺐다) 그 몫의 공간도 안 비워두고, 그 아래 자손들은 전부 한 뎁스씩
      // 앞당겨서(자기 자신이 아예 없는 것처럼) 헤더 높이를 매긴다 — selfSectorName이 있으면 항상
      // 이 트리 전체가 그 자기 자신 하나 밑에 있으므로(드릴다운 중엔 groups가 항상 원소 1개) 전역적으로
      // 한 번만 보정하면 된다.
      .paddingTop(node => {
        if (node.depth === 0 || node.data.item || node.data.isTagGroup) return 0
        if (node.data.name === selfSectorName) return 0
        // 태그 칸은 단계로 세지 않는다.
        const tagDepth = node.ancestors().some(ancestor => ancestor.data.isTagGroup) ? 1 : 0
        const renderDepth = node.depth - 1 - (selfSectorName !== null ? 1 : 0) - tagDepth
        return sectorHeaderHeight(renderDepth) + SECTOR_HEADER_GAP
      })
      .round(true)

    const layoutRoot = () => layout(hierarchyRoot)

    // 가상 영역에서 배치한 x 좌표를 실제 화면 폭으로 되돌린다. 보정 면적 계산과 최종 렌더에서
    // 같은 변환을 쓰도록 둔다.
    const toRealRange = (
      node: HierarchyRectangularNode<HierarchyDatum>,
      parent: HierarchyRectangularNode<HierarchyDatum>,
      parentReal: { x0: number; x1: number },
    ) => {
      const gap = siblingGap(parent)
      const virtualLeft = (parent.x0 ?? 0) - gap / 2
      const virtualWidth = (parent.x1 ?? 0) - (parent.x0 ?? 0) + gap
      const scale = virtualWidth > 0 ? (parentReal.x1 - parentReal.x0 + gap) / virtualWidth : 1
      const toReal = (virtualX: number) => parentReal.x0 - gap / 2 + (virtualX - virtualLeft) * scale
      const x0 = toReal((node.x0 ?? 0) - gap / 2) + gap / 2
      const x1 = toReal((node.x1 ?? 0) + gap / 2) - gap / 2
      return { x0, x1: Math.max(x0, x1) }
    }

    const rootReal = { x0: 0, x1: width }
    const collectStockAreas = (
      node: HierarchyRectangularNode<HierarchyDatum>,
      parent: HierarchyRectangularNode<HierarchyDatum>,
      parentReal: { x0: number; x1: number },
    ): Array<{ node: HierarchyRectangularNode<HierarchyDatum>; area: number }> => {
      const nodeReal = toRealRange(node, parent, parentReal)
      if (node.data.item) {
        const nodeHeight = (node.y1 ?? 0) - (node.y0 ?? 0)
        return [{ node, area: Math.max(0, (nodeReal.x1 - nodeReal.x0) * nodeHeight) }]
      }
      return (node.children ?? []).flatMap(child => collectStockAreas(child, node, nodeReal))
    }

    // 동일 크기에서는 업종 헤더·간격을 제외하고 실제 종목에 배정된 면적이 같아지도록 보정한다.
    // 실제 화면 폭으로 변환한 종목 면적을 기준으로 반복 보정한다. 다른 시총 비율은 그대로 둔다.
    if (marketCapRatio <= 0) {
      for (let iteration = 0; iteration < 8; iteration += 1) {
        const laidOutRoot = layoutRoot()
        const stockAreas = (laidOutRoot.children ?? []).flatMap(node => collectStockAreas(node, laidOutRoot, rootReal))
        if (stockAreas.length === 0) break
        const areas = stockAreas.map(stock => stock.area)
        const totalArea = areas.reduce((sum, area) => sum + area, 0)
        if (totalArea <= 0) break
        const targetArea = totalArea / stockAreas.length

        stockAreas.forEach(({ node }, index) => {
          const area = areas[index]
          // 면적 오차를 한 번에 전부 반영하면 깊은 업종 트리에서 보정이 튀므로 절반만 반영한다.
          if (area > 0 && node.data.value !== undefined) node.data.value *= Math.sqrt(targetArea / area)
        })
        hierarchyRoot.sum(d => d.value ?? 0)
      }
    }

    const root = layoutRoot()
    if ((root.value ?? 0) <= 0) return []

    // 가상 영역(폭 1/stretch)에서 d3가 배치한 가로 좌표를 실제 폭으로 되돌린다. 박스와 박스 사이 간격은 늘리지 않고 박스 폭만 늘린다:
    // d3는 각 노드를 "자리(tile)"에서 간격의 절반씩 안쪽으로 줄여 그리므로, 자리를 부모 안쪽 구간에 비례해 늘린 뒤 다시 같은 간격만큼 줄인다.
    // stretch가 1이면 d3 결과와 같다. 부모의 실제 가로 범위(parentReal)가 이미 정해져 있어야 해서 위에서 아래로 차례로 계산한다.
    const toLaidOutSector = (
      node: HierarchyRectangularNode<HierarchyDatum>,
      parent: HierarchyRectangularNode<HierarchyDatum>,
      parentReal: { x0: number; x1: number },
      originX: number,
      originY: number,
    ): LaidOutSector => {
      const nodeReal = toRealRange(node, parent, parentReal)
      const ny0 = node.y0 ?? 0
      const boxes: LaidOutStockBox[] = []
      const subSectors: LaidOutSector[] = []
      let advancerCount = 0
      let declinerCount = 0
      let unchangedCount = 0
      let currentMarketValue = 0

      for (const child of node.children ?? []) {
        if (child.data.item) {
          const childReal = toRealRange(child, node, nodeReal)
          const boxWidth = childReal.x1 - childReal.x0
          const boxHeight = (child.y1 ?? 0) - (child.y0 ?? 0)
          boxes.push({
            item: child.data.item,
            x: childReal.x0 - nodeReal.x0,
            y: (child.y0 ?? 0) - ny0,
            width: boxWidth,
            height: boxHeight,
            areaPercent: ((boxWidth * boxHeight) / (width * height)) * 100,
          })
          currentMarketValue += currentMarketValueOf(child.data.item)
          const direction = changeDirectionOf(child.data.item.changeRate)
          if (direction === 'up') advancerCount += 1
          else if (direction === 'down') declinerCount += 1
          else unchangedCount += 1
        } else {
          const subSector = toLaidOutSector(child, node, nodeReal, nodeReal.x0, ny0)
          subSectors.push(subSector)
          advancerCount += subSector.advancerCount
          declinerCount += subSector.declinerCount
          unchangedCount += subSector.unchangedCount
          currentMarketValue += subSector.currentMarketValue
        }
      }

      return {
        sectorId: node.data.sectorId ?? -1,
        sectorName: node.data.name,
        totalMarketValue: node.data.totalMarketValue ?? 0,
        currentMarketValue,
        weightedAvgChangeRate: node.data.weightedAvgChangeRate ?? null,
        simpleAvgChangeRate: node.data.simpleAvgChangeRate ?? null,
        advancerCount,
        declinerCount,
        unchangedCount,
        isSelf: node.data.name === selfSectorName,
        x: nodeReal.x0 - originX,
        y: ny0 - originY,
        width: nodeReal.x1 - nodeReal.x0,
        height: (node.y1 ?? 0) - ny0,
        boxes,
        subSectors,
      }
    }

    return (root.children ?? []).flatMap(node => {
      if (!node.data.isTagGroup) return [toLaidOutSector(node, root, rootReal, 0, 0)]
      const groupReal = toRealRange(node, root, rootReal)
      return (node.children ?? []).map(sectorNode => toLaidOutSector(sectorNode, node, groupReal, 0, 0))
    })
  }, [groups, selfSectorName, width, height, marketCapRatio, stretch, tile, tagById])
}
