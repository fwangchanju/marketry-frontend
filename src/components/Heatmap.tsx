import type { StockChartTrigger } from '@/hooks/useStockChart'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { useDismissMapPopup } from '@/hooks/useDismissMapPopup'
import { useHeatmapLayout, type DisplayGroup, type LaidOutSector } from '@/hooks/useHeatmapLayout'
import SectorBox from './SectorBox'
import HeatmapZoom from './HeatmapZoom'
import type { HeatmapFocus } from '@/utils/heatmapFocus'
import Popup, { type PopupContent, type PopupState, type PopupTitleRate } from './Popup'
import type { ColorScaleConfig } from '@/utils/heatmapColorScale'
import { SECTOR_TAG_COLORS, changedSectorTag, sectorLinkColor } from '@/utils/sectorTags'
import type { StockLabelMode } from '@/utils/heatmapTypes'
import { useStockDrag, type StockDrop } from '@/hooks/useStockDrag'
import type { CurrencyUnit } from '@/utils/currencyUnit'

interface Props {
  groups: DisplayGroup[]
  selfSectorName: string | null
  // depth는 지금 드릴다운 깊이(path.length) — 줌 방향(들어가는지/나가는지) 판단과, 뎁스별 진입 지점을
  // 기억해뒀다가 나갈 때 그대로 되감기 위한 키로 쓴다.
  depth: number
  onSelectSector: (sectorName: string) => void
  onExcludeSector: (sectorId: number, sectorName: string) => void
  // 있으면 종목 우클릭 팝업에 차트 아이콘이 나온다. 넘기지 않으면(캡처·밀기 미리보기) 아이콘이 없다.
  onOpenStockChart?: (stock: { code: string; name: string }) => void
  // 차트를 여는 방식(설정창 공통 설정 탭의 "종목 차트"). 우클릭은 팝업의 아이콘으로, 클릭·더블 클릭은 종목 박스에서 바로 연다. 종목 이동이 켜져 있으면 끌어 놓기와 겹쳐서 클릭·더블 클릭으로는 열지 않는다.
  stockChartTrigger?: StockChartTrigger
  heightClassName?: string
  // 셋 다 null = 전부 꺼짐. [min, max]면 그 뎁스 범위(현재 화면 기준 상대 뎁스)에서만 표시.
  marketValueDepthRange: [number, number] | null
  weightedAvgDepthRange: [number, number] | null
  simpleAvgDepthRange: [number, number] | null
  upDownCountDepthRange: [number, number] | null
  // 0이면 종목별 동일 크기, 100이면 시가총액 비례로 박스 크기를 계산한다.
  boxSizeMarketCapRatio: number
  // 가로 늘리기 배율(1이면 그대로) — 분류마다 다르게 정한다(utils/mapStretch.ts).
  stretch?: number
  // 박스를 놓는 방식(시험용) — utils/mapStretch.ts.
  tile?: 'squarify' | 'binary'
  // 내 기준 모드가 아닐 때는 섹터 제외 액션 자체를 제공하지 않는다.
  canExclude: boolean
  // 하위 StockBox까지 그대로 관통해서 전달 — 박스 색칠 설정의 단일 출처(어드민 라이브 프리뷰에서는
  // 저장 전 draft config가 그대로 여기 들어와서 드래그 중에도 실시간으로 반영된다).
  colorScale: ColorScaleConfig
  // 하위 StockBox까지 그대로 관통해서 전달 — 종목명/등락률 표시 여부를 가르는 넓이 비중(%) 기준.
  labelMinAreaPercent: number
  // 하위 StockBox까지 그대로 관통해서 전달 — 종목명만/등락률만/둘 다 보여줄지.
  stockLabelMode: StockLabelMode
  // 종목 정보 팝업을 우클릭(false)/마우스 올리기(true) 중 뭘로 띄울지 — 업종 팝업은 항상 우클릭.
  stockPopupOnHover: boolean
  // 하위 SectorBox/StockBox까지 그대로 관통해서 전달 — 등락률(%) 표시 소수점 자릿수.
  decimalPlaces: number
  topPickSectorKeys: Set<string>
  strongIndustryColor: string
  // 0이 아닌 뎁스가 오면 그 뎁스로 진입할 때 썼던 위치로 줄어드는 애니메이션을 재생한다.
  zoomOutRequestDepth: number | null
  onZoomOutComplete: (depth: number) => void
  // 공통 설정 탭의 종목 이동 — 켜져 있으면 종목 박스를 끌어 다른 업종에 놓을 수 있고, 놓으면 onMoveStock을 부른다(저장은 부르는 쪽 몫이다).
  stockMoveEnabled?: boolean
  onMoveStock?: (drop: StockDrop) => void
  // 금액 단위 — 일본 지도는 엔으로 표시한다.
  currencyUnit?: CurrencyUnit
  captureRowMetric?: 'weightedAvgChangeRate' | 'simpleAvgChangeRate'
  // 실제 MOBILE 화면에서만 종목 팝업을 툴바 줄 팝업과 같은 배율로 키운다. PC·캡처·스와이프 미리보기는 기본값(false).
  mobilePopupEnlarged?: boolean
  // 지도 첫 화면 대분류의 링크(업종 번호 → 링크 번호). 같은 링크끼리 옆에 모은다. 링크는 툴바의 링크 팝업에서 바꾼다(2026-12-23).
  sectorTags?: ReadonlyMap<number, number>
  // 링크 팝업이 열려 있는 동안만 true — 이때 바뀐 링크만 이동·테두리로 보여 준다.
  animateTagChange?: boolean
  // 그룹명 앞에 링크 색 아이콘을 그린다(링크 팝업의 스위치, 지도 첫 화면 대분류만).
  showSectorLinkIcon?: boolean
  // MAP 그룹 보기 — 종목 대신 맨 안쪽 그룹을 한 칸씩 그린다. 배치는 종목 지도와 같다.
  groupView?: boolean
  // 넘기면 지도 자체 확대(휠·두 손가락)를 켠다. 값이 바뀌면(시장·경로 이동) 처음 크기로 돌아간다.
  zoomKey?: string
  // 그룹·종목 우클릭 창을 화면이 직접 그린다(PC MAP의 하루 흐름 창). null을 돌려주면 기본 팝업을 띄운다. 마우스를 따라다니는 팝업에는 쓰지 않는다.
  renderPopup?: (popup: PopupState, onClose: () => void) => ReactNode
  // 기본 우클릭 팝업의 이름 옆에 등락률을 적는다(PC MAP).
  popupTitleRate?: PopupTitleRate
  // 종목 검색에서 고른 종목 — 지도 자체 확대가 켜진 지도에서만 그 종목을 가운데로 확대한다.
  focus?: HeatmapFocus | null
}

