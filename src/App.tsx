import SnapshotMobile from './markets/SnapshotMobile'
import { lazy, Suspense, useEffect, useLayoutEffect, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom'
import KoreaMobile from './markets/KoreaMobile'
import MobileSummaryPage from './pages/MobileSummaryPage'
import AutoReload from './components/AutoReload'
import PageLoadBoundary from './components/PageLoadBoundary'
import LoginGateProvider from './components/LoginGateProvider'
import AppDialogHost from './components/AppDialogHost'
import HoverHintLayer from './components/HoverHintLayer'
import SearchMetadata from './components/SearchMetadata'
import { marketRoute } from '@/utils/marketRoute'
import { SNAPSHOT_MARKET_LIST, isAdminOnlyMarketPath, snapshotRoute, type SnapshotMarket } from '@/utils/markets'
import { GROUP_KOREA, STOCK_KOREA, isSheetPagePath, legacyCustomTarget } from '@/utils/sheetRoutes'
import { useIsNarrowScreen } from './hooks/useIsNarrowScreen'
import { useSession } from './hooks/useSession'
import { isAdminSession } from './utils/adminAccess'
import { metricPageFromPath, reportClientMetric } from './utils/clientMetrics'
import { adminAiTag } from './utils/adminAiVisit'
import { loadPage } from './utils/pageLoad'
import { isVisitIgnored } from './utils/visitIgnore'

// 화면별로 코드를 나눠 받는다. 모바일 첫 화면·지도·그래프는 바로 번들에 두고,
// PC 전용·관리자·글 페이지는 해당 주소를 열 때만 내려받는다.
const Home = lazy(() => loadPage(() => import('./markets/Home')))
const Tonight = lazy(() => loadPage(() => import('./markets/Tonight')))
const KoreaMap = lazy(() => loadPage(() => import('./markets/KoreaMap')))
const SnapshotMap = lazy(() => loadPage(() => import('./markets/SnapshotMap')))
const KoreaGraph = lazy(() => loadPage(() => import('./markets/KoreaGraph')))
const SnapshotGraph = lazy(() => loadPage(() => import('./markets/SnapshotGraph')))
const Compare = lazy(() => loadPage(() => import('./markets/Compare')))
const Calendar = lazy(() => loadPage(() => import('./markets/Calendar')))
const Trend = lazy(() => loadPage(() => import('./markets/Trend')))
const KoreaSheet = lazy(() => loadPage(() => import('./markets/KoreaSheet')))
const SnapshotStock = lazy(() => loadPage(() => import('./markets/SnapshotStock')))
const SnapshotGroup = lazy(() => loadPage(() => import('./markets/SnapshotGroup')))
const PrivacyPolicyPage = lazy(() => loadPage(() => import('./pages/PrivacyPolicyPage')))
const TermsPage = lazy(() => loadPage(() => import('./pages/TermsPage')))
const SourcePage = lazy(() => loadPage(() => import('./pages/SourcePage')))
const ContactPage = lazy(() => loadPage(() => import('./pages/ContactPage')))
const GuidePage = lazy(() => loadPage(() => import('./pages/GuidePage')))
const StockChartPage = lazy(() => loadPage(() => import('./pages/StockChartPage')))
const ChartTopStockRedirect = lazy(() => loadPage(() => import('./pages/ChartTopStockRedirect')))
const ProfilePage = lazy(() => loadPage(() => import('./pages/ProfilePage')))
const AdminMemberPage = lazy(() => loadPage(() => import('./pages/AdminMemberPage')))
const AdminDashboardPage = lazy(() => loadPage(() => import('./pages/AdminDashboardPage')))
const AdminMessagePage = lazy(() => loadPage(() => import('./pages/AdminMessagePage')))
const AdminDefaultPage = lazy(() => loadPage(() => import('./pages/AdminDefaultPage')))
const AdminBannerPage = lazy(() => loadPage(() => import('./pages/AdminBannerPage')))

function ClientMetricsReporter() {
  const { pathname } = useLocation()
  const page = metricPageFromPath(pathname)
  // 관리자 계정은 어느 브라우저에서 봐도 세지 않는다(접속 회원 수 칸과 같은 기준). 세지 않는 화면(공개 문서 등)에서는 세션을 묻지 않는다.
  const { data: session, isLoading } = useSession(page !== null)
  const isAdmin = isAdminSession(session)
  useEffect(() => {
    // "많이 본 화면"이 방문자 기준이 되도록, 방문 집계에서 뺀 브라우저(관리자·에이전트 확인용)와 관리자가 쓰는 AI 비서, 텔레그램 캡처(?capture)는 화면 열림을 보내지 않는다(2026-12-04).
    if (!page || isLoading || isAdmin || isVisitIgnored() || adminAiTag() !== null || new URLSearchParams(window.location.search).has('capture')) return
    const startedAt = performance.now()
    let secondFrame = 0
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => reportClientMetric(page, 'PAGE_LOAD', performance.now() - startedAt))
    })
    const onError = () => reportClientMetric(page, 'CLIENT_ERROR')
    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onError)
    return () => {
      cancelAnimationFrame(firstFrame)
      cancelAnimationFrame(secondFrame)
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onError)
    }
  }, [pathname, page, isLoading, isAdmin])
  return null
}

