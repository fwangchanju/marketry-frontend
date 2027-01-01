import { useLocation, useNavigate } from 'react-router-dom'
import { useIsFetching } from '@tanstack/react-query'
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { MobileToolbarContext } from '@/components/MobileToolbarContext'
import MobileTopBar from '@/components/MobileTopBar'
import MobileMapTopActions from '@/components/MobileMapTopActions'
import { useDisableScreenZoom, useMobilePageSwipe } from '@/hooks/useMobilePageSwipe'
import { TOOLBAR_SIDE_GUTTER } from '@/utils/mobilePathBar'
import { mobileFrameTop, TOOLBAR_BASE_HEIGHT, TOOLBAR_BOTTOM_GAP, TOOLBAR_FIXED_SCALE, toolbarScale } from '@/utils/mobileFrameLayout'
import { useSession } from '@/hooks/useSession'
import { isAdminSession } from '@/utils/adminAccess'
import { adjacentMobileMarket, adjacentMobilePage, MOBILE_MARKET_BADGE, mobileMarketPath, type MobilePage, type RouteMarket } from '@/utils/mobileMarketRoutes'
import MarketFlagIcon from '@/components/MarketFlagIcon'
import MobileSidePreviews from '@/markets/MobileSidePreviews'
import { holdSwipeArrival, MAX_HOLD_MS } from '@/utils/mobileSwipeArrivalOverlay'

// MOBILE 지도 공통 화면: 상단 줄(가운데 페이지 이름, 오른쪽 박스 크기·사용 방법) · 가운데 판 · 맨 아래 툴바 줄.
// MAP·GRAPH·CALENDAR 화면이 같은 틀을 쓴다. 툴바는 판 밖에 두고, 화면 폭에 맞춰 판 가로폭까지 키운다.
// 하단 설정 줄은 없앴다(2026-11-27 사용자 결정) — 페이지·나라는 밀어서 바꾸고 박스 크기는 상단 줄로 옮겼다.