// 컨테이너 기준 0~1 비율 좌표 — 컨테이너 크기가 나중에 달라져도(리사이즈) 값이 그대로 유효하다.
interface RelativeRect {
  left: number
  top: number
  width: number
  height: number
}

interface GhostOverlay {
  sectors: LaidOutSector[]
  depth: number
  direction: 'in' | 'out'
  style: React.CSSProperties
}

const ZOOM_IN_DURATION = 500
const ZOOM_OUT_DURATION = 440
const ZOOM_EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
// 진입은 시작이 부드러운 표준 곡선 — 빠르게 튀어나가는 곡선을 쓰면 첫 프레임에서 박스가 툭 튀어나와 보인다.
const ZOOM_IN_EASE = 'cubic-bezier(0.4, 0, 0.2, 1)'
// 진입 때 새 화면이 투명에서 나타나는 시간 비율(시작 박스 자리에서 갑자기 나타나지 않게 한다).
const ZOOM_IN_FADE_RATIO = 0.35
// 진입/복귀 때 주변(형제) 화면에 덮는 어두운 막 — 누른 박스만 밝게 남아서 "여기서 시작했다"는 인상을 준다.
const DIM_OPACITY = 0.5
const DIM_IN_DURATION = 120 // 진입: 막이 어두워지는 시간(이후 나머지 시간 동안 걷힌다)
// 태그로 자리를 옮기는 시간.
const TAG_MOVE_DURATION = 600
const noop = () => {}
function toRelativeRect(rect: DOMRect, containerRect: DOMRect): RelativeRect {
  return {
    left: (rect.left - containerRect.left) / containerRect.width,
    top: (rect.top - containerRect.top) / containerRect.height,
    width: rect.width / containerRect.width,
    height: rect.height / containerRect.height,
  }
}

