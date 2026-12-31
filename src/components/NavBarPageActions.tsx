import { TOOLBAR_ICON_IDLE_CLASS } from '@/components/toolbarIconButton'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ScreenshotIcon, MaximizeIcon, MinimizeIcon, RefreshIcon, SettingsIcon } from '@/components/icons/AppIcons'
import { BRAND_HOVER_CLASS } from '@/components/toolbarIconButton'
import { useNativeFullscreen } from '@/hooks/useNativeFullscreen'
import { useOffHoverMute } from '@/hooks/useOffHoverMute'

interface Props {
  // 설정 창이 없는 화면(CHART 등)은 둘 다 넘기지 않는다 — 그러면 설정 버튼도 그리지 않는다.
  onToggleSettings?: () => void
  isSettingsOpen?: boolean
  // 스크린샷으로 찍을 화면이 없는 페이지(정보 글 페이지 등)는 둘 다 넘기지 않는다 — 그러면 스크린샷 버튼도 그리지 않는다.
  onOpenShare?: () => void
  isScreenshotOpen?: boolean
  // 설정창(정보 패널) 좌우 이동 — 전체화면과 설정 버튼 사이에 둔다.
  isSettingsOnLeft?: boolean
  onToggleSettingsSide?: () => void
  settingsPanelName?: string
}

const BUTTON_BASE_CLASS =
  `flex h-7 items-center justify-center border-0 outline-none ${BRAND_HOVER_CLASS} focus-visible:text-[var(--accent)]`
// 아이콘만 있는 버튼의 회색 채움 — 시간 글자가 붙은 새로고침 버튼은 채우지 않는다.
// 아이콘만 있는 버튼은 평소·마우스를 올릴 때·켜져 있을 때 모두 틀 없이 아이콘만 보인다(켜진 상태는 아이콘 색과 안쪽 채움으로 알린다).
// 메뉴 줄 자체를 아이콘 높이(28px)에 맞춰 잡으므로 아이콘에는 별도 세로 보정을 넣지 않는다.
const ICON_FRAME_CLASS = 'bg-transparent'
// 세 아이콘 모두 20px로 그린다(눈에 보이는 크기가 같도록 스크린샷 아이콘은 그림 격자를 안쪽에 맞춰 두었다). 선 값은 화면 굵기가 약 1.35px가 되게 준다 — 설정창 저장·되돌리기와 같다.
// 폭 28px — 18px 아이콘 사이가 10px이고 설정창 저장·되돌리기 아이콘과 크기·간격이 같다. 묶음의 간격은 NavSubBar가 0으로 둔다.
const BUTTON_CLASS = `${BUTTON_BASE_CLASS} w-7`
// 시각 칩(시계 + 시각 글자) 하나가 새로고침 버튼이다 — 호버 면(var(--ui-control))이 칩 전체에 깔린다.
const CELL_TIME_CLASS = 'toolbar-badge-control flex h-6 shrink-0 items-center gap-1.5 bg-transparent px-1.5 text-inherit transition-colors hover:bg-[var(--ui-control)]'
// 켜진 상태의 아이콘은 선 색(청록)을 35% 투명하게 안쪽에 채운다.
export const FILLED_ICON_CLASS = 'fill-current/35'

// 스냅샷 수집 주기 안내 — 새로고침 버튼에 커서를 올리거나 포커스하면 보여준다.
export const SNAPSHOT_REFRESH_HELP = '5분마다 갱신됩니다.\n시세는 약 1분 지연됩니다.'

// 툴바 시각 칩(시계 + 시각 글자) 하나가 새로고침 버튼이다 — 상단 영역에는 새로고침 아이콘을 두지 않는다.
// helpText를 주면 버튼에 data-hint로 달려, 커서를 올리거나 키보드로 오면 공용 툴팁(HoverHintLayer)이 뜬다.
// 누르면 새로고침만 실행한다.
export function PageRefreshButton({
  onRefresh,
  isRefreshing,
  className = '',
  helpText,
  children,
  minSpinDurationMs = 0,
}: {
  onRefresh: () => void | Promise<unknown>
  isRefreshing: boolean
  className?: string
  helpText?: string
  children: ReactNode
  minSpinDurationMs?: number
}) {
  const [isSpinFeedbackActive, setIsSpinFeedbackActive] = useState(false)
  const spinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const showRefreshing = isRefreshing || isSpinFeedbackActive

  useEffect(() => () => {
    if (spinTimerRef.current !== null) clearTimeout(spinTimerRef.current)
  }, [])

  const handleRefresh = () => {
    if (showRefreshing) return
    // 데이터 요청은 즉시 실행하고, 회전 피드백만 최소 시간 동안 유지한다.
    if (minSpinDurationMs > 0) {
      setIsSpinFeedbackActive(true)
      spinTimerRef.current = setTimeout(() => {
        spinTimerRef.current = null
        setIsSpinFeedbackActive(false)
      }, minSpinDurationMs)
    }
    void onRefresh()
  }

  // disabled를 쓰지 않는다 — 비활성 버튼은 브라우저가 마우스 이벤트를 주지 않아 설명창이 안 사라질 수 있고,
  // 비활성 기본 스타일이 색을 덮는다. 대신 갱신 중에는 클릭만 무시하고 강조 색과 회전으로 상태를 보여준다.
  // 평소에는 시계·시각 글자가 보이고, 갱신하는 동안에만 글자 자리(칩 한가운데)에 청록 새로고침 아이콘이 돈다.
  // 예전에는 커서를 올리거나 포커스가 오면 아이콘을 미리 보였는데, 폰에서 누른 뒤 "올린 상태"가 남아 회전이 끝나도 시각으로 돌아오지 않아
  // PC·MOBILE 모두 뺐다(2026-11-27 사용자 결정). 누를 수 있다는 안내는 마우스를 올리면 뜨는 설명(data-hint)이 맡는다.
  // 자리를 글자가 계속 차지(invisible)해서 칩 폭은 변하지 않는다.
  return (
    <button
      type="button"
      aria-label="스냅샷 새로고침"
      aria-busy={showRefreshing}
      data-hint={helpText}
      className={`${CELL_TIME_CLASS} relative cursor-pointer border-0 outline-none focus-visible:bg-[var(--ui-control)] ${showRefreshing ? 'cursor-default' : ''} nav-refresh-button ${className}`}
      onClick={handleRefresh}
    >
      <span aria-hidden={showRefreshing || undefined} className={`flex items-center gap-1 ${showRefreshing ? 'invisible' : ''}`}>{children}</span>
      <span aria-hidden="true" className={`absolute inset-0 flex items-center justify-center text-[var(--brand)] ${showRefreshing ? '' : 'invisible'}`}>
        <RefreshIcon aria-hidden="true" strokeWidth={2.2} className={`h-[15px] w-[15px] shrink-0 ${showRefreshing ? 'animate-spin' : ''}`} />
      </span>
    </button>
  )
}

