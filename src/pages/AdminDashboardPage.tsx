import ScrollArea from '@/components/ScrollArea'
import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { adminMenu } from '@/utils/marketMenu'
import { useQuery } from '@tanstack/react-query'
import { getAdminAccessFrequency, getAdminBotVisits, getAdminDailyAccess, getAdminSignups, getAdminVisitorDevices, getAdminVisitorSources, getAdminVisitors } from '@/api/adminMembers'
import { getAdminDashboardMetrics } from '@/api/adminDashboard'
import DailyAccessChart from '@/components/DailyAccessChart'
import FrameBadge from '@/components/FrameBadge'
import HorizontalBarsChart from '@/components/HorizontalBarsChart'
import DonutChart from '@/components/DonutChart'
import BotDailyChart, { BotDayReadout, BotLegend } from '@/components/BotDailyChart'
import { BOT_GROUPS, botDays, type BotDay, type BotGroupKey } from '@/utils/botGroups'
import NavBar from '@/components/NavBar'
import NavBarPageActions from '@/components/NavBarPageActions'
import NavSubBar from '@/components/NavSubBar'
import ScreenshotModal from '@/components/ScreenshotModal'
import SettingsPanel, { SettingsPanelGroup } from '@/components/SettingsPanel'
import SettingsSegmentedControl from '@/components/SettingsSegmentedControl'
import Toolbar from '@/components/Toolbar'
import StackedDailyChart, { StackedDailyLegend, type StackedDailyPart, type StackedDailyRow } from '@/components/StackedDailyChart'
import ToolbarModeText from '@/components/ToolbarModeText'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import { useNativeFullscreen } from '@/hooks/useNativeFullscreen'
import { useSession } from '@/hooks/useSession'
import { useSettingsPanelSide } from '@/hooks/useSettingsPanelSide'
import { copyDataUrlToClipboard, screenshotElementToClipboard } from '@/utils/screenshotToClipboard'
import { isAdminSession } from '@/utils/adminAccess'
import { formatCount } from '@/utils/formatCount'
import { isVisitIgnored, setVisitIgnored } from '@/utils/visitIgnore'

// 모든 차트가 같이 쓰는 기간(일) — 서버의 일별 접속 조회 한도(90일)를 넘지 않는다. 접속 빈도만 최근 30일로 고정이다.
// 90일은 2026-12-04 사용자 지시로 뺐다.
const PERIOD_OPTIONS = [7, 14, 30] as const
type Period = (typeof PERIOD_OPTIONS)[number]
const DASHBOARD_CARD_MIN_HEIGHT = 280
const DASHBOARD_GRID_GAP = 12
// 접속 빈도 구간의 막대 색 — 자주 올수록 진한 청록이고, 한 번도 안 온 회원은 흐린 회색이다.
const VISITOR_SOURCE_LABELS = { DIRECT: '주소 입력', GOOGLE: '구글', NAVER: '네이버', OTHER: '기타' } as const
const VISITOR_SOURCE_ORDER = ['DIRECT', 'GOOGLE', 'NAVER', 'OTHER']
const DASHBOARD_PAGE_ORDER = ['MAP', 'GRAPH', 'HOME', 'SECTOR', 'STOCK', 'CHART']
const DASHBOARD_PAGE_LABELS: Record<string, string> = { HOME: 'SUMMARY', MAP: 'MAP', GRAPH: 'GRAPH', SECTOR: 'SECTOR', STOCK: 'STOCK', CHART: 'CHART' }
// CUSTOM은 SECTOR·STOCK을 따로 세기 전(2026-12-04 이전) 기록이다. 둘로 나눌 수 없어 많이 본 화면·화면 속도 칸에서 뺀다
// (2026-12-06 사용자 결정, 저장된 기록은 그대로 두고 화면에서만 뺀다. 14일 기간이 지나면 서버 응답에서도 저절로 빠진다).
const shownPages = <T extends { page: string }>(pages: T[]) => pages.filter(row => row.page !== 'CUSTOM')
const FREQUENCY_BAR_CLASSES = ['bg-ui-muted', 'bg-[var(--brand)]/35', 'bg-[var(--brand)]/50', 'bg-[var(--brand)]/85', 'bg-[var(--brand)]']