// 페이지 전체와 document.body로 포털 렌더링한 메뉴/팝업에 같은 숫자 폭 규칙을 적용한다.
// 공통 스냅샷 날짜·시간도 FONT_BAR_TIME에서 동일한 숫자 폭을 명시한다.
function PageNumberStyle() {
  const { pathname } = useLocation()
  const useTabularNumbers = pathname === '/graph' || pathname.startsWith('/graph/')
    || isSheetPagePath(pathname)

  useLayoutEffect(() => {
    document.body.classList.toggle('tabular-nums', useTabularNumbers)
    return () => document.body.classList.remove('tabular-nums')
  }, [useTabularNumbers])

  return null
}

// 시장이 주소 조각으로 오기 전의 옛 주소(/map?market=KOSPI)를 지금 주소(/map/korea/kospi)로 옮긴다.
// ?market=은 경로 조각보다 먼저 지워지므로 그대로 두면 값이 사라진다 — 시장 값을 경로로 바꾸고, 나머지 쿼리와 해시는 그대로 둔다.
function LegacyMarketRedirect({ basePath }: { basePath: '/map' | '/graph' }) {
  const { search, hash } = useLocation()
  const params = new URLSearchParams(search)
  const marketParam = params.get('market')
  const market = marketParam === 'KOSPI' || marketParam === 'KOSDAQ' || marketParam === 'ALL_STOCK' ? marketParam : null
  if (market) params.delete('market')
  const rest = params.toString()
  return <Navigate to={`${marketRoute(basePath, market ?? 'ALL_STOCK')}${rest ? `?${rest}` : ''}${hash}`} replace />
}

// 예전 /custom 아래 한국 주소(/custom, /custom/sector, /custom/stock)를 새 주소(/group/korea, /stock/korea)로 옮긴다. 쿼리(?mode=MINE)와 해시는 그대로 둔다.
function LegacyCustomRedirect() {
  const { pathname, search, hash } = useLocation()
  return <Navigate to={`${legacyCustomTarget(pathname) ?? GROUP_KOREA}${search}${hash}`} replace />
}

function AdminRouteGuard() {
  const { data: session, isLoading } = useSession()
  if (isLoading) return null
  return isAdminSession(session) ? <Outlet /> : <Navigate to="/" replace />
}

// 관리자 전용 시장(공개 전) 주소를 다른 사람이 열면 첫 화면으로 보낸다.
function AdminOnlyMarketGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const isAdminOnly = isAdminOnlyMarketPath(pathname)
  const { data: session, isLoading } = useSession(isAdminOnly)
  if (!isAdminOnly || isAdminSession(session)) return <>{children}</>
  return isLoading ? null : <Navigate to="/" replace />
}

function ResponsiveKoreaGraph() {
  const isNarrow = useIsNarrowScreen()
  return isNarrow ? <KoreaMobile /> : <KoreaGraph />
}

function ResponsiveSnapshotGraph({ market }: { market: SnapshotMarket }) {
  return useIsNarrowScreen() ? <SnapshotMobile key={market} market={market} /> : <SnapshotGraph key={market} market={market} />
}

// 모바일(폭 768px 이하, 769px 미만)에서는 첫 화면·지도·그래프·달력·종목 차트와 글 페이지만 열고, 그 밖의 PC 전용 화면은 안내만 보여 준다.
// 글 페이지(/info 아래의 가이드·개인정보처리방침·데이터·약관·문의)는 모바일 틀(MobileDocumentShell)이 있어 모바일에서도 열린다.
function isMobileOpenPath(pathname: string) {
  // 종목 차트 화면(/chart/…)은 MOBILE 지도에서도 여는 화면이라 MOBILE에서 연다.
  return pathname === '/info' || pathname.startsWith('/info/') || pathname.startsWith('/chart/')
}

function RedirectKeepingQuery({ to }: { to: string }) {
  const { search, hash } = useLocation()
  return <Navigate to={{ pathname: to, search, hash }} replace />
}

// 첫 화면(/) — PC는 HOME, MOBILE은 메뉴 화면(MobileSummaryPage)이다(2026-12-26 사용자 결정). HOME은 국가마다 나뉘지 않는 화면 하나다.
function ResponsiveHome() {
  return useIsNarrowScreen() ? <MobileSummaryPage /> : <Home />
}

