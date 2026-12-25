import type { ReactNode } from 'react'
import { PageRefreshButton } from '@/components/NavBarPageActions'
import AnimatedClockLabel from '@/components/AnimatedClockLabel'
import RangeExcludedStocks from '@/components/RangeExcludedStocks'
import { TOOLBAR_SESSION_SLOT_WIDTH } from '@/components/Toolbar'
import ToolbarChip from '@/components/ToolbarChip'
import ToolbarModeText from '@/components/ToolbarModeText'
import ToolbarPinButton from '@/components/ToolbarPinButton'
import { ClockIcon } from '@/components/icons/AppIcons'
import { FONT_BAR_MODE_STATUS } from '@/components/FontStyle'
import { REFRESH_BUTTON_SPIN_MS } from '@/utils/uiFeedback'
import type { MarketScreenData } from '@/markets/marketContract'
import type { marketMenu } from '@/utils/marketMenu'
import { CHART_MARKET_OF } from '@/utils/chartRoute'
import { MapReplayBar, MapReplayButton } from '@/components/MapReplayControl'

// 툴바 내용 — PC와 MOBILE, 화면과 캡처, 모든 시장이 같은 것을 쓴다. 오른쪽(분류 배지)은 있을 때만 그린다.
export default function MarketToolbar({ page, market, menu, right, leadingIcon = null }: {
  page: 'SUMMARY' | 'GRAPH' | 'MAP'
  market: Pick<MarketScreenData, 'id' | 'label' | 'period' | 'session' | 'refresh'>
  menu: ReturnType<typeof marketMenu>
  right: ReactNode | null
  // 하루 재생 버튼 왼쪽에 두는 툴바 아이콘(MAP의 그룹 보기·링크). 툴바 아이콘은 여러 화면에 있는 것일수록 오른쪽에 둔다(2026-12-23 사용자 결정):
  // 돋보기(MAP·CHART·SECTOR·STOCK·회원 관리) > 하루 재생(MAP·GRAPH) > 링크(MAP) > 그룹 보기(MAP). 링크와 그룹 보기는 2026-12-25에 서로 바꿨다.
  leadingIcon?: ReactNode
}) {
  const { id, label, period, session, refresh } = market
  // 하루 재생은 MAP·GRAPH에만 있다. 재생 중에는 시계가 재생 시각을 보여 주고(새로고침 없이), 장 상태 칸은 지금 시각의 것이라 숨긴다.
  const replay = page === 'MAP' || page === 'GRAPH' ? period.replay : null
  const hasReplayButton = replay !== null || ((page === 'MAP' || page === 'GRAPH') && period.isReplayPending)
  const isReplaying = replay?.isOpen ?? false
  const clockIcon = <ClockIcon strokeWidth={2.2} className="h-[15px] w-[15px] shrink-0" aria-hidden />
  // 평소·재생 중 모두 같은 새로고침 버튼 틀로 그려 시계 배지 너비가 바뀌지 않게 한다. 재생 중에는 누를 수 없게만 막는다(2026-12-17 사용자 지시).
  const clock = (
    <ToolbarChip bare tone="text-ui-white">
      <PageRefreshButton
        onRefresh={refresh.run}
        isRefreshing={!isReplaying && refresh.isRunning}
        helpText={isReplaying ? undefined : refresh.help}
        minSpinDurationMs={REFRESH_BUTTON_SPIN_MS}
        className={isReplaying ? 'pointer-events-none' : ''}
      >
        <AnimatedClockLabel snapshotTime={period.clockTime ?? period.snapshotTime} icon={clockIcon} tweenMs={isReplaying ? replay?.stepMs : undefined} />
      </PageRefreshButton>
    </ToolbarChip>
  )
  return (
    <>
      <div className="flex shrink-0 items-center gap-1 whitespace-nowrap">
        <ToolbarModeText page={page} label={label} showChevron menu={menu} />
        <ToolbarChip bare tone={period.isPast ? 'text-[var(--brand)]' : 'text-ui-white'}>{period.picker}</ToolbarChip>
        {period.isPast && (
          <ToolbarChip bare>
            <ToolbarPinButton pinned onUnpin={period.clear} />
          </ToolbarChip>
        )}
        {period.isPast && isReplaying && clock}
        {period.rangeStart !== null && (
          <ToolbarChip bare tone="text-ui-muted">
            <RangeExcludedStocks excludedStocks={period.excludedStocks} chartMarket={CHART_MARKET_OF[id]} />
          </ToolbarChip>
        )}
        {!period.isPast && (
          <>
            {clock}
            {!isReplaying && <span className="flex shrink-0" style={{ width: TOOLBAR_SESSION_SLOT_WIDTH }}>{session}</span>}
          </>
        )}
      </div>
      {replay?.isOpen && <MapReplayBar replay={replay} />}
      {/* 하루 재생 버튼은 돋보기 옆(오른쪽 묶음 바로 앞)에 둔다. 펼친 막대는 시계 옆에서 시작해 이 버튼 바로 앞까지 늘어난다(2026-12-17 사용자 시험 요청). */}
      {/* 재생 버튼은 공유 이미지에 담지 않는다(2026-12-19 사용자 요청). */}
      {(hasReplayButton || leadingIcon) && <div data-capture-ignore className="ml-auto flex shrink-0 items-center">{leadingIcon}{hasReplayButton && <MapReplayButton replay={replay} />}</div>}
      {/* 분류 배지는 화면에서 숨겨 폭이 0이다. 캡처 복제본은 화면 폭을 그대로 옮기므로 이 칸은 내용 폭으로 다시 잰다(data-capture-fit). */}
      {right !== null && <div data-capture-fit className={`${FONT_BAR_MODE_STATUS} flex min-w-0 items-center justify-end text-ui-muted`}>{right}</div>}
    </>
  )
}
