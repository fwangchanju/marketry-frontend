import { Fragment, useEffect, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { getSettingsStorageGateVersion, readSettingStorage, subscribeSettingsStorageGate } from '@/utils/settingsStorageGate'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import NewBadge from '@/components/NewBadge'
import SettingsSectionIcon, { type SettingsSectionIconName } from '@/components/SettingsSectionIcon'
import { SNAPSHOT_SEGMENT_PATTERN, snapshotMarketBySegment } from '@/utils/markets'
import { flagForPath } from '@/utils/marketFlag'
import { marketRoute } from '@/utils/marketRoute'
import { SECTOR_KOREA, STOCK_KOREA } from '@/utils/sheetRoutes'
import { lastMarketPath, rememberMarketPath } from '@/utils/lastMarketPath'
import { useSession } from '@/hooks/useSession'
import { isAdminSession } from '@/utils/adminAccess'
import { menuRowPx } from '@/utils/tableBottomLine'

// 메뉴 한 칸의 높이.
const MENU_ITEM_PX = 56

function subscribeResize(onChange: () => void) {
  window.addEventListener('resize', onChange)
  return () => window.removeEventListener('resize', onChange)
}

interface MenuLink {
  to: string
  label: string
  // 글자 위 아이콘 — 각 페이지 설정창 메뉴 줄의 아이콘을 그대로 쓴다.
  icon: NavIconName
  // 관리자에게만 보이는 메뉴 — 글자 색만 관리자 전용 색이다.
  admin?: boolean
}

// 국가가 없는 첫 화면이라 사이트 주소 그대로다(2026-12-26 사용자 결정).
const HOME_PATH = '/'
// HOME(옛 이름 SUMMARY)이 맨 위이고, CALENDAR·TREND는 CHART 아래에 둔다. COUNTRY·COMPARE는 관리자에게만 그 아래에 보인다. 묶음 사이(GROUP_FIRST_LABELS)는 한 칸씩 띄운다(2026-12-30 사용자 결정).
const HOME_LINK: MenuLink = { to: HOME_PATH, label: 'Home', icon: 'home' }
const BASE_LINKS: MenuLink[] = [
  { to: marketRoute('/map', 'ALL_STOCK'), label: 'Map', icon: 'composition' },
  { to: marketRoute('/graph', 'ALL_STOCK'), label: 'Graph', icon: 'bar-chart' },
]
// 종목 차트 화면(CHART) — 지금 보는 나라의 시가총액 1위 종목 차트로 간다(/chart/시장이 종목을 골라 옮긴다, 2026-12-09 사용자 결정).
const CHART_LINK: MenuLink = { to: '/chart/korea', label: 'Chart', icon: 'candle-chart' }
// 날짜마다 그날의 주도업종을 적는 달력(2026-12-30 사용자 결정).
const CALENDAR_LINK: MenuLink = { to: '/calendar/korea', label: 'Calendar', icon: 'calendar' }
// 한 국가의 그룹을 겹친 누적 등락률 그래프(2026-12-30 사용자 결정).
const TREND_LINK: MenuLink = { to: '/trend/korea', label: 'Trend', icon: 'trend' }
// 네 국가를 나란히 보는 화면이라 주소에 국가가 없다. 관리자에게만 보인다(2026-12-30 사용자 결정, 주소는 App.tsx의 AdminRouteGuard가 막는다).
// COUNTRY는 네 국가의 주도 종목, COMPARE는 비교 표다.
const COUNTRY_LINK: MenuLink = { to: '/country', label: 'Country', icon: 'country', admin: true }
const COMPARE_LINK: MenuLink = { to: '/compare', label: 'Compare', icon: 'compare', admin: true }
// 새 메뉴에 NEW를 붙이는 마지막 날. 생긴 날부터 한 달이다.
const NEW_LAST_DAYS: Partial<Record<string, string>> = { Country: '2027-01-30', Compare: '2027-01-25', Calendar: '2027-01-30', Trend: '2027-01-30' }
// 묶음의 첫 메뉴. 앞을 한 칸 비운다.
const GROUP_FIRST_LABELS = new Set(['Calendar', 'Country', 'Sector', 'Admin'])
// 비로그인에게도 열려 있다 — MARKETRY·거래소 시트는 읽고, 내 기준은 비어 있으며 수정하려 할 때 로그인 팝업이 뜬다.
// 예전 Custom 메뉴를 Sector·Stock 두 메뉴로 나눴다. 주소는 /sector/korea·/stock/korea(일본은 /sector/japan·/stock/japan)다. 옛 /custom 주소는 새 주소로 이동한다.
const SECTOR_LINK: MenuLink = { to: SECTOR_KOREA, label: 'Sector', icon: 'industry' }
const STOCK_LINK: MenuLink = { to: STOCK_KOREA, label: 'Stock', icon: 'stock-menu' }

// 관리자 계정에만 보이는 Admin 메뉴 — 누르면 방문자 통계(/admin/stats)로 간다(2026-12-04 사용자 지시). 관리자 화면 목록은 각 화면 상단 배지의 꺾쇠에서 연다.
const ADMIN_LINK: MenuLink = {
  to: '/admin/stats',
  label: 'Admin',
  icon: 'member',
  admin: true,
}

// 아이콘마다 선이 그려진 범위(24칸 격자 기준)가 달라서(Map·Admin 16칸, Summary·Graph 18칸, Sector 18.6칸) 그대로 같은 크기로 그리면 들쭉날쭉해 보인다.
// 그려진 범위의 가운데를 잡고 긴 변 + 선 여백 2칸을 한 변으로 하는 정사각형으로 잘라, 모두 같은 18px 칸에 넣는다.
// 아이콘 중심이 글자 대문자 높이의 중심보다 약 1.4px 낮아서 그만큼 올린다(-translate-y-[1.4px]). 선 굵기는 화면에서 모두 약 1.35px가 되도록 잘린 크기에 맞춰 정한다(굵기 × 잘린 변 ÷ 18).
const NAV_ICON_PX = 24
const NAV_ICON_STROKE_PX = 1.35
type NavIconName = Extract<SettingsSectionIconName, 'compare' | 'country' | 'stock-menu' | 'home' | 'composition' | 'bar-chart' | 'group-edit' | 'member' | 'industry' | 'stock-single' | 'candle-chart' | 'calendar' | 'trend'>
const NAV_ICON_EXTENT: Record<NavIconName, { cx: number; cy: number; size: number; px?: number }> = {
  home: { cx: 12, cy: 12, size: 18 },
  compare: { cx: 12, cy: 12, size: 18 },
  country: { cx: 12.25, cy: 12, size: 19 },
  composition: { cx: 12, cy: 12, size: 16 },
  'bar-chart': { cx: 12, cy: 12, size: 18 },
  'candle-chart': { cx: 12, cy: 12, size: 18 },
  trend: { cx: 12, cy: 11.5, size: 18 },
  calendar: { cx: 12, cy: 12, size: 20 },
  'group-edit': { cx: 12.31, cy: 12.69, size: 18.62 },
  member: { cx: 12, cy: 12.5, size: 17 },
  industry: { cx: 12, cy: 12, size: 20 },
  // 네모(10칸)에 맞춰 자르고, 칸(px)도 같은 비율(18px ÷ 22칸)로 줄여 네모 크기는 그대로 두되 양옆 빈 여백만 없앤다.
  // 18px 칸에 그대로 넣으면 네모가 칸의 절반만 차서 글자와의 간격이 다른 아이콘보다 넓어 보인다.
  'stock-single': { cx: 12, cy: 12, size: 10, px: 9.8 },
  // 사각형(14칸)이 화면에서 약 18px로 보이도록 보기 칸을 키운다(SUMMARY 아이콘보다 작게).
  'stock-menu': { cx: 12, cy: 12, size: 17 },
}

// 광고 배너(AdBannerSlot)가 메뉴에 걸릴 만큼 화면이 좁으면 배너 자리가 html에 data-nav-compact를 달아서 글자 앞 아이콘을 숨기고 메뉴 폭을 줄인다.
function NavIcon({ icon }: { icon: NavIconName }) {
  const { cx, cy, size, px = NAV_ICON_PX } = NAV_ICON_EXTENT[icon]
  const side = size + 2
  // 칸 크기(px)는 대부분 18px이고, 그보다 작은 아이콘(stock-single)만 따로 줄인다. 클래스는 소스에 문자열로 있어야 만들어진다.
  const boxClass = px === NAV_ICON_PX ? 'h-6 w-6' : 'h-[9.8px] w-[9.8px]'
  return (
    <SettingsSectionIcon
      icon={icon}
      className={`-translate-y-[1.4px] ${boxClass} [html[data-nav-compact]_&]:hidden`}
      viewBox={`${cx - side / 2} ${cy - side / 2} ${side} ${side}`}
      strokeWidth={(NAV_ICON_STROKE_PX * side) / px}
    />
  )
}

interface Props {
  // 페이지별 옵션 버튼 — 재사용되지 않는 페이지 전용 UI라 각 페이지가 인라인으로 만들어 넘긴다.
  actions?: ReactNode
}

// 좌측 메뉴 — 누르면 바로 이동하고 하위 목록은 두지 않는다. 페이지별 옵션 버튼은 상단 영역 오른쪽에 그린다.
export default function NavSubBar({ actions }: Props) {
  // 오른쪽 버튼 묶음은 상단 영역(NavBar)의 자리에 그린다.
  const [actionSlot, setActionSlot] = useState<HTMLElement | null>(null)
  // 설정창이 왼쪽에 있으면 메뉴를 오른쪽에 둔다. 저장된 값을 html에 달고, 위치는 index.css의 html[data-settings-left] 규칙이 정한다.
  // 로그인한 사용자의 저장값만 읽는다(비로그인은 항상 오른쪽). 로그인 여부가 확인되면 다시 읽는다.
  const gateVersion = useSyncExternalStore(subscribeSettingsStorageGate, getSettingsStorageGateVersion, () => 0)
  useLayoutEffect(() => {
    let left = false
    try { left = JSON.parse(readSettingStorage('settingsPanel.onLeft') ?? 'false') === true } catch { left = false }
    document.documentElement.dataset.settingsLeft = String(left)
  }, [gateVersion])
  useEffect(() => {
    const frame = requestAnimationFrame(() => setActionSlot(document.getElementById('nav-actions-slot')))
    return () => cancelAnimationFrame(frame)
  }, [])
  const location = useLocation()
  // 관리자 계정에만 Admin 메뉴가 더 보인다 — 다른 메뉴와 같은 글자 모양이고 색만 관리자 전용 색이다.
  const { data: session, isLoading: isSessionLoading } = useSession()
  const isAdmin = !isSessionLoading && isAdminSession(session)
  // 지금 보는 시장이 일본·미국이면 페이지 이동 메뉴도 그 시장으로 간다(일본 지도 → 그래프는 /graph/japan).
  // HOME·COUNTRY·COMPARE에는 국가가 없으므로 마지막에 보던 시장의 주소로 본다.
  const marketPath = [HOME_PATH, COUNTRY_LINK.to, COMPARE_LINK.to].includes(location.pathname) ? `/map/${lastMarketPath()}` : location.pathname
  const marketSegment = new RegExp(`/(kospi|kosdaq|${SNAPSHOT_SEGMENT_PATTERN})(/|$)`).exec(marketPath)?.[1] ?? null
  const snapshotMarket = snapshotMarketBySegment(marketSegment)
  const snapshotSegment = snapshotMarket?.routeSegment ?? null
  // 코스피·코스닥은 korea 아래에(/map/korea/kospi) 있다.
  const mapSegment = marketSegment === 'kospi' || marketSegment === 'kosdaq' ? `korea/${marketSegment}` : marketSegment
  const viewedMarket = flagForPath(location.pathname) === null ? null : mapSegment ?? 'korea'
  useEffect(() => { if (viewedMarket !== null) rememberMarketPath(viewedMarket) }, [viewedMarket, gateVersion])
  // 시장 목록은 왼쪽 메뉴에 두지 않는다. 상단 시장 배지의 꺾쇠에서 연다.
  const sheetLinks = snapshotSegment
    ? [{ ...SECTOR_LINK, to: `/sector/${snapshotSegment}` }, { ...STOCK_LINK, to: `/stock/${snapshotSegment}` }]
    : [SECTOR_LINK, STOCK_LINK]
  const baseLinks = BASE_LINKS.map(link => {
    if (!marketSegment) return link
    if (link.label === 'Map') return { ...link, to: `/map/${mapSegment}` }
    if (link.label === 'Graph') return { ...link, to: `/graph/${mapSegment}` }
    return link
  })
  const chartLink = snapshotSegment ? { ...CHART_LINK, to: `/chart/${snapshotSegment}` } : CHART_LINK
  const calendarLink = snapshotSegment ? { ...CALENDAR_LINK, to: `/calendar/${snapshotSegment}` } : CALENDAR_LINK
  const trendLink = snapshotSegment ? { ...TREND_LINK, to: `/trend/${snapshotSegment}` } : TREND_LINK
  const viewLinks = [HOME_LINK, ...baseLinks, chartLink, calendarLink, trendLink]
  const links = isAdmin ? [...viewLinks, COUNTRY_LINK, COMPARE_LINK, ...sheetLinks, ADMIN_LINK] : [...viewLinks, ...sheetLinks]

  // HOME은 표 머리줄(60px)의 가운데, 그 아래 메뉴는 표 두 줄마다 하나씩 그 가운데에 놓는다(2026-12-30 사용자 결정).
  const rowPx = useSyncExternalStore(subscribeResize, () => menuRowPx(window.innerHeight), () => 30)
  const itemGap = (index: number) => index === 0 ? 0 : (index === 1 ? 30 + rowPx : 2 * rowPx) - MENU_ITEM_PX

  const isLinkActive = (to: string) => {
    if (to === marketRoute('/map', 'ALL_STOCK')) return location.pathname.startsWith('/map/')
    if (to === marketRoute('/graph', 'ALL_STOCK')) return location.pathname.startsWith('/graph/')
    if (to.startsWith('/chart/')) return location.pathname.startsWith('/chart/')
    if (to.startsWith('/calendar/')) return location.pathname.startsWith('/calendar/')
    if (to.startsWith('/trend/')) return location.pathname.startsWith('/trend/')
    if (to === SECTOR_KOREA) return location.pathname.startsWith('/sector/')
    if (to === STOCK_KOREA) return location.pathname.startsWith('/stock/')
    if (to === ADMIN_LINK.to) return location.pathname.startsWith('/admin')
    return location.pathname === to
  }

  return (
    <div className="settings-side-nav fixed bottom-0 left-0 top-[90px] z-30 flex w-20 flex-col items-stretch bg-ui-panel px-2 pb-[24px] text-xs">
      <div data-nav-menus className="flex h-full flex-col items-stretch pt-[39px]">
        {links.map((link, index) => {
          const newLastDay = NEW_LAST_DAYS[link.label]
          return (
            <Fragment key={link.to}>
            {/* 묶음 사이는 메뉴 한 칸(표 두 줄)을 비운다. 창이 낮아 자리가 모자라면 이 빈칸부터 줄이고, 그래도 모자랄 때만 메뉴 칸을 줄인다. */}
            {GROUP_FIRST_LABELS.has(link.label) && <div style={{ flex: `0 1000 ${2 * rowPx}px` }} />}
            <div data-nav-menu-item className="relative flex min-h-10 w-full items-center" style={{ flex: `0 1 ${MENU_ITEM_PX}px`, marginTop: itemGap(index) }}>
              <Link to={link.to} className={`flex h-full w-full flex-col items-center justify-center gap-1 rounded text-[12px] font-semibold uppercase ${link.admin
                ? `transition-colors hover:text-admin-only-hover ${isLinkActive(link.to) ? 'text-admin-only-hover' : 'text-admin-only'}`
                : isLinkActive(link.to) ? 'text-[var(--accent)]' : 'text-ui-muted hover:text-ui-white'}`}>
                <NavIcon icon={link.icon} />
                {link.label}
              </Link>
              {/* 새 메뉴 표시는 한 달 동안만(2026-12-30 사용자 결정). 툴바의 NEW처럼 아이콘 왼쪽 위 모서리에 걸친다. */}
              {newLastDay && <NewBadge lastDay={newLastDay} size="small" className="pointer-events-none absolute left-[4px] top-[1px] z-[1]" />}
            </div>
            </Fragment>
          )
        })}
      </div>
      {actions && actionSlot && createPortal(actions, actionSlot)}
    </div>
  )
}