// MOBILE에서 여는 한국 지도·그래프 주소. 일본·대만·미국은 아래 isMobileMarketPath가 정한다.
// 옛 주소(/map/kospi·/map/kosdaq 등)는 한국 주소로 옮겨 가므로 MOBILE에서도 열어 둔다.
function isMobileKoreaPath(pathname: string, base: '/map' | '/graph') {
  return pathname === base || pathname === `${base}/korea` || pathname.startsWith(`${base}/korea/`) || pathname === `${base}/kospi` || pathname === `${base}/kosdaq`
}

function isMobileMarketPath(pathname: string) {
  // 첫 화면(/)은 MOBILE 첫 화면이라 MOBILE 화면 판정보다 먼저 열어 둔다.
  return (
    pathname === '/' ||
    pathname === '/calendar' ||
    /^\/calendar\/(korea|japan|taiwan|usa)$/.test(pathname) ||
    /^\/(map|graph)\/taiwan(\/(twse|tpex))?$/.test(pathname) ||
    isMobileKoreaPath(pathname, '/map') ||
    isMobileKoreaPath(pathname, '/graph') ||
    pathname === '/map/japan' ||
    pathname === '/map/usa' ||
    pathname === '/graph/japan' ||
    pathname === '/graph/usa'
  )
}

function MobileGate({ children }: { children: ReactNode }) {
  const isNarrow = useIsNarrowScreen()
  const { pathname } = useLocation()
  if (isNarrow && !isMobileOpenPath(pathname) && !isMobileMarketPath(pathname)) return <MobileSummaryPage />
  return <>{children}</>
}

// 실패 안내가 떠 있을 때 다른 주소로 가면(뒤로 가기 등) 안내를 지운다.
function RoutePageLoadBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return <PageLoadBoundary pathname={pathname}>{children}</PageLoadBoundary>
}