export default function MobileMapShell({ pageTitle, topAction, boxSizeDisabled = false, frameHeight = 0, fillsHeight = false, frame, toolbar, current, boxSize, onChangeBoxSize, onSwipe, onBeforeSwipeNavigate, nextPreview, previousPreview }: {
  // 상단 줄 가운데에 보이는 지금 페이지 이름(누르기 기능 없음).
  pageTitle: MobilePage
  // 설정 아이콘 왼쪽에 두는 그 페이지만의 아이콘(MAP의 종목 검색).
  topAction?: ReactNode
  // 그룹 등락률처럼 박스가 없는 페이지는 박스 크기 아이콘을 흐리게 막는다.
  boxSizeDisabled?: boolean
  onSwipe?: (direction: 'next' | 'previous') => void
  // 주소가 바뀌기 직전에 해당 방향의 미리보기 판을 덮개로 남길지 정한다(종목 지도 도착 번쩍임 방지).
  onBeforeSwipeNavigate?: (direction: 'next' | 'previous') => void
  frameHeight?: number
  // 판 높이를 정하지 않고 툴바 줄 위까지 채운다(CALENDAR).
  fillsHeight?: boolean
  frame: ReactNode
  toolbar?: ReactNode
  current: RouteMarket
  boxSize: number
  onChangeBoxSize: (value: number) => void
  // 왼쪽으로 밀 때 오른쪽에서 따라오는 다음 화면 미리보기, 오른쪽으로 밀 때 왼쪽에서 따라오는 이전 화면 미리보기.
  // 넘기지 않으면 그 방향에는 갈 페이지의 이름만 적은 판이 따라온다.
  // 함수로 넘기면 미는 동안에만 그린다(종목 전체를 그리는 무거운 미리보기용).
  nextPreview?: ReactNode | (() => ReactNode)
  previousPreview?: ReactNode | (() => ReactNode)
}) {
  const [scale, setScale] = useState(TOOLBAR_FIXED_SCALE)
  // MOBILE 지도·그래프는 모두 브라우저 화면 확대를 막고 지도 자체 확대만 쓴다(2026-12-06 사용자 결정, finviz 방식).
  useDisableScreenZoom()

  // 위아래 밀기는 나라 이동이다(위로 밀면 한국 → 일본 → 대만 → 미국 → 한국). 보던 페이지 종류와 박스 크기는 그대로 가져간다.
  const navigate = useNavigate()
  const location = useLocation()
  const isAdmin = isAdminSession(useSession().data)
  const [swipeFrame, setSwipeFrame] = useState<HTMLDivElement | null>(null)
  const [previewLayer, setPreviewLayer] = useState<HTMLDivElement | null>(null)
  const swipe = useMobilePageSwipe(
    Boolean(onSwipe),
    () => onSwipe?.('next'),
    () => onSwipe?.('previous'),
    direction => {
      if (direction === 'next' ? nextPreview : previousPreview) { onBeforeSwipeNavigate?.(direction); return }
      // 따라온 미리보기는 도착할 화면이 다 그려질 때까지 국가 이동처럼 덮개로 남긴다.
      const page = adjacentMobilePage(pageTitle, direction)
      holdSwipeArrival(previewLayer, current, page, page === 'MAP', previewLayer?.querySelector<HTMLElement>(`[data-page-preview="${page}"]`), MAX_HOLD_MS)
    },
    undefined,
    {
      element: swipeFrame,
      // 아래로 밀기는 쓰지 않는다 — 브라우저 새로고침을 쓴다(2026-11-27 사용자 결정, 직접 만든 새로고침 판은 뺌).
      allowPrevious: false,
      onSwipe: direction => {
        // 위로 밀기는 국가 변경이다. 한국 → 일본 → 대만 → 미국 → 한국으로 돌아가므로 한 방향으로 네 나라를 모두 간다.
        const target = adjacentMobileMarket(current, direction, isAdmin)
        // 밀려 나간 판 자리를 새 나라 화면이 다 그려질 때까지 빈 판으로 덮는다. 종목 지도는 지도 배치가 잡힐 때까지 기다린다.
        const pane = swipeFrame?.querySelector<HTMLElement>('[data-country-pane]') ?? null
        holdSwipeArrival(swipeFrame?.parentElement ?? null, target, pageTitle, location.pathname.startsWith('/map/'), pane)
        navigate(mobileMarketPath(target, location.pathname), { state: { mobileBoxSize: boxSize } })
      },
    }
  )
  const renderPreview = (preview: ReactNode | (() => ReactNode)) => typeof preview === 'function' ? (swipe.active ? preview() : null) : preview

  // 화면을 읽지 않고 창 폭과 기준 폭으로만 배율을 정한다. 로딩 중 툴바 내용이 바뀌어도 재측정·재배치가 없다.
  useLayoutEffect(() => {
    const fit = () => setScale(toolbarScale())
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  // 툴바 줄은 화면 맨 아래에 붙이고(엄지 쪽, 2026-11-27 사용자 결정), 판은 경로 줄 위 여백이 늘 같도록 위쪽에 둔다(남는 높이는 판 아래로).
  // 경로 줄은 페이지 내용 안에 있어 따로 빼지 않는다.
  const rowHeight = TOOLBAR_BASE_HEIGHT * scale
  const toolbarBottom = `calc(${TOOLBAR_BOTTOM_GAP}px + env(safe-area-inset-bottom))`
  // 조금 밀다 놓아 제자리로 돌아가는 동안(offset 0)에도 밀던 쪽 미리보기를 그대로 둔다.
  const [swipeDirection, setSwipeDirection] = useState<'next' | 'previous'>('next')
  const offsetDirection = swipe.offset === 0 ? swipeDirection : swipe.offset < 0 ? 'next' : 'previous'
  if (offsetDirection !== swipeDirection) setSwipeDirection(offsetDirection)
  const sidePage = swipe.active && !(swipeDirection === 'next' ? nextPreview : previousPreview) ? adjacentMobilePage(pageTitle, swipeDirection) : null
  const frameTop = mobileFrameTop()
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-ui-background">
      <MobileTopBar title={pageTitle} right={<div className="flex items-center">{topAction}<MobileMapTopActions boxSize={boxSize} onChangeBoxSize={onChangeBoxSize} boxSizeDisabled={boxSizeDisabled} modeDisabled={pageTitle === 'CALENDAR'} /></div>} />
      <div className="relative flex min-h-0 w-full flex-1 flex-col items-stretch overflow-hidden bg-ui-background">
        {/* 화면 높이가 모자라면(주소창이 큰 폰 브라우저) 툴바 줄이 밀려 나가지 않도록 판 쪽이 줄어들어 아래가 잘린다. */}
        <div className="relative min-h-0 w-full shrink overflow-hidden" style={fillsHeight ? { flex: '1 1 0' } : { height: `${frameHeight}px`, marginTop: `${frameTop}px` }}>
          <div ref={setSwipeFrame} data-mobile-shell-frame={current} data-mobile-shell-page={pageTitle} className="relative h-full w-full" style={swipe.style} {...swipe.handlers}>
            {frame}
            {nextPreview && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-full top-0 h-full w-full bg-ui-background"
              >
                {renderPreview(nextPreview)}
              </div>
            )}
            {previousPreview && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-full top-0 h-full w-full bg-ui-background"
              >
                {renderPreview(previousPreview)}
              </div>
            )}
            {/* 위로 미는 동안 따라오는 다음 국가 판 — 국기와 시장 이름만 보인다(2026-11-27 사용자 결정). */}
            {swipe.verticalOffset !== 0 && (
              <CountryPane market={adjacentMobileMarket(current, 'next', isAdmin)} visible={Math.min(Math.max(-swipe.verticalOffset, 0), fillsHeight ? window.innerHeight : frameHeight)} transition={swipe.style?.transition} />
            )}
          </div>
        </div>
        {/* CALENDAR는 판 높이가 MAP·GRAPH와 달라, 미리보기를 판 안이 아니라 상단 줄과 툴바 줄 사이 전체에 겹쳐 판과 같이 움직인다. */}
        <div ref={setPreviewLayer} aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 overflow-hidden" style={{ bottom: `calc(${rowHeight}px + ${toolbarBottom})` }}>
          <div className={`absolute top-0 h-full w-full ${swipeDirection === 'next' ? 'left-full' : 'right-full'}`} style={{ transform: swipe.style?.transform, transition: swipe.style?.transition }}>
            <SidePreviewLoader key={`${pageTitle}-${current}`} market={current} isNeeded={sidePage !== null}><MobileSidePreviews from={pageTitle} market={current} page={sidePage} boxSize={boxSize} /></SidePreviewLoader>
          </div>
        </div>
        <div data-mobile-toolbar-slot className="relative z-[70] w-full shrink-0" style={{ height: `${rowHeight}px`, marginTop: 'auto', marginBottom: toolbarBottom }}>
          <div className="origin-top-left" style={{ transform: `translateX(${TOOLBAR_SIDE_GUTTER}px) scale(${scale})` }}>
            <MobileToolbarContext.Provider value={{ isMobile: true, scale }}>
              <div className="w-max">{toolbar}</div>
            </MobileToolbarContext.Provider>
          </div>
        </div>
      </div>
    </div>
  )
}

