import type { ComponentProps, ReactNode } from 'react'
import type Heatmap from '@/components/Heatmap'
import { LoadErrorLogo } from '@/components/LoadState'
import MobileGraphBars, { type MobileGraphItem } from '@/components/MobileGraphBars'
import MobileMapHeatmapFrame from '@/components/MobileMapHeatmapFrame'
import PathBar from '@/components/PathBar'
import Spinner from '@/components/Spinner'
import type { FilteredHeatmapGroupNode } from '@/hooks/useFilteredHeatmap'
import { useMobileGroupView } from '@/hooks/useMobileGroupView'
import type { MarketColors, MarketScreenData } from '@/markets/marketContract'
import { toGroupViewGroups } from '@/utils/mapGroupView'
import { mobileFrameTop } from '@/utils/mobileFrameLayout'
import { MOBILE_PATH_CANVAS_ZOOM, mobilePathBarLeftShift } from '@/utils/mobilePathBar'
import { MAP_MOBILE_CAPTURE_FRAME_HEIGHT, SUMMARY_CAPTURE_FRAME_WIDTH } from '@/utils/screenshotToPreview'

// 좌우로 밀 때 따라오는 MAP·GRAPH 미리보기. MAP·GRAPH·CALENDAR가 같이 쓴다.
const frameStyle = (padding: number) => ({ width: `${SUMMARY_CAPTURE_FRAME_WIDTH}px`, height: `${MAP_MOBILE_CAPTURE_FRAME_HEIGHT}px`, padding: `${padding}px`, boxSizing: 'border-box', transform: `scale(${window.innerWidth / SUMMARY_CAPTURE_FRAME_WIDTH})`, transformOrigin: 'top left' }) as const

// 미리보기 판. 도착할 화면과 같은 자리에 둔다(MobileMapShell의 판 위쪽 여백).
function PreviewPane({ page, state, children }: { page: 'MAP' | 'GRAPH'; state: MarketScreenData['state']; children: ReactNode }) {
  return (
    <div data-page-preview={page} className="absolute inset-0 overflow-hidden bg-ui-background">
      <div style={{ marginTop: `${mobileFrameTop()}px`, height: `${MAP_MOBILE_CAPTURE_FRAME_HEIGHT * window.innerWidth / SUMMARY_CAPTURE_FRAME_WIDTH}px` }}>
        {state.status === 'error' ? <div className="flex h-full items-center justify-center"><LoadErrorLogo onRetry={state.retry} /></div> : children}
      </div>
    </div>
  )
}

// 박스 크기와 보기 상태는 미리보기가 넣는다.
export type MobileMapPreviewProps = Omit<ComponentProps<typeof Heatmap>, 'boxSizeMarketCapRatio' | 'heightClassName' | 'onSelectGroup' | 'selfGroupName' | 'depth' | 'zoomOutRequestDepth' | 'onZoomOutComplete' | 'canExclude' | 'stockPopupOnHover'>

// 도착할 MAP이 그룹 보기면 미리보기도 그룹 보기로 그린다.
// MAP은 MapScreen의 8px MOBILE 판이다. 4px 판으로 그리면 전환이 끝날 때 지도가 한 번 커져 보인다.
export function MobileMapPreview({ label, state, isLoading, mapPreview, boxSizeRatio }: { label: string; state: MarketScreenData['state']; isLoading: boolean; mapPreview: MobileMapPreviewProps; boxSizeRatio: number }) {
  const [isGroupView] = useMobileGroupView()
  return (
    <PreviewPane page="MAP" state={state}>
      {isLoading ? <div className="flex h-full items-center justify-center"><Spinner /></div>
        : mapPreview.groups.length === 0 ? <p className="flex h-full items-center justify-center text-sm text-ui-muted">표시할 종목이 없습니다.</p>
          : (
            <div style={frameStyle(8)} className="relative bg-ui-background">
              <div className="flex h-full min-h-0 flex-col bg-ui-background">
                <MobileMapHeatmapFrame
                  path={[]}
                  marketLabel={label}
                  heatmapProps={{ ...mapPreview, groups: isGroupView ? toGroupViewGroups(mapPreview.groups) : mapPreview.groups, groupView: isGroupView, selfGroupName: null, depth: 0, onSelectGroup: () => {}, heightClassName: 'min-h-0 flex-1', boxSizeMarketCapRatio: boxSizeRatio, zoomOutRequestDepth: null, onZoomOutComplete: () => {} }}
                />
              </div>
            </div>
          )}
    </PreviewPane>
  )
}

// 도착 화면과 같은 막대·경로 줄·지수를 그린다. GRAPH는 늘 전체 그룹에서 시작한다.
export function MobileGraphPreview({ label, state, nodes, indexBars, isLoading, colors }: {
  label: string
  state: MarketScreenData['state']
  nodes: FilteredHeatmapGroupNode[]
  indexBars: MarketScreenData['indexBars']
  // 지수는 히트맵과 다른 조회에서 오므로, 지수까지 준비된 뒤 막대와 함께 그린다.
  isLoading: boolean
  colors: Pick<MarketColors, 'colorScale' | 'strongIndustryColor'>
}) {
  const items: MobileGraphItem[] = nodes.map(group => ({ key: String(group.groupId), name: group.groupName, value: group.weightedAvgChangeRate ?? group.simpleAvgChangeRate ?? 0 }))
  for (const bar of indexBars) if (bar.value !== null) items.push({ key: bar.key, name: bar.name, value: bar.value, reference: true })
  return (
    <PreviewPane page="GRAPH" state={state}>
      <div style={frameStyle(4)} className="relative bg-ui-background">
        <section aria-label="그룹 등락률 그래프" className="flex h-full flex-col bg-ui-background p-1">
          <div style={{ zoom: MOBILE_PATH_CANVAS_ZOOM }}>
            <header className="shrink-0 bg-ui-background px-3 py-0" style={{ transform: `translateX(-${mobilePathBarLeftShift(4)}px)` }}>
              <PathBar variant="mobile" currentAria="location" crumbs={[{ key: 'market', label, current: true }]} />
            </header>
          </div>
          {isLoading
            ? <div className="flex min-h-0 flex-1 items-center justify-center"><Spinner /></div>
            : <MobileGraphBars items={items} colorScale={colors.colorScale} highlightColor={colors.strongIndustryColor} />}
        </section>
      </div>
    </PreviewPane>
  )
}
