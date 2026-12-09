import { useEffect, useRef, useState, type ReactNode } from 'react'
import PathBar, { type PathCrumb } from '@/components/PathBar'
import { ChartFullscreenContext } from '@/components/chartFullscreenContext'

interface Props {
  // 지도 경로 줄 맨 앞과 같은 시장 이름(K-STOCK·S&P 500 등).
  marketLabel: string
  // 종목이 속한 분류(대분류부터) — 지도에서 어느 단계에 있든 전부 보여 준다. 비어 있으면 분류를 못 찾은 것이다.
  sectors: string[]
  // 분류 이름의 단계 이름(대분류·중분류 …) — 돌아가기 안내에 쓴다.
  levelLabels: readonly string[]
  // 차트 본체(우리 일봉 차트).
  children: ReactNode
  // 차트를 닫고 지도로 돌아간다.
  onClose: () => void
  // 차트를 닫고 그 분류(null = 전체)의 지도로 이동한다.
  onGoToSector: (sectorName: string | null) => void
  // 경로 줄을 감쌀 틀 — MOBILE은 MAP 종목 지도와 같은 자리·크기로 맞추려고 판 배율 틀로 감싼다. 없으면 그대로 그린다.
  wrapPath?: (pathBar: ReactNode) => ReactNode
}

// 지도를 그리는 영역 자리에 띄우는 종목 차트 — 위쪽 경로 줄(시장 › 대분류 › 중분류 … 를 지도 경로 줄 모양 그대로 ; 종목명은 아래 차트 첫 줄에 있어 경로 줄에는 쓰지 않는다)과 종목 일봉 차트.
// 이름을 누르면 차트를 닫고 그 분류의 지도로 이동하고, Esc나 뒤로가기는 지금 보던 지도로 돌아간다.
export default function StockChartView({ marketLabel, sectors, levelLabels, children, onClose, onGoToSector, wrapPath }: Props) {
  // 차트만 전체화면으로 본다(경로 줄·툴바 없이). 화면 전체 전체화면(오른쪽 위 아이콘)과는 별개다.
  const chartRef = useRef<HTMLDivElement>(null)
  const [isChartFullscreen, setIsChartFullscreen] = useState(false)
  useEffect(() => {
    const syncFullscreen = () => setIsChartFullscreen(document.fullscreenElement === chartRef.current)
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [])
  const toggleChartFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void chartRef.current?.requestFullscreen()
  }
  useEffect(() => {
    // 전체화면 중에는 Esc가 전체화면부터 끝내야 하므로 차트를 닫지 않는다.
    const closeOnEscape = (e: KeyboardEvent) => { if (e.key === 'Escape' && document.fullscreenElement === null) onClose() }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [onClose])
  const crumbs: PathCrumb[] = [
    { key: 'market', label: marketLabel, onClick: () => onGoToSector(null), hint: '전체로 돌아가기' },
    ...sectors.map((name, index) => ({ key: `${name}-${index}`, label: name, onClick: () => onGoToSector(name), hint: `${levelLabels[index]}로 돌아가기` })),
  ]
  return (
    <>
      {wrapPath ? wrapPath(<PathBar crumbs={crumbs} ariaLabel="종목 차트 경로" />) : <PathBar crumbs={crumbs} ariaLabel="종목 차트 경로" />}
      <div ref={chartRef} className="relative flex min-h-0 flex-1 flex-col bg-ui-background">
        <ChartFullscreenContext.Provider value={{ isFullscreen: isChartFullscreen, toggle: toggleChartFullscreen }}>{children}</ChartFullscreenContext.Provider>
      </div>
    </>
  )
}
