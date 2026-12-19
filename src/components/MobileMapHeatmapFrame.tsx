import type { ComponentProps } from 'react'
import Heatmap from '@/components/Heatmap'
import MobileFramePathBar from '@/components/MobileFramePathBar'
import PathBar, { type PathCrumb } from '@/components/PathBar'

// 모바일 지도 캡처 프레임의 히트맵 영역. 실제 지도 화면과 스와이프 미리보기가 같은 렌더을 공유한다.
// 판 바깥 여백(MapScreen MOBILE 판의 padding과 같은 값).
const MAP_FRAME_PADDING = 8

export default function MobileMapHeatmapFrame({ path, marketLabel, strongIndustryColor, heatmapProps, mobilePath = false, onGoToDepth, captureGap = false }: {
  path: string[]
  marketLabel: string
  strongIndustryColor: string
  heatmapProps: ComponentProps<typeof Heatmap>
  // 실제 MOBILE 화면이면 업종 지도·그래프와 같은 MOBILE 경로 줄(390px에서 16px)을 쓴다. 캡처(텔레그램 이미지)는 PC 경로 줄 그대로다(2026-12-09 사용자 결정).
  mobilePath?: boolean
  // 경로 줄 이름을 누르면 그 단계로 올라간다(실제 MOBILE 화면만). 없으면 이름은 누를 수 없다(캡처).
  onGoToDepth?: (depth: number) => void
  // 캡처 판이면 툴바 아래 빈 줄을 구분선 굵기로 줄인다. 실제 MOBILE 화면·스와이프 미리보기는 8px 그대로.
  captureGap?: boolean
}) {
  const crumbs: PathCrumb[] = [
    { key: 'market', label: marketLabel, onClick: onGoToDepth ? () => onGoToDepth(0) : undefined },
    ...path.map((name, index) => ({ key: `${name}-${index}`, label: name, current: index === path.length - 1, onClick: onGoToDepth && index < path.length - 1 ? () => onGoToDepth(index + 1) : undefined })),
  ]
  return (
    <>
      {mobilePath && path.length > 0
        // 업종 지도 판의 안쪽 p-1 자리를 px-1로 채워 맨 앞 막대가 툴바 첫 배지 왼쪽에 맞게 한다. 위 빈 줄(h-2)은 경로 줄 위 여백을 다른 화면과 같게 하려고 뺀다.
        ? <div className="px-1"><MobileFramePathBar crumbs={crumbs} framePadding={MAP_FRAME_PADDING} accentColor={strongIndustryColor} /></div>
        : (
          <>
            {/* 캡처(텔레그램·캡처 창 MOBILE)는 툴바와 지도 사이를 PC 캡처처럼 구분선 굵기(4px)로 둔다(2026-12-19 사용자 결정). */}
            <div aria-hidden="true" className={captureGap ? 'h-(--divider) shrink-0' : 'h-2 shrink-0'} />
            {path.length > 0 && <PathBar crumbs={crumbs} accentColor={strongIndustryColor} />}
          </>
        )}
      {/* 미리보기 레이어는 block이라 flex-1만으로 높이가 0이 된다. 실제 지도 프레임(flex 부모)에서는 flex-basis가 우선해 h-full이 레이아웃을 밀지 않는다. */}
      <div className="flex h-full min-h-0 flex-1 flex-col">
        <Heatmap {...heatmapProps} />
      </div>
    </>
  )
}