// 지금 화면의 자료를 다 받고 잠시 뒤에 옆 페이지의 자료를 받기 시작한다. 첫 화면이 느려지지 않고, 국가를 빠르게 넘길 때 지나가는 국가의 한 달치를 받지 않는다.
const SIDE_PREVIEW_DELAY_MS = 800
// 한 번 받기 시작한 국가는 페이지를 옮겨 와도 기다리지 않고 바로 이어서 쓴다.
const startedMarkets = new Set<RouteMarket>()

// 기다리는 중에 밀기 시작하면(isNeeded) 바로 붙여, MAP과 GRAPH 사이처럼 다음 화면이 처음부터 따라오게 한다.
function SidePreviewLoader({ market, isNeeded, children }: { market: RouteMarket; isNeeded: boolean; children: ReactNode }) {
  const isIdle = useIsFetching() === 0
  const [isStarted, setIsStarted] = useState(startedMarkets.has(market))
  if (isNeeded && !isStarted) setIsStarted(true)
  useEffect(() => {
    if (isStarted) { startedMarkets.add(market); return }
    if (!isIdle) return
    const timer = window.setTimeout(() => setIsStarted(true), SIDE_PREVIEW_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [isIdle, isStarted, market])
  return isStarted ? children : null
}

// 국기와 시장 이름 묶음은 판에서 화면에 드러난 부분의 가운데에 둔다. 조금만 밀어도 둘이 같이 보이고, 다 올라오면 판 한가운데에 온다.
// 손을 뗀 뒤 판이 미끄러지는 동안에는 판과 같은 전환으로 따라 움직인다.
const COUNTRY_BADGE_HALF_HEIGHT = 50

function CountryPane({ market, visible, transition }: { market: RouteMarket; visible: number; transition?: string }) {
  const badge = MOBILE_MARKET_BADGE[market]
  const center = Math.max(visible / 2, Math.min(COUNTRY_BADGE_HALF_HEIGHT, visible - COUNTRY_BADGE_HALF_HEIGHT))
  return (
    <div
      aria-hidden="true"
      data-country-pane
      className="pointer-events-none absolute left-0 top-full h-full w-full bg-ui-background"
    >
      <div
        className="absolute left-0 flex w-full -translate-y-1/2 flex-col items-center gap-5"
        style={{ top: `${center}px`, transition: transition?.replace('transform', 'top') }}
      >
        <MarketFlagIcon flag={badge.flag} className="!h-[40px]" />
        <span className="text-[22px] font-bold leading-none text-ui-muted">{badge.label}</span>
      </div>
    </div>
  )
}