// NavSubBar 우측에 들어가는 공용 액션 버튼 — 모든 PC 화면이 전부 동일하게 쓴다.
// 설정 토글/공유 열기는 페이지마다 다른 상태에 붙어있어 콜백으로 받는다. 전체화면은 브라우저 상태 하나라 여기서 바로 읽는다.
export default function NavBarPageActions({
  onToggleSettings,
  isSettingsOpen = false,
  onOpenShare,
  isScreenshotOpen = false,
  isSettingsOnLeft = false,
  onToggleSettingsSide,
  settingsPanelName = '설정창',
}: Props) {
  const settingsHoverMute = useOffHoverMute(isSettingsOpen)
  const { isNativeFullscreen, handleToggleNativeFullscreen } = useNativeFullscreen()
  const fullscreenHoverMute = useOffHoverMute(isNativeFullscreen)
  return (
    <>
      {onOpenShare && <button
        type="button"
        aria-label="스크린샷"
        aria-haspopup="dialog"
        aria-expanded={isScreenshotOpen}
        className={`flex h-7 w-7 items-center justify-center border-0 outline-none hover:text-[var(--brand)] focus-visible:text-[var(--brand)] ${ICON_FRAME_CLASS} ${isScreenshotOpen ? 'text-[var(--brand)]' : TOOLBAR_ICON_IDLE_CLASS}`}
        onClick={onOpenShare}
      >
        <ScreenshotIcon filled={isScreenshotOpen} className="h-5 w-5" />
      </button>}
      {/* 12/19에 F11 키로 쓰기로 하고 뺐다가 되살렸다(2026-12-26 사용자 결정). */}
      <button
        type="button"
        aria-label={isNativeFullscreen ? '전체화면 끄기' : '전체화면 켜기'}
        className={`${BUTTON_CLASS} ${ICON_FRAME_CLASS} ${isNativeFullscreen ? 'text-[var(--accent)]' : TOOLBAR_ICON_IDLE_CLASS}`}
        {...fullscreenHoverMute}
        onClick={handleToggleNativeFullscreen}
      >
        {isNativeFullscreen ? <MinimizeIcon strokeWidth={1.6} className="h-5 w-5" /> : <MaximizeIcon strokeWidth={1.6} className="h-5 w-5" />}
      </button>
      {onToggleSettingsSide && (
        <button
          type="button"
          aria-label={isSettingsOnLeft ? `${settingsPanelName}을 오른쪽으로 이동` : `${settingsPanelName}을 왼쪽으로 이동`}
          className={`flex h-7 w-7 items-center justify-center border-0 bg-transparent ${TOOLBAR_ICON_IDLE_CLASS} outline-none hover:text-[var(--brand)] focus-visible:text-[var(--brand)] ${ICON_FRAME_CLASS}`}
          onClick={onToggleSettingsSide}
        >
          {/* 창 모양에서 설정창이 지금 있는 쪽을 옅게 채운다. 설정창이 열려 있으면 옆의 설정 아이콘과 같은 청록 칸을 회색 테두리 안쪽에 그린다(2026-12-26 사용자 결정, 전에는 늘 같은 양쪽 화살표였다). */}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            {isSettingsOpen
              ? <rect x={isSettingsOnLeft ? 4.6 : 13.4} y="4.6" width="6" height="14.8" rx="0.4" className={`${FILLED_ICON_CLASS} text-[var(--accent)]`} />
              : <path className={FILLED_ICON_CLASS} d={isSettingsOnLeft ? 'M9 3H5A2 2 0 0 0 3 5V19A2 2 0 0 0 5 21H9Z' : 'M15 3H19A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H15Z'} />}
          </svg>
        </button>
      )}
      {onToggleSettings && (
        <button
          type="button"
          aria-label="설정"
          data-settings-toggle
          className={`${BUTTON_CLASS} ${ICON_FRAME_CLASS} ${isSettingsOpen ? 'text-[var(--accent)]' : TOOLBAR_ICON_IDLE_CLASS}`}
          {...settingsHoverMute}
          onClick={onToggleSettings}
        >
          <SettingsIcon strokeWidth={1.44} className={`h-5 w-5 ${isSettingsOpen ? FILLED_ICON_CLASS : ''}`} />
        </button>
      )}
    </>
  )
}