export default function App() {
  return (
    <BrowserRouter>
      <SearchMetadata />
      <ClientMetricsReporter />
      <AutoReload />
      <AppDialogHost />
      <HoverHintLayer />
      <MobileGate>
      <LoginGateProvider>
        <PageNumberStyle />
        {/* 페이지 코드를 불러오는 동안의 화면. 전체화면 로딩원은 띄우지 않고 배경만 유지한다. */}
        <RoutePageLoadBoundary>
        <Suspense fallback={<div className="h-screen bg-ui-background" />}>
        <AdminOnlyMarketGate>
        <Routes>
          <Route path="/" element={<ResponsiveHome />} />
          {/* 옛 주소 이동은 구글·네이버에 등록돼 있던 주소(/map|graph/kospi|kosdaq)에만 둔다(사용자 결정 2026-11-15, 회원이 없어 그 밖의 옛 주소는 살릴 이유가 없다). 쿼리는 붙여서 보낸다(텔레그램 캡처 ?capture=mobile 등). */}
          <Route path="/map" element={<LegacyMarketRedirect basePath="/map" />} />
          <Route path="/map/korea/kospi" element={<KoreaMap />} />
          <Route path="/map/korea/kosdaq" element={<KoreaMap />} />
          {/* 코스피·코스닥을 korea 아래로 옮기기 전의 옛 주소 */}
          <Route path="/map/kospi" element={<RedirectKeepingQuery to="/map/korea/kospi" />} />
          <Route path="/map/kosdaq" element={<RedirectKeepingQuery to="/map/korea/kosdaq" />} />
          <Route path="/map/korea" element={<KoreaMap />} />
          <Route path="/graph" element={<LegacyMarketRedirect basePath="/graph" />} />
          <Route path="/graph/korea/kospi" element={<ResponsiveKoreaGraph />} />
          <Route path="/graph/korea/kosdaq" element={<ResponsiveKoreaGraph />} />
          <Route path="/graph/kospi" element={<RedirectKeepingQuery to="/graph/korea/kospi" />} />
          <Route path="/graph/kosdaq" element={<RedirectKeepingQuery to="/graph/korea/kosdaq" />} />
          <Route path="/graph/korea" element={<ResponsiveKoreaGraph />} />
          {/* 공개할지 써 보며 정하는 화면 모음. 관리자에게만 보인다(2027-01-02 사용자 결정). PC 전용이라 MOBILE에서는 MobileGate가 첫 화면을 보여 준다. */}
          <Route path="/test" element={<AdminRouteGuard />}>
            <Route index element={<Navigate to="/test/tonight" replace />} />
            <Route path="tonight" element={<Tonight />} />
            <Route path="country" element={<Compare key="COUNTRY" page="COUNTRY" />} />
            <Route path="compare" element={<Compare key="COMPARE" page="COMPARE" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
          {/* 주도업종 달력. MOBILE은 같은 주소에서 MOBILE 화면을 그린다(2027-01-02 사용자 결정). */}
          <Route path="/calendar" element={<Navigate to="/calendar/korea" replace />} />
          <Route path="/calendar/korea" element={<Calendar market="KOREA" />} />
          {SNAPSHOT_MARKET_LIST.map(market => <Route key={`calendar-${market.id}`} path={snapshotRoute('/calendar', market.id)} element={<Calendar market={market.id} />} />)}
          {/* 한 국가의 그룹을 겹친 누적 등락률 그래프. PC 전용이다. */}
          <Route path="/trend" element={<Navigate to="/trend/korea" replace />} />
          <Route path="/trend/korea" element={<Trend market="KOREA" />} />
          {SNAPSHOT_MARKET_LIST.map(market => <Route key={`trend-${market.id}`} path={snapshotRoute('/trend', market.id)} element={<Trend market={market.id} />} />)}
          {/* GROUP·STOCK 화면의 주소. 구글에 등록돼 있던 옛 주소 /custom/sector만 새 주소로 이동시킨다(뒤의 ?mode=MINE 같은 값도 유지). 일본은 비공개 화면이라 옛 주소가 없다. */}
          <Route path={GROUP_KOREA} element={<KoreaSheet />} />
          <Route path={STOCK_KOREA} element={<KoreaSheet />} />
          <Route path="/custom/sector" element={<LegacyCustomRedirect />} />
          {/* 일본·미국 화면은 2026-11-16 공개로 바꿨다(사용자 결정). 로그인 여부와 무관하게 누구나 볼 수 있다. */}
          <Route>
            {/* 시장 목록표(markets.ts)에서 만드는 화면들. */}
            {SNAPSHOT_MARKET_LIST.map(market => <Route key={`group-${market.id}`} path={snapshotRoute('/group', market.id)} element={<SnapshotGroup key={market.id} market={market.id} />} />)}
            {SNAPSHOT_MARKET_LIST.map(market => <Route key={`stock-${market.id}`} path={snapshotRoute('/stock', market.id)} element={<SnapshotStock key={market.id} market={market.id} />} />)}
            {SNAPSHOT_MARKET_LIST.map(market => <Route key={`map-${market.id}`} path={snapshotRoute('/map', market.id)} element={<SnapshotMap key={market.id} market={market.id} />} />)}
            {SNAPSHOT_MARKET_LIST.map(market => <Route key={`graph-${market.id}`} path={snapshotRoute('/graph', market.id)} element={<ResponsiveSnapshotGraph market={market.id} />} />)}
            {/* 대만 상장·장외 화면은 없앴다(2026-12-25 사용자 결정). 그 주소는 대만 전체로 보낸다. */}
            {(['/map', '/graph'] as const).flatMap(base => ['twse', 'tpex'].map(listing => <Route key={`${base}-${listing}`} path={`${snapshotRoute(base, 'TAIWAN')}/${listing}`} element={<RedirectKeepingQuery to={snapshotRoute(base, 'TAIWAN')} />} />))}
          </Route>
          {/* Google OAuth 동의 화면에 등록하는 공개 페이지 — 로그인 여부와 무관하게 누구나 볼 수 있다. */}
          {/* 종목 차트 화면(/chart/korea/005930 등) — 지도·제외 종목 팝업에서 종목 차트를 열면 이 화면으로 온다. 누구나 볼 수 있다. */}
          <Route path="/chart/:market/:code" element={<StockChartPage />} />
          {/* CHART 배지 목록에서 나라를 고르면 그 나라의 시가총액 1위 종목 차트로 옮긴다. */}
          <Route path="/chart/:market" element={<ChartTopStockRedirect />} />
          <Route path="/info" element={<Navigate to="/info/guide" replace />} />
          <Route path="/info/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/info/terms" element={<TermsPage />} />
          <Route path="/info/source" element={<SourcePage />} />
          <Route path="/info/contact" element={<ContactPage />} />
          <Route path="/info/guide" element={<GuidePage />} />
          <Route path="/account/profile" element={<ProfilePage />} />
          {/* 관리자 페이지는 /admin 아래에서 회원 명단, 대시보드(차트 모음), 메시지, 배너로 나뉜다. */}
          <Route path="/admin" element={<AdminRouteGuard />}>
            {/* /admin으로 들어오면 방문자 통계로 보낸다(2026-12-04 사용자 지시). */}
            <Route index element={<Navigate to="/admin/stats" replace />} />
            <Route path="member" element={<AdminMemberPage />} />
            <Route path="stats" element={<AdminDashboardPage />} />
            <Route path="message" element={<AdminMessagePage />} />
            <Route path="default" element={<AdminDefaultPage />} />
            <Route path="banner" element={<AdminBannerPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </AdminOnlyMarketGate>
        </Suspense>
        </RoutePageLoadBoundary>
      </LoginGateProvider>
      </MobileGate>
    </BrowserRouter>
  )
}