// 전체 크기(스케일 1)로 그려진 컨테이너가, 특정 작은 사각형(rect) 위치/크기인 것처럼 보이게 만드는 transform.
// transform-origin을 0 0으로 두고 translate 뒤에 scale을 적용하면(둘 다 컨테이너 픽셀 기준),
// 왼쪽위 모서리가 정확히 rect의 왼쪽위로, 나머지 모서리도 비율대로 rect 크기에 맞게 줄어든다.
function toShrinkTransform(rect: RelativeRect, containerRect: DOMRect): string {
  const left = rect.left * containerRect.width
  const top = rect.top * containerRect.height
  return `translate(${left}px, ${top}px) scale(${rect.width}, ${rect.height})`
}

export default function Heatmap({
  groups,
  selfSectorName,
  depth,
  onSelectSector,
  onExcludeSector,
  onOpenStockChart,
  stockChartTrigger = 'rightClick',
  heightClassName = 'h-[70vh]',
  marketValueDepthRange,
  weightedAvgDepthRange,
  simpleAvgDepthRange,
  upDownCountDepthRange,
  boxSizeMarketCapRatio,
  stretch,
  tile,
  canExclude,
  colorScale,
  labelMinAreaPercent,
  stockLabelMode,
  stockPopupOnHover,
  decimalPlaces,
  topPickSectorKeys,
  strongIndustryColor,
  zoomOutRequestDepth,
  onZoomOutComplete,
  stockMoveEnabled = false,
  onMoveStock,
  currencyUnit = '원',
  captureRowMetric,
  mobilePopupEnlarged = false,
  sectorTags,
  animateTagChange = false,
  showSectorLinkIcon = false,
  groupView = false,
  zoomKey,
  focus,
  renderPopup,
  popupTitleRate,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  useStockDrag(containerRef, stockMoveEnabled && onMoveStock !== undefined, drop => onMoveStock?.(drop))
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [popup, setPopup] = useState<PopupState | null>(null)
  // 실제(현재) 콘텐츠 wrapper에 거는 transform/opacity — 줌인일 때만 쓴다(작게 시작해서 꽉 차게 커짐).
  const [zoomStyle, setZoomStyle] = useState<React.CSSProperties | undefined>(undefined)
  const [ghost, setGhost] = useState<GhostOverlay | null>(null)
  // 사라지는 옛 화면을 실제 콘텐츠 위/아래에 겹쳐 그리는 고스트 — 형제 섹터들이 순간 사라지지 않고
  // 서서히 페이드아웃(줌인)/줄어들며 사라지도록(줌아웃) 보여준다.
  // 주변을 어둡게 덮는 막 — zIndex 0은 실제 콘텐츠 아래(진입: 커지는 박스는 덮지 않고 고스트만 어둡게),
  // 5는 실제 콘텐츠 위·복귀 고스트(10) 아래(복귀: 위쪽 화면이 덮여 있다가 걷힌다).
  const [dim, setDim] = useState<{ zIndex: number; style: React.CSSProperties } | null>(null)
  // 좌클릭으로 줌인이 시작될 때 헤더 hover 테두리가 잠깐 반짝이지 않게 끈다 — onHeaderPressStart
  // (헤더 pointerdown, 왼쪽 버튼만)로 눌리는 즉시 켜고, handleSelectSector(click, 줌인 시작)에서도
  // 다시 켠다(중복이지만 무해). 줌 애니메이션이 끝나고 사용자가 다시 마우스를 움직이면(아래
  // onPointerMove) 꺼진다. CSS :active는 버튼을 구분 못 해서
  // 우클릭(팝업) 프레스 중에도 같이 켜지므로, 이 "누르는 순간"은 JS로 처리한다.
  const [suppressSectorHoverBorder, setSuppressSectorHoverBorder] = useState(false)
  const entryRectsRef = useRef<Map<number, RelativeRect>>(new Map())
  // 섹터 진입(클릭) 시점에 스크린샷으로 찍은 "그 박스가 화면에서 차지하던 위치" — 뎁스별로 기억해뒀다가
  // 다시 나갈 때 정확히 그 자리로 줄어드는 반대 애니메이션에 재사용한다.
  // 클릭~실제 path 반영(재렌더) 사이에 잠깐 들고 있는 값들 — 클릭 시점엔 아직 depth/groups가 안 바뀌어
  // 있어서, 새 depth로 렌더된 뒤(useLayoutEffect)에야 확정해서 쓴다.
  const pendingEnterRectRef = useRef<RelativeRect | null>(null)
  const outgoingSnapshotRef = useRef<{ sectors: LaidOutSector[]; depth: number } | null>(null)
  const prevDepthRef = useRef(depth)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const observer = new ResizeObserver(entries => {
      const entry = entries[0]
      if (!entry) return
      // contentRect가 소수점 단위라, 브라우저 줌/DPI 조합에 따라 실제로는 안 바뀐 크기를 매 프레임
      // 미세하게 다르게(예: 1234.4 → 1234.6) 보고하는 경우가 있다. 정수로 반올림해서 비교하고,
      // 값이 그대로면 리렌더(히트맵 재계산)를 아예 건너뛰어 이 흔들림이 무한 재계산으로 이어지지 않게 막는다.
      const width = Math.round(entry.contentRect.width)
      const height = Math.round(entry.contentRect.height)
      // 틀이 바뀐 그 순간에 새 배치까지 그린다. 미루면 옛 배치가 잘린 채 먼저 보여 지도가 두 번 바뀐다(2027-01-01 사용자 제보).
      flushSync(() => setSize(prev => (prev.width === width && prev.height === height ? prev : { width, height })))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // 시가총액 차이를 거듭제곱으로 압축하는 비율을 레이아웃 계산에 전달한다.
  const sectors = useHeatmapLayout(groups, selfSectorName, size.width, size.height, boxSizeMarketCapRatio, stretch, tile, depth === 0 ? sectorTags : undefined)

  // 링크 팝업에서 링크를 바꾸면 대분류들이 옛 자리에서 새 자리로 미끄러지고, 모인 자리를 링크 색 테두리로 잠깐 보여 준다.
  // 바뀐 링크는 받은 값을 앞 값과 비교해 찾는다(그리는 중에 상태를 맞추는 방식). 모드·나라를 바꿔 링크가 달라진 것은 편집이 아니라서 보여 주지 않는다. 자리는 그린 뒤마다 적어 두고, 링크가 바뀐 그림에서만 옛 자리부터 움직인다.
  const contentRef = useRef<HTMLDivElement>(null)
  const lastPositionsRef = useRef<Map<string, { left: number; top: number }>>(new Map())
  const animatedTagMoveRef = useRef(0)
  const [seenSectorTags, setSeenSectorTags] = useState(sectorTags)
  const [tagMove, setTagMove] = useState(0)
  const [flashTag, setFlashTag] = useState<number | null>(null)
  if (seenSectorTags !== sectorTags) {
    setSeenSectorTags(sectorTags)
    const changed = depth === 0 && animateTagChange ? changedSectorTag(seenSectorTags, sectorTags) : undefined
    if (changed !== undefined) {
      setFlashTag(changed)
      setTagMove(count => count + 1)
    } else if (flashTag !== null) {
      setFlashTag(null)
    }
  }
  const topBoxes = useCallback(() => [...(contentRef.current?.children ?? [])].filter((el): el is HTMLElement => el instanceof HTMLElement && el.dataset.sectorId !== undefined), [])
  useLayoutEffect(() => {
    const boxes = topBoxes()
    const from = lastPositionsRef.current
    lastPositionsRef.current = new Map(boxes.map(el => [el.dataset.sectorId!, { left: el.offsetLeft, top: el.offsetTop }]))
    if (animatedTagMoveRef.current === tagMove) return
    animatedTagMoveRef.current = tagMove
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (const el of boxes) {
      const old = from.get(el.dataset.sectorId!)
      if (!old || (old.left === el.offsetLeft && old.top === el.offsetTop)) continue
      el.animate([{ transform: `translate(${old.left - el.offsetLeft}px, ${old.top - el.offsetTop}px)` }, { transform: 'none' }], { duration: TAG_MOVE_DURATION, easing: ZOOM_EASE })
    }
  }, [sectors, tagMove, topBoxes])
  const flashRect = useMemo(() => {
    if (flashTag === null || depth !== 0) return null
    const members = sectors.filter(sector => sectorTags?.get(sector.sectorId) === flashTag)
    if (members.length < 2) return null
    const left = Math.min(...members.map(sector => sector.x))
    const top = Math.min(...members.map(sector => sector.y))
    return { left, top, width: Math.max(...members.map(sector => sector.x + sector.width)) - left, height: Math.max(...members.map(sector => sector.y + sector.height)) - top }
  }, [flashTag, depth, sectors, sectorTags])

  // 팝업을 마우스 좌표가 아니라 우클릭한 박스(섹터 전체 박스, 혹은 종목 박스)의 화면상 위치에 붙인다.
  // 여기서는 그 박스의 뷰포트 기준 rect만 그대로 popup 상태에 실어두고, 그 rect의 어느 가장자리에
  // 어느 쪽으로 붙일지(오른쪽/왼쪽, 위/아래 뒤집기)는 실제 팝업 크기를 알아야 정확히 판단할 수 있어서
  // Popup 쪽에서 렌더 후 측정해서 계산한다(Popup.tsx 참고).
  const handleOpenPopup = (content: PopupContent, target: HTMLElement) => {
    const map = containerRef.current
    if (!map) return
    const rect = target.getBoundingClientRect()
    const mapRect = map.getBoundingClientRect()
    setPopup({
      ...content,
      anchorRect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
      mapBounds: { left: mapRect.left, right: mapRect.right, top: mapRect.top, bottom: mapRect.bottom },
    })
  }

  // 커서 이동 방식 팝업을 닫는다 — 이미 다른 대상의 팝업으로 바뀌었으면(targetKey 불일치) 건드리지 않는다.
  const handleClosePopup = (targetKey: string) => {
    setPopup(prev => (prev?.targetKey === targetKey && prev.tooltip ? null : prev))
  }

  // 팝업이 떠 있는 대상(섹터/종목)의 식별 키 — 그 박스에만 초록 하이라이트를 붙이는 데 쓴다.
  // popup 상태 자체가 곧 하이라이트 대상의 단일 출처라 별도 state 없이 파생시킨다.
  const highlightedKey = popup?.targetKey ?? null

  useDismissMapPopup(popup, setPopup, containerRef)
  const closePopup = useCallback(() => setPopup(null), [])
  // PC 우클릭 창은 지도를 확대·축소하거나 창 크기를 바꾸면 박스와 자리가 어긋나므로 닫는다. 따라 움직이게 하면 느려서 뺐다(2026-12-31 사용자 결정).
  const closesOnMove = popup !== null && !popup.tooltip && !mobilePopupEnlarged
  useEffect(() => {
    if (!closesOnMove) return
    window.addEventListener('resize', closePopup)
    return () => window.removeEventListener('resize', closePopup)
  }, [closesOnMove, closePopup])
  const customPopup = popup && !popup.tooltip ? renderPopup?.(popup, closePopup) ?? null : null

  // 섹터 클릭 시점의 박스 위치를 잡아두고 실제 이동을 요청한다. 새 뎁스로 리렌더된 뒤
  // 아래 useLayoutEffect가 그 자리에서 새 화면을 확대한다.
  const handleSelectSector = (sectorName: string, rect: DOMRect) => {
    setSuppressSectorHoverBorder(true)
    const containerRect = containerRef.current?.getBoundingClientRect()
    if (containerRect && containerRect.width > 0 && containerRect.height > 0) {
      pendingEnterRectRef.current = toRelativeRect(rect, containerRect)
    }
    outgoingSnapshotRef.current = { sectors, depth }
    onSelectSector(sectorName)
  }

  useLayoutEffect(() => {
    const containerRect = containerRef.current?.getBoundingClientRect()

    if (depth > prevDepthRef.current) {
      // 줌인: 이번 뎁스 진입에 쓰인 rect를 건너뛴 구간 전부에 저장해두고(나중에 되감기용 — "전체" 화면에서는
      // 세부 섹터를 바로 클릭해서 여러 뎁스를 한 번에 건너뛸 수 있다), 방금 새로 그려진(꽉 찬 크기)
      // 실제 콘텐츠를 그 rect 자리/크기로 순간 이동시켰다가 다음 프레임에 원래 크기로 트랜지션한다 —
      // FLIP(First-Last-Invert-Play) 기법. 이전 화면을 복제하지 않고 새 화면만 선택 카드 자리에서
      // 전체 크기로 확장한다.
      const pendingRect = pendingEnterRectRef.current
      const snapshot = outgoingSnapshotRef.current
      pendingEnterRectRef.current = null
      outgoingSnapshotRef.current = null
      if (pendingRect && containerRect) {
        for (let d = prevDepthRef.current; d < depth; d++) {
          entryRectsRef.current.set(d, pendingRect)
        }
        const originX = (pendingRect.left + pendingRect.width / 2) * containerRect.width
        const originY = (pendingRect.top + pendingRect.height / 2) * containerRect.height
        const ghostOrigin = `${originX}px ${originY}px`
        // 전체 화면(depth 0)에서 분류 화면으로 진입할 때는 이전 전체 지도 고스트를 생략한다.
        // 새 화면의 선택 위치 확대와 이후 단계 전환·복귀 애니메이션은 유지한다.
        const skipEntryGhost = prevDepthRef.current === 0 && depth > 0
        setGhost(snapshot && !skipEntryGhost ? {
          sectors: snapshot.sectors,
          depth: snapshot.depth,
          direction: 'in',
          style: { opacity: 1, transform: 'none', transformOrigin: ghostOrigin, transition: 'none' },
        } : null)
        setZoomStyle({
          transform: toShrinkTransform(pendingRect, containerRect),
          opacity: 0,
          transition: 'none',
        })
        setDim({ zIndex: 0, style: { opacity: 0, transition: 'none' } })
        requestAnimationFrame(() => {
          setGhost(prev => prev ? {
            ...prev,
            style: {
              opacity: 0,
              transformOrigin: ghostOrigin,
              transition: `opacity ${ZOOM_IN_DURATION}ms ease-out`,
            },
          } : null)
          setZoomStyle({
            transform: 'none',
            opacity: 1,
            transition: `transform ${ZOOM_IN_DURATION}ms ${ZOOM_IN_EASE}, opacity ${ZOOM_IN_DURATION * ZOOM_IN_FADE_RATIO}ms ease-out`,
          })
          setDim({ zIndex: 0, style: { opacity: DIM_OPACITY, transition: `opacity ${DIM_IN_DURATION}ms ease-out` } })
        })
        const dimFadeTimer = window.setTimeout(
          () => setDim({ zIndex: 0, style: { opacity: 0, transition: `opacity ${ZOOM_IN_DURATION - DIM_IN_DURATION}ms ease-in` } }),
          DIM_IN_DURATION,
        )
        const timer = window.setTimeout(() => {
          setGhost(null)
          setDim(null)
        }, ZOOM_IN_DURATION)
        prevDepthRef.current = depth
        return () => {
          window.clearTimeout(timer)
          window.clearTimeout(dimFadeTimer)
        }
      }
    } else if (depth < prevDepthRef.current) {
      const rect = entryRectsRef.current.get(depth)
      const snapshot = outgoingSnapshotRef.current
      outgoingSnapshotRef.current = null
      if (rect && containerRect && snapshot) {
        setZoomStyle({ opacity: 0, transition: 'none' })
        setGhost({
          sectors: snapshot.sectors,
          depth: snapshot.depth,
          direction: 'out',
          style: { transform: 'none', opacity: 1, transition: 'none' },
        })
        setDim({ zIndex: 5, style: { opacity: DIM_OPACITY, transition: 'none' } })
        requestAnimationFrame(() => {
          setDim({ zIndex: 5, style: { opacity: 0, transition: `opacity ${ZOOM_OUT_DURATION}ms ease-in` } })
          setZoomStyle({ opacity: 1, transition: `opacity ${ZOOM_OUT_DURATION}ms ease-in` })
          setGhost(prev => prev ? {
            ...prev,
            style: {
              transform: toShrinkTransform(rect, containerRect),
              opacity: 0,
              transition: `transform ${ZOOM_OUT_DURATION}ms ${ZOOM_EASE}, opacity ${ZOOM_OUT_DURATION}ms ease-in`,
            },
          } : null)
        })
        const timer = window.setTimeout(() => {
          setGhost(null)
          setDim(null)
        }, ZOOM_OUT_DURATION)
        prevDepthRef.current = depth
        return () => window.clearTimeout(timer)
      }
    }
    prevDepthRef.current = depth
  }, [depth])

  // breadcrumb 클릭 전에 현재 하위 화면을 스냅샷으로 기억해 복귀 애니메이션에 쓴다.
  useEffect(() => {
    if (zoomOutRequestDepth == null) return
    outgoingSnapshotRef.current = { sectors, depth }
    onZoomOutComplete(zoomOutRequestDepth)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomOutRequestDepth])

  // 종목 박스를 누르거나 더블클릭해서 차트를 연다 — 설정한 방식과 같은 동작일 때만. 차트에는 약칭이 아니라 팝업과 같은 원래 이름을 보낸다.
  const openStockChartFromBox = (target: EventTarget, action: StockChartTrigger) => {
    if (stockChartTrigger !== action || !onOpenStockChart || stockMoveEnabled) return
    const box = (target as HTMLElement).closest<HTMLElement>('[data-stock-code]')
    if (!box?.dataset.stockCode) return
    onOpenStockChart({ code: box.dataset.stockCode, name: box.dataset.stockFullName ?? box.dataset.stockCode })
  }

  // 실제 종목 지도(MOBILE·PC)만 지도 자체 확대를 받는다. 캡처·미리보기·종목 이동 중에는 키를 넘기지 않아 그대로다.
  // 지도 자체 확대를 쓰는 지도는 안쪽 판에 will-change를 두지 않는다 — 두면 브라우저가 처음 크기로 그린 그림을 그대로 늘려 확대한 글자가 흐려진다.
  // 업종 진입 애니메이션은 transition이 걸리는 동안 브라우저가 알아서 따로 그린다.
  const wrapZoom = (content: React.ReactNode) => zoomKey === undefined
    ? content
    : <HeatmapZoom width={size.width} height={size.height} resetKey={zoomKey} focus={focus}>{content}</HeatmapZoom>

  return (
    // d3 반올림 오차로 우측 하단 박스가 컨테이너를 아주 살짝 넘칠 수 있는데, overflow가 열려있으면 그게
    // 페이지 스크롤바를 만들고, 스크롤바가 생기면 컨테이너 너비가 줄어서 ResizeObserver가 다시 계산 →
    // 이번엔 안 넘쳐서 스크롤바가 사라지고 너비가 늘고 → 다시 계산... 무한 루프(우측 하단이 떨리는 현상)로
    // 이어진다. overflow-hidden으로 이 삐져나옴 자체를 화면에서 잘라내 루프의 시작을 막는다.
    <div
      ref={containerRef}
      data-heatmap-layout-ready={
        size.width > 0 && size.height > 0 &&
        size.width === Math.round(containerRef.current?.clientWidth ?? 0) &&
        size.height === Math.round(containerRef.current?.clientHeight ?? 0)
          ? 'true'
          : 'false'
      }
      className={`relative isolate w-full overflow-hidden bg-ui-background ${heightClassName} ${suppressSectorHoverBorder ? 'heatmap-suppress-sector-border' : ''}`}
      onPointerMove={() => {
        if (suppressSectorHoverBorder && !ghost) setSuppressSectorHoverBorder(false)
      }}
      onPointerLeave={() => setSuppressSectorHoverBorder(false)}
      onWheel={event => {
        // 창은 지도 밖(body)에 그려지지만 React 이벤트는 여기까지 올라온다. 창 안의 목록을 굴리는 것은 뺀다.
        if (closesOnMove && event.currentTarget.contains(event.target as Node)) closePopup()
      }}
      onClick={e => openStockChartFromBox(e.target, 'click')}
      onDoubleClick={e => openStockChartFromBox(e.target, 'doubleClick')}
    >
      {ghost && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            transformOrigin: '0 0',
            zIndex: ghost.direction === 'out' ? 10 : -1,
            contain: 'layout paint style',
            willChange: 'transform, opacity',
            ...ghost.style,
          }}
        >
          {ghost.sectors.map(sector => (
            <SectorBox
              key={sector.sectorName}
              sector={sector}
              depthOffset={ghost.depth}
              onSelectSector={noop}
              onOpenPopup={noop}
              onClosePopup={noop}
              stockPopupOnHover={false}
              onHeaderPressStart={noop}
              highlightedKey={null}
              ancestorPath=""
              marketValueDepthRange={marketValueDepthRange}
              weightedAvgDepthRange={weightedAvgDepthRange}
              simpleAvgDepthRange={simpleAvgDepthRange}
              upDownCountDepthRange={upDownCountDepthRange}
              canExclude={false}
              colorScale={colorScale}
              labelMinAreaPercent={labelMinAreaPercent}
              stockLabelMode={stockLabelMode}
              decimalPlaces={decimalPlaces}
              currencyUnit={currencyUnit}
              topPickSectorKeys={topPickSectorKeys}
              strongIndustryColor={strongIndustryColor}
              captureRowMetric={undefined}
              groupView={groupView}
            />
          ))}
        </div>
      )}
      {dim && <div className="pointer-events-none absolute inset-0 bg-ui-background" style={{ zIndex: dim.zIndex, willChange: 'opacity', ...dim.style }} />}
      {wrapZoom(
      <div ref={contentRef} className="absolute inset-0" style={{ transformOrigin: '0 0', willChange: zoomKey === undefined ? 'transform, opacity' : undefined, ...zoomStyle }}>
        {sectors.map(sector => (
          <SectorBox
            key={sector.sectorName}
            sector={sector}
            depthOffset={depth}
            // MOBILE 종목 지도는 그룹 이름 띠를 한 번 눌러도 들어가지 않는다 — 그룹 팝업의 › 아이콘으로만 들어간다(2026-12-09 사용자 결정). 그룹 보기에서는 SECTOR처럼 한 번 눌러 들어간다.
            onSelectSector={mobilePopupEnlarged && !groupView ? noop : handleSelectSector}
            onOpenPopup={handleOpenPopup}
            onClosePopup={handleClosePopup}
            stockPopupOnHover={stockPopupOnHover}
            onHeaderPressStart={() => setSuppressSectorHoverBorder(true)}
            highlightedKey={highlightedKey}
            ancestorPath=""
            marketValueDepthRange={marketValueDepthRange}
            weightedAvgDepthRange={weightedAvgDepthRange}
            simpleAvgDepthRange={simpleAvgDepthRange}
            upDownCountDepthRange={upDownCountDepthRange}
            canExclude={canExclude}
            colorScale={colorScale}
            labelMinAreaPercent={labelMinAreaPercent}
            stockLabelMode={stockLabelMode}
            decimalPlaces={decimalPlaces}
            currencyUnit={currencyUnit}
            topPickSectorKeys={topPickSectorKeys}
            strongIndustryColor={strongIndustryColor}
            captureRowMetric={depth === 0 ? captureRowMetric : undefined}
            groupView={groupView}
            linkColor={depth === 0 && showSectorLinkIcon ? sectorLinkColor(sectorTags, sector.sectorId) : undefined}
          />
        ))}
        {flashRect && flashTag !== null && (
          <div aria-hidden="true" className="map-tag-flash pointer-events-none absolute z-40 box-border border-[3px]" style={{ ...flashRect, borderColor: SECTOR_TAG_COLORS[flashTag].color }} onAnimationEnd={() => setFlashTag(null)} />
        )}
      </div>,
      )}
      {/* MOBILE은 종목 박스 한 번 클릭으로 차트를 열지 않고, 우클릭·길게 누르기 팝업의 차트 아이콘으로만 연다.
          PC는 여는 방식 설정과 상관없이 우클릭 팝업에 아이콘을 둔다(2026-12-30 사용자 결정). */}
      {customPopup}
      <Popup popup={customPopup ? null : popup} onExcludeSector={onExcludeSector} onOpenChart={onOpenStockChart} onEnterSector={mobilePopupEnlarged ? (name, anchor) => handleSelectSector(name, new DOMRect(anchor.left, anchor.top, anchor.right - anchor.left, anchor.bottom - anchor.top)) : undefined} onClose={closePopup} mobileEnlarged={mobilePopupEnlarged} titleRate={popupTitleRate} />
    </div>
  )
}