// 관리자 전용 대시보드 — 회원 명단(/admin/member)과 떨어뜨려 회원 이용 현황을 작은 차트 여러 개로 모아 본다(서머리 화면의 틀처럼 한 칸에 차트 하나).
// 화면에서 숨기는 것과 별개로 서버도 /api/admin/** 을 ADMIN만 허용한다. 관리자가 아니면 안내 문구만 보여 준다.
export default function AdminDashboardPage() {
  const { data: session, isLoading } = useSession()
  const isAdmin = isAdminSession(session)
  const { isNativeFullscreen, handleToggleNativeFullscreen } = useNativeFullscreen()
  const [isShareOpen, setIsShareOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useLocalPersistedState('settingsPanel.open', true)
  const { isOnLeft: isSettingsOnLeft, toggleSide: toggleSettingsSide } = useSettingsPanelSide()
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copying' | 'copied' | 'error'>('idle')
  // 고른 기간은 이 브라우저에 기억한다(2026-12-04 사용자 지시). 예전에 저장된 값이 지금 선택지에 없으면 14일로 본다.
  const [storedPeriod, setPeriod] = useLocalPersistedState<number>('admin.stats.period', 14)
  const period: Period = (PERIOD_OPTIONS as readonly number[]).includes(storedPeriod) ? (storedPeriod as Period) : 14
  // 총 방문자 칸에서 회원·비회원 중 한쪽만 볼 때 고른 쪽. 제목 배지를 누르거나 새로고침하면 합친 그래프로 돌아온다.
  const [visitorPart, setVisitorPart] = useState<StackedDailyPart | null>(null)
  const [visitIgnored, setVisitIgnoredState] = useState(isVisitIgnored)
  const screenshotRef = useRef<HTMLDivElement>(null)
  const dashboardGridRef = useRef<HTMLDivElement>(null)
  const [dashboardRowSize, setDashboardRowSize] = useState({ count: 1, height: DASHBOARD_CARD_MIN_HEIGHT })

  useLayoutEffect(() => {
    const grid = dashboardGridRef.current
    if (!grid) return
    const updateRows = () => {
      const availableHeight = grid.clientHeight
      const count = Math.max(1, Math.floor((availableHeight + DASHBOARD_GRID_GAP) / (DASHBOARD_CARD_MIN_HEIGHT + DASHBOARD_GRID_GAP)))
      const height = Math.max(DASHBOARD_CARD_MIN_HEIGHT, (availableHeight - DASHBOARD_GRID_GAP * (count - 1)) / count)
      setDashboardRowSize(previous => previous.count === count && previous.height === height ? previous : { count, height })
    }
    const observer = new ResizeObserver(updateRows)
    observer.observe(grid)
    updateRows()
    return () => observer.disconnect()
  }, [isAdmin, isLoading])
  const dailyAccess = useQuery({
    queryKey: ['admin-member-daily-access', session?.userId, period],
    queryFn: ({ signal }) => getAdminDailyAccess(period, signal),
    enabled: isAdmin,
    staleTime: 30_000,
    retry: false,
  })

  const signups = useQuery({
    queryKey: ['admin-member-signups', session?.userId, period],
    queryFn: ({ signal }) => getAdminSignups(period, signal),
    enabled: isAdmin,
    staleTime: 30_000,
    retry: false,
  })
  const visitors = useQuery({
    queryKey: ['admin-member-visitors', session?.userId, period],
    queryFn: ({ signal }) => getAdminVisitors(period, signal),
    enabled: isAdmin,
    staleTime: 30_000,
    retry: false,
  })
  // 방문자를 세기 시작한 날부터만 합친다 — 그 전 날의 가입까지 더하면 전환율이 부풀려진다.
  const countedDays = (visitors.data ?? []).filter(row => row.visitors > 0)
  const totalVisitors = countedDays.reduce((sum, row) => sum + row.visitors, 0)
  const totalJoined = countedDays.reduce((sum, row) => sum + row.joined, 0)
  const botVisits = useQuery({
    queryKey: ['admin-member-bot-visits', session?.userId, period],
    queryFn: ({ signal }) => getAdminBotVisits(period, signal),
    enabled: isAdmin,
    staleTime: 30_000,
    retry: false,
  })
  const visitorSources = useQuery({
    queryKey: ['admin-member-visitor-sources', session?.userId, period],
    queryFn: ({ signal }) => getAdminVisitorSources(period, signal),
    enabled: isAdmin,
    staleTime: 30_000,
    retry: false,
  })
  const visitorDevices = useQuery({
    queryKey: ['admin-member-visitor-devices', session?.userId, period],
    queryFn: ({ signal }) => getAdminVisitorDevices(period, signal),
    enabled: isAdmin,
    staleTime: 30_000,
    retry: false,
  })
  const accessFrequency = useQuery({
    queryKey: ['admin-member-access-frequency', session?.userId],
    queryFn: ({ signal }) => getAdminAccessFrequency(signal),
    enabled: isAdmin,
    staleTime: 30_000,
    retry: false,
  })
  const dashboardMetrics = useQuery({
    queryKey: ['admin-dashboard-metrics', session?.userId, period],
    queryFn: ({ signal }) => getAdminDashboardMetrics(period, signal),
    enabled: isAdmin,
    staleTime: 30_000,
    retry: false,
  })
  const handleCopy = async (previewSrc?: string | null) => {
    if (!previewSrc && !screenshotRef.current) return
    setCopyStatus('copying')
    try {
      if (previewSrc) await copyDataUrlToClipboard(previewSrc)
      else if (screenshotRef.current) await screenshotElementToClipboard(screenshotRef.current)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('error')
    } finally {
      setTimeout(() => setCopyStatus('idle'), 2000)
    }
  }
  const copyLabel = copyStatus === 'copying' ? 'Copying' : copyStatus === 'copied' ? 'Copied' : copyStatus === 'error' ? 'Failed' : 'Copy'

  return (
    <div className="flex h-screen select-none flex-col overflow-hidden bg-ui-background">
      <NavBar />
      <NavSubBar
        actions={
          <NavBarPageActions
            isNativeFullscreen={isNativeFullscreen}
            onToggleFullscreen={handleToggleNativeFullscreen}
            onToggleSettings={() => setIsSettingsOpen(previous => !previous)}
            isSettingsOpen={isSettingsOpen}
            onOpenShare={() => setIsShareOpen(true)}
            isScreenshotOpen={isShareOpen}
          />
        }
      />
      <div className="flex min-h-0 flex-1">
        <div className="main-settings-row relative z-10 flex min-h-0 min-w-0 flex-1 overflow-hidden bg-ui-background text-ui-white">
          <div ref={screenshotRef} data-main-area className="relative mt-[4px] flex min-h-0 min-w-0 flex-1 flex-col bg-ui-background text-ui-white">
            {isLoading ? (
              <p role="status" className="m-auto text-base text-ui-text">관리자 권한을 확인하는 중입니다.</p>
            ) : !isAdmin ? (
              <p className="m-auto text-center text-base text-ui-text">관리자 전용 페이지입니다.</p>
            ) : (
              <section aria-label="회원 대시보드" className="flex min-h-0 flex-1 w-full flex-col text-sm">
                <Toolbar>
                  <ToolbarModeText page="ADMIN" label="STATS" showChevron menu={adminMenu('STATS')} />
                </Toolbar>
                <ScrollArea
                  overlay
                  viewportRef={dashboardGridRef}
                  scrollLabel="회원 대시보드"
                  className="min-h-0 flex-1"
                  contentClassName="grid auto-rows-[280px] grid-cols-[repeat(auto-fill,minmax(380px,1fr))] gap-3"
                  contentStyle={{ gridTemplateRows: `repeat(${dashboardRowSize.count}, ${dashboardRowSize.height}px)` }}
                >
                  {/* 칸 순서는 묶음별이다 — 방문자(총 방문자·유입 경로·PC·MOBILE·많이 본 화면) → 회원(가입·접속 회원 수·접속 빈도·첫 분류·7일 재방문) → 점검(봇 접속·화면 속도·오류). 2026-12-06 사용자 결정. */}
                  <ChartFrame title="총 방문자" onShowAll={() => setVisitorPart(null)} headerContent={<StackedDailyLegend only={visitorPart} onSelect={setVisitorPart} />}>
                    {visitors.isError || dailyAccess.isError ? (
                      <DashboardMetricError />
                    ) : visitors.data && dailyAccess.data ? (
                      <StackedDailyChart rows={totalVisitorRows(visitors.data, dailyAccess.data)} showLegend={false} only={visitorPart} />
                    ) : (
                      <p role="status" className="m-0 text-sm text-ui-text">불러오는 중입니다.</p>
                    )}
                  </ChartFrame>
                  {/* 예전 "방문자 수"(비회원만) 칸은 총 방문자와 거의 같아 합쳤다(2026-12-04). 비회원 수는 총 방문자 막대의 아랫부분이다. */}
                  <ChartFrame title="유입 경로" note="비회원이 들어온 곳">
                    {visitorSources.isError ? (
                      <DashboardMetricError />
                    ) : visitorSources.data ? (
                      <HorizontalBarsChart
                        ariaLabel="유입 경로 분포"
                        rows={[...visitorSources.data].sort((a, b) => VISITOR_SOURCE_ORDER.indexOf(a.source) - VISITOR_SOURCE_ORDER.indexOf(b.source)).map(row => ({
                          key: row.source,
                          label: VISITOR_SOURCE_LABELS[row.source],
                          count: row.visitors,
                          barClass: 'bg-[var(--brand)]',
                          textClass: 'text-ui-text',
                        }))}
                      />
                    ) : (
                      <p role="status" className="m-0 text-sm text-ui-text">불러오는 중입니다.</p>
                    )}
                  </ChartFrame>
                  <ChartFrame title="PC·MOBILE" note="비회원이 본 화면 종류">
                    {visitorDevices.isError ? (
                      <DashboardMetricError />
                    ) : visitorDevices.data ? (
                      visitorDevices.data.some(row => row.visitors > 0) ? (
                        <DonutChart
                          ariaLabel="PC·MOBILE 분포"
                          totalLabel="비회원"
                          slices={visitorDevices.data.map(row => ({
                            key: row.device,
                            label: row.device,
                            count: row.visitors,
                            color: row.device === 'MOBILE' ? 'var(--brand-surface)' : 'var(--brand)',
                          }))}
                        />
                      ) : (
                        <p className="m-auto text-sm text-ui-muted">12/04부터 모으는 중입니다.</p>
                      )
                    ) : (
                      <DashboardMetricLoading />
                    )}
                  </ChartFrame>
                  <ChartFrame title="많이 본 화면" note="화면별 열린 횟수">
                    {dashboardMetrics.isError ? (
                      <DashboardMetricError />
                    ) : dashboardMetrics.data ? (
                      shownPages(dashboardMetrics.data.pages).some(row => row.pageLoads > 0) ? (
                        <HorizontalBarsChart
                          ariaLabel="화면별 열림 수"
                          // 순서는 좌측 메뉴 순서(화면 속도·오류 표와 같다, 2026-12-06 사용자 결정). 많고 적음은 막대 길이로 본다.
                          rows={shownPages(dashboardMetrics.data.pages).sort((a, b) => DASHBOARD_PAGE_ORDER.indexOf(a.page) - DASHBOARD_PAGE_ORDER.indexOf(b.page)).map(row => ({
                            key: row.page,
                            label: DASHBOARD_PAGE_LABELS[row.page] ?? row.page,
                            count: row.pageLoads,
                            barClass: 'bg-[var(--brand)]',
                            textClass: 'text-ui-text',
                          }))}
                        />
                      ) : (
                        <p className="m-auto text-sm text-ui-muted">화면 열림을 모으는 중입니다.</p>
                      )
                    ) : (
                      <DashboardMetricLoading />
                    )}
                  </ChartFrame>
                  {/* 신규 가입·가입 전환율·누적 회원 수를 한 칸으로 합쳤다 — 회원이 적은 동안 세 칸이 거의 비어 있어서(2026-12-04 사용자 지시). */}
                  <ChartFrame title="회원 가입" note="가입률·누적 회원">
                    {visitors.isError || signups.isError ? (
                      <DashboardMetricError />
                    ) : visitors.data && signups.data ? (
                      // 방문자는 날마다 새로 세므로 기간 합은 사람 수가 아니라 방문 횟수다.
                      <div className="flex w-full flex-col items-center gap-2 self-center">
                        <span className="text-5xl font-bold leading-none tabular-nums text-ui-white">{totalVisitors === 0 ? '—' : `${((totalJoined / totalVisitors) * 100).toFixed(1)}%`}</span>
                        <span className="text-xs font-medium text-ui-white">방문 {formatCount(totalVisitors)}회 중 {formatCount(totalJoined)}명 가입</span>
                        <span className="text-xs text-ui-muted">누적 회원 {formatCount(signups.data.at(-1)?.total ?? 0)}명</span>
                      </div>
                    ) : (
                      <DashboardMetricLoading />
                    )}
                  </ChartFrame>
                  <ChartFrame
                    title="접속 회원 수"
                    note="하루 한 번 이상 들어온 회원"
                  >
                    {dailyAccess.isError ? (
                      <DashboardMetricError />
                    ) : dailyAccess.data ? (
                      <DailyAccessChart rows={dailyAccess.data} />
                    ) : (
                      <p role="status" className="m-0 text-sm text-ui-text">불러오는 중입니다.</p>
                    )}
                  </ChartFrame>
                  <ChartFrame title="접속 빈도" note="최근 30일 동안 들어온 날 수별 회원 수">
                    {accessFrequency.isError ? (
                      <DashboardMetricError />
                    ) : accessFrequency.data ? (
                      <HorizontalBarsChart
                        ariaLabel="접속 빈도 분포"
                        rows={accessFrequency.data.map((row, index) => ({
                          key: row.label,
                          label: row.label,
                          count: row.members,
                          barClass: FREQUENCY_BAR_CLASSES[index] ?? 'bg-[var(--brand)]',
                          textClass: 'text-ui-text',
                        }))}
                      />
                    ) : (
                      <p role="status" className="m-0 text-sm text-ui-text">불러오는 중입니다.</p>
                    )}
                  </ChartFrame>
                  <ChartFrame title="첫 분류 완료율" note="가입 7일 안에 종목을 분류한 회원 비율">
                    {dashboardMetrics.isError ? <DashboardMetricError /> : dashboardMetrics.data ? (
                      <RateMetric numerator={dashboardMetrics.data.classifiedMembers} denominator={dashboardMetrics.data.classificationEligibleMembers} emptyText="관찰 가능한 가입자가 없습니다." />
                    ) : <DashboardMetricLoading />}
                  </ChartFrame>
                  <ChartFrame title="7일 재방문율" note="가입 7일 안에 다시 들어온 회원 비율">
                    {dashboardMetrics.isError ? <DashboardMetricError /> : dashboardMetrics.data ? (
                      <RateMetric numerator={dashboardMetrics.data.returningMembers} denominator={dashboardMetrics.data.revisitEligibleMembers} emptyText="7일 접속 기록이 쌓이는 중입니다." />
                    ) : <DashboardMetricLoading />}
                  </ChartFrame>
                  {/* headless도 로봇이라 칸 이름은 "봇 접속" 하나로 쓴다(2026-12-06 사용자 결정, 예전 "로봇·자동 접속"). 막대는 로봇 회사별로 쌓는다. */}
                  <BotVisitsFrame query={botVisits} />
                  {/* 화면별 표시 시간·오류 줄은 뺐다 — 표시 시간은 실제로 느끼는 속도가 아니고, 오류는 내용 없이 수만 남아 쓸모가 적다(2026-12-06 사용자 결정).
                      캡처 시간만 남긴다. 스크린샷 = 캡처 창에서 이미지를 만든 것(PC_CAPTURE, MAP의 MOBILE 판 포함), 텔레그램 전송용 = 렌더러가 텔레그램용 지도를 찍은 것(MAP_MOBILE_CAPTURE).
                      줄 이름은 예전 SCREENSHOT PC·MOBILE. 2026-12-06 기록 위치를 바로잡기 전 기록은 둘이 섞여 있다.
                      화면별 수치는 서버가 계속 쌓으므로 다시 보일 수 있다. */}
                  <ChartFrame title="캡처 시간" note="캡처 이미지를 만든 평균 시간·횟수">
                    {dashboardMetrics.isError ? <DashboardMetricError /> : dashboardMetrics.data ? (
                      <div className="mx-auto w-full max-w-[300px] self-center px-1">
                        <div className="grid grid-cols-3 gap-x-3 border-b border-ui-border pb-1 text-[10px] text-ui-muted"><span>캡처</span><span className="text-center">평균 시간</span><span className="text-right">캡처 횟수</span></div>
                        <div className="grid grid-cols-3 items-center gap-x-3 border-b border-ui-border/50 py-1.5 text-xs text-ui-text">
                          <span>스크린샷</span>
                          <span className="text-center tabular-nums">{dashboardMetrics.data.pcCaptures ? `${dashboardMetrics.data.averagePcCaptureMs} ms` : '—'}</span>
                          <span className="text-right tabular-nums">{dashboardMetrics.data.pcCaptures ? `${formatCount(dashboardMetrics.data.pcCaptures)}회` : '기록 대기'}</span>
                        </div>
                        <div className="grid grid-cols-3 items-center gap-x-3 border-b border-ui-border/50 py-1.5 text-xs text-ui-text">
                          <span>텔레그램 전송용</span>
                          <span className="text-center tabular-nums">{dashboardMetrics.data.mobileCaptures ? `${dashboardMetrics.data.averageMobileCaptureMs} ms` : '—'}</span>
                          <span className="text-right tabular-nums">{dashboardMetrics.data.mobileCaptures ? `${formatCount(dashboardMetrics.data.mobileCaptures)}회` : '기록 대기'}</span>
                        </div>
                      </div>
                    ) : <DashboardMetricLoading />}
                  </ChartFrame>
                </ScrollArea>
              </section>
            )}
            <DisclaimerFooter />
          </div>
          {isAdmin && (
            <div className={`flex shrink-0 pt-[4px] ${isSettingsOnLeft ? 'order-first' : ''}`}>
              <SettingsPanel
                pageLabel="Dashboard"
                showPreferenceActions={false}
                isOpen={isSettingsOpen}
                onOpenChange={setIsSettingsOpen}
                isOnLeft={isSettingsOnLeft}
                onToggleSide={toggleSettingsSide}
                sectionOrder={['adminManage']}
                sectionIconOverrides={{ adminManage: 'dashboard' }}
                sectionLabelOverrides={{ adminManage: '대시보드' }}
              >
                <SettingsPanelGroup section="adminManage">
                  <div className="settings-plain-content">
                    <div className="settings-ops-item h-[180px] text-sm">
                      <div className="settings-custom-control">
                        <h2 className="settings-plain-title m-0 text-[15px] font-medium leading-[22px] text-ui-white">기간</h2>
                        <p className="settings-description m-0 mt-1 max-w-full text-xs font-medium text-ui-muted">차트 기간, 접속 빈도는 30일 고정</p>
                        <SettingsSegmentedControl label="기간" options={PERIOD_OPTIONS.map(option => ({ value: option, label: `${option}일` }))} value={period} onChange={setPeriod} />
                      </div>
                    </div>
                    <div className="settings-ops-item h-[180px] text-sm">
                      <div className="settings-custom-control">
                        <h2 className="settings-plain-title m-0 text-[15px] font-medium leading-[22px] text-ui-white">이 브라우저 방문</h2>
                        <p className="settings-description m-0 mt-1 max-w-full text-xs font-medium text-ui-muted">로그아웃 상태에서도 방문자 수에서 제외</p>
                        <SettingsSegmentedControl
                          label="이 브라우저 방문"
                          options={[{ value: false, label: '포함' }, { value: true, label: '제외' }]}
                          value={visitIgnored}
                          onChange={value => {
                            setVisitIgnored(value)
                            setVisitIgnoredState(value)
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </SettingsPanelGroup>
              </SettingsPanel>
            </div>
          )}
        </div>
      </div>
      {isShareOpen && (
        <ScreenshotModal
          onClose={() => setIsShareOpen(false)}
          onCopy={handleCopy}
          copyLabel={copyLabel}
          isCopying={copyStatus === 'copying'}
          screenshotTarget={screenshotRef.current}
        />
      )}
    </div>
  )
}

// 날짜별 비회원 방문자 수와 그날 접속한 회원 수를 한 줄로 묶는다. 같은 사람이 같은 날 비회원으로 들어왔다가 로그인하면 두 번 센다.
function totalVisitorRows(visitors: { date: string; visitors: number }[], members: { date: string; members: number }[]): StackedDailyRow[] {
  const memberCounts = new Map(members.map(row => [row.date, row.members]))
  return visitors.map(row => ({ date: row.date, guests: row.visitors, members: memberCounts.get(row.date) ?? 0 }))
}

// 차트 한 칸 — 제목 배지 오른쪽에 짧은 설명을 두고, 아래에는 차트를 둔다.
// 봇 접속 칸 — 범례는 기간 안에 있었던 묶음만, 막대에 마우스를 올리면 칸 오른쪽 위에 그날의 회사별 숫자를 적는다(2026-12-06 사용자 지시).
function BotVisitsFrame({ query }: { query: { isError: boolean; data?: { byDay: { date: string; visits: number; headless: number }[]; byDayName: { date: string; name: string; visits: number }[] } } }) {
  const [hovered, setHovered] = useState<BotDay | null>(null)
  const [selected, setSelected] = useState<BotGroupKey | null>(null)
  const legendRef = useRef<HTMLDivElement>(null)
  const readoutRef = useRef<HTMLDivElement>(null)
  const days = query.data ? botDays(query.data.byDay, query.data.byDayName) : []
  const present = BOT_GROUPS.filter(group => days.some(day => (day.counts[group.key] ?? 0) > 0)).map(group => group.key)
  // 기간을 바꿔 고른 회사가 범례에 없으면 합친 그래프로 보인다.
  const only = selected !== null && present.includes(selected) ? selected : null
  // 범례와 그날 숫자는 칸이 넓으면 같이 보이고, 둘이 겹칠 만큼 좁을 때만 마우스를 올린 동안 범례를 숨긴다(2026-12-06 사용자 지시).
  // 범례를 먼저 보인 상태로 되돌린 뒤 재서 정한다(화면 그리기 전에 처리해 깜빡이지 않는다).
  useLayoutEffect(() => {
    const legend = legendRef.current
    const readout = readoutRef.current
    if (!legend || !readout) return
    legend.style.display = ''
    if (!hovered) return
    const readoutBox = readout.getBoundingClientRect()
    if (readoutBox.width > 0 && legend.getBoundingClientRect().right + 8 > readoutBox.left) legend.style.display = 'none'
  }, [hovered])
  return (
    <ChartFrame
      title="봇 접속"
      onShowAll={() => setSelected(null)}
      headerContent={<div ref={legendRef}><BotLegend keys={present} only={only} onSelect={setSelected} /></div>}
      actions={<div ref={readoutRef}><BotDayReadout day={hovered} /></div>}
    >
      {query.isError ? (
        <DashboardMetricError />
      ) : query.data ? (
        <BotDailyChart days={days} onHover={setHovered} only={only} />
      ) : (
        <p role="status" className="m-0 text-sm text-ui-text">불러오는 중입니다.</p>
      )}
    </ChartFrame>
  )
}

// onShowAll을 주면 제목 배지가 버튼이 되어, 범례로 하나만 보던 그래프를 합친 그래프로 되돌린다(2026-12-16 사용자 결정).
function ChartFrame({ title, note, headerContent, actions, onShowAll, children }: { title: string; note?: string; onShowAll?: () => void; headerContent?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex min-h-0 flex-col border border-ui-border p-[7px]">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {onShowAll ? (
            <button type="button" aria-label={`${title} 합쳐 보기`} onClick={onShowAll} className="flex shrink-0 cursor-pointer border-0 bg-transparent p-0 text-left">
              <FrameBadge>{title}</FrameBadge>
            </button>
          ) : (
            <FrameBadge>{title}</FrameBadge>
          )}
          {headerContent}
          {note && <p className="m-0 min-w-0 truncate text-xs font-medium leading-tight text-ui-white">{note}</p>}
        </div>
        {actions}
      </div>
      <div className="mt-3 flex min-h-0 flex-1 items-end">{children}</div>
    </section>
  )
}

function DashboardMetricError() {
  return <p role="alert" className="m-auto text-sm text-ui-text">불러오지 못했습니다.</p>
}

function DashboardMetricLoading() {
  return <p role="status" className="m-auto text-sm text-ui-text">불러오는 중입니다.</p>
}

function RateMetric({ numerator, denominator, emptyText }: { numerator: number; denominator: number; emptyText: string }) {
  if (!denominator) return <p className="m-auto text-sm text-ui-muted">{emptyText}</p>
  return (
    <div className="flex w-full flex-col items-center gap-3 self-center">
      <span className="text-5xl font-bold leading-none tabular-nums text-ui-white">{((numerator / denominator) * 100).toFixed(1)}%</span>
      <span className="text-xs font-medium text-ui-white">{formatCount(numerator)}명 / {formatCount(denominator)}명</span>
      <div className="h-2 w-4/5 overflow-hidden rounded-full bg-ui-control" role="img" aria-label={`${((numerator / denominator) * 100).toFixed(1)}퍼센트`}>
        <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (numerator / denominator) * 100)}%` }} />
      </div>
    </div>
  )
}
