import type { StockChartTrigger } from '@/hooks/useStockChart'
import { SlidingHighlight } from '@/components/SlidingHighlight'
import { useContext, useEffect, useState } from 'react'
import { HINT_BUBBLE_CLASS } from '@/components/hintBubbleStyle'
import { hexToHsl, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import HeatmapColorThresholdEditorPanel, { type ColorThresholdEditorProps } from '@/components/HeatmapColorThresholdEditorPanel'
import { CheckIcon, RefreshIcon } from '@/components/icons/AppIcons'
import { ACCENT_PALETTE } from '@/utils/accentPalette'
import { appConfirm } from '@/utils/appDialogBus'
import { SettingNotSavedMark, SettingHelpBubble, SettingDescription, SettingTitle } from '@/components/settings/SettingItemParts'
import { SettingsFeedbackContext } from '@/components/settings/settingsContexts'
import { BlockedClickHint } from '@/components/settings/CursorHintBubble'
import { ToggleSwitch } from '@/components/settings/ToggleSwitch'
import { settingNumber } from '@/components/settings/settingsSections'

// 공통 설정 탭의 "종목 이동" — 지도에서 종목 박스를 끌어 다른 업종에 놓으면 화면에서만 옮겨 그린다(서버·브라우저에 저장하지 않고, 다른 페이지로 가거나 새로고침하면 원래대로).
export function SettingsStockMoveSection({
  enabled,
  onChange,
}: {
  enabled: boolean
  onChange: (enabled: boolean) => void
}) {
  return (
    <div className="settings-plain-button-item h-[180px] text-sm text-ui-white">
      <span className="flex max-w-full items-center text-left text-[15px] text-ui-white">
        <span className="settings-plain-title">종목 이동</span>
        <SettingNotSavedMark />
        <SettingHelpBubble label="종목 이동" description={"종목을 끌어 다른 그룹에 놓으면\n화면에서만 옮겨 보입니다.\n저장되지 않으며 다른 페이지로\n가면 원래대로 돌아갑니다."} />
      </span>
      <SettingDescription>종목을 끌어 다른 그룹으로 이동</SettingDescription>
      <div
        role="radiogroup"
        aria-label="종목 이동"
        className="relative mt-[18px] grid max-w-full settings-control-inset grid-cols-2 gap-[6px]"
      >
        <SlidingHighlight count={2} index={enabled ? 1 : 0} className="rounded-[4px] bg-brand-surface" />
        {[
          { label: '끄기', value: false },
          { label: '켜기', value: true },
        ].map(option => (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={enabled === option.value}
            onClick={() => onChange(option.value)}
            className="settings-choice-hover relative z-10 min-h-[25px] rounded-[4px] border-0 bg-transparent px-1 py-1 text-[13px]/4 font-medium text-ui-white transition-colors duration-[500ms]"
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function SettingsStockPopupSection({
  stockPopupOnHover,
  onChangeStockPopupOnHover,
}: {
  stockPopupOnHover: boolean
  onChangeStockPopupOnHover: (onHover: boolean) => void
}) {
  return (
    <div className="settings-plain-button-item h-[180px] text-sm text-ui-white">
      <span className="flex max-w-full items-center text-left text-[15px] text-ui-white">
        <span className="settings-plain-title">종목 정보</span>
        <SettingHelpBubble label="종목 정보" description={"그룹 정보는 우클릭으로만\n열 수 있습니다."} />
      </span>
      <SettingDescription>종목 정보를 여는 방식</SettingDescription>
      <div
        role="radiogroup"
        aria-label="종목 정보 여는 방식"
        className="relative mt-[18px] grid max-w-full settings-control-inset grid-cols-2 gap-[6px]"
      >
        <SlidingHighlight count={2} index={stockPopupOnHover ? 1 : 0} className="rounded-[4px] bg-brand-surface" />
        {[
          { label: '우클릭', onHover: false },
          { label: '마우스 올리기', onHover: true },
        ].map(option => {
          const selected = stockPopupOnHover === option.onHover
          return (
            <button
              key={option.label}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChangeStockPopupOnHover(option.onHover)}
              className="settings-choice-hover relative z-10 min-h-[25px] rounded-[4px] border-0 bg-transparent px-1 py-1 text-[13px]/4 font-medium text-ui-white transition-colors duration-[500ms]"
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const STOCK_CHART_TRIGGER_OPTIONS: { label: string; value: StockChartTrigger }[] = [
  { label: '우클릭', value: 'rightClick' },
  { label: '원 클릭', value: 'click' },
  { label: '더블 클릭', value: 'doubleClick' },
]

export function SettingsStockChartSection({
  trigger,
  onChangeTrigger,
  rightClickDisabled,
}: {
  trigger: StockChartTrigger
  onChangeTrigger: (trigger: StockChartTrigger) => void
  // 종목 정보가 마우스 올리기이면 우클릭 팝업이 없어서 우클릭으로는 차트를 열 수 없다.
  rightClickDisabled: boolean
}) {
  return (
    <div className="settings-plain-button-item h-[180px] text-sm text-ui-white">
      <span className="flex max-w-full items-center text-left text-[15px] text-ui-white">
        <span className="settings-plain-title">종목 차트</span>
        <SettingHelpBubble label="종목 차트" description={"우클릭은 팝업의 차트 아이콘을 눌러 엽니다.\n원 클릭·더블 클릭은 종목 박스에서\n바로 엽니다. 종목 이동이 켜져 있으면\n원 클릭·더블 클릭으로 열리지 않습니다.\n종목 정보가 마우스 올리기이면\n우클릭은 고를 수 없습니다."} />
      </span>
      <SettingDescription>종목 차트를 여는 방식</SettingDescription>
      <div
        role="radiogroup"
        aria-label="종목 차트 여는 방식"
        className="relative mt-[18px] grid max-w-full settings-control-inset grid-cols-3 gap-[6px]"
      >
        <SlidingHighlight count={3} index={STOCK_CHART_TRIGGER_OPTIONS.findIndex(option => option.value === trigger)} className="rounded-[4px] bg-brand-surface" />
        {STOCK_CHART_TRIGGER_OPTIONS.map(option => {
          const selected = trigger === option.value
          const disabled = rightClickDisabled && option.value === 'rightClick'
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              data-hint={disabled ? '종목 정보가 마우스 올리기일 때는 고를 수 없습니다' : undefined}
              onClick={() => onChangeTrigger(option.value)}
              className="settings-choice-hover relative z-10 min-h-[25px] rounded-[4px] border-0 bg-transparent px-1 py-1 text-[13px]/4 font-medium text-ui-white transition-colors duration-[500ms] disabled:cursor-not-allowed disabled:opacity-35"
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const COLOR_OFF_NOTICE_MS = 2000

export function SettingsColorSection({
  colorScaleDraft,
  colorCustomOn,
  onChangeColorCustomOn,
  onResetColorScale,
  colorEditorProps,
  fixed = false,
}: {
  isCustom: boolean
  // 히트맵 등락률 컬러 스케일 draft(및 그 setter) — null이면 아직 서버 조회 전. 실제 히트맵/범례에
  // 쓰이는 값과 동일한 참조라, 여기서 편집하는 즉시 지도 색이 실시간으로 바뀐다(별도 미리보기 불필요).
  // admin이 아니거나 아직 로딩 전이면 이 섹션 자체가 안 보인다.
  colorScaleDraft: ColorScaleConfig | null
  // "색상 커스텀 모드" 토글 — 순수 로컬(세션스토리지) 상태. draft(=저장 대상)와는 분리돼 있어서
  // 껐다 켜도 draft에 저장해둔 값은 건드리지 않는다.
  colorCustomOn: boolean
  onChangeColorCustomOn: (on: boolean) => void
  onResetColorScale: () => void
  colorEditorProps?: ColorThresholdEditorProps | null
  fixed?: boolean
}) {
  // 색상 설정은 비로그인에게도 보인다 — 기본 색상(공개 /map/scale)으로 시작해서 바꿀 수 있고, 비로그인의
  // 변경은 서버에 저장되지 않고 이 탭의 세션에만 남는다(다른 화면 설정과 같다).
  const runWithFeedback = useContext(SettingsFeedbackContext)
  // 커스텀을 끌 때 색상 칸에 포개서 잠깐 띄우는 안내 — 눌러야 사라지는 창이 아니라 일정 시간 뒤 스스로 사라진다.
  const [colorOffNoticeVisible, setColorOffNoticeVisible] = useState(false)
  useEffect(() => {
    if (!colorOffNoticeVisible) return
    const timer = window.setTimeout(() => setColorOffNoticeVisible(false), COLOR_OFF_NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [colorOffNoticeVisible])
  if (colorScaleDraft === null) return null

  return (
    <div className="settings-first-color settings-auto-item relative text-ui-white">
      {fixed && <BlockedClickHint className="inset-0" showOnHover>등락률 색상은 [내 기준] 모드에서만 바꿀 수 있습니다.</BlockedClickHint>}
      {/* "색상 커스텀 모드" 토글을 별도 줄로 두지 않고, 제목 바로 우측에 스위치만 붙인다. 초기화 버튼(26px)은 위아래 여백을 -2px씩 줘서 줄 높이를 다른 항목의 제목 줄(22px)과 같게 둔다 — 그래야 메뉴를 바꿔도 제목·토글 위치가 같다. */}
      <div className="flex items-center justify-between">
        <p className={`flex items-center text-[15px] ${fixed ? 'opacity-35' : ''}`}>
          <SettingTitle draftKeys={['heatmap.colorCustomOn', 'heatmap.colorScale']}>등락률 색상</SettingTitle>
          <button
            type="button"
            aria-label="초기화"
            data-hint="기본값으로 초기화"
            onClick={async () => { if (await appConfirm('등락률 색상을 기본값으로 초기화하시겠습니까?', { title: '색상 초기화' })) runWithFeedback(onResetColorScale) }}
            disabled={fixed}
            className="ml-1 inline-flex h-4 w-4 shrink-0 items-center justify-center border-0 bg-transparent p-0 text-ui-muted hover:text-brand focus-visible:text-brand disabled:cursor-wait disabled:opacity-70"
          >
            <RefreshIcon className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </p>
        <div className={`flex items-center gap-3 ${fixed ? 'opacity-35' : ''}`}>
          <ToggleSwitch
            checked={colorCustomOn}
            disabled={fixed}
            onChange={() => {
              onChangeColorCustomOn(!colorCustomOn)
              setColorOffNoticeVisible(colorCustomOn)
            }}
            label="색상 범위 커스텀"
            hideLabel
          />
        </div>
      </div>
      <SettingDescription dimmed={fixed || !colorCustomOn}>등락률 구간별 종목 박스 색상</SettingDescription>
      {/* 맨 위 9칸 색상바는 9칸이 설정창 폭에 들어가지 않아 지웠다(칸 선택은 아래 막대의 손잡이·0% 표식·상승/하락 선택으로 한다). 지도 하단 범례 바는 그대로다. */}
      <div className="settings-auto-control relative">
        {colorEditorProps && (
          <div className={colorCustomOn && !fixed ? '' : 'opacity-35'} inert={fixed || !colorCustomOn}>
            <HeatmapColorThresholdEditorPanel {...colorEditorProps} />
          </div>
        )}
        {!colorCustomOn && colorOffNoticeVisible && (
          <span
            role="status"
            // 막대 바로 위(설명과 막대 사이 빈 곳)에 둔다 — 막대의 손잡이·선택 배지·눈금 글자를 가리지 않는다.
            className={`pointer-events-none absolute left-1/2 top-[-14px] z-50 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap ${HINT_BUBBLE_CLASS}`}
          >
            기본 색상이 적용됩니다.
          </span>
        )}
      </div>
    </div>
  )
}

// 강조색 선택지는 부드러운 색상 7개만 한 줄로 표시한다.
const STRONG_INDUSTRY_COLOR_OPTIONS = [
  { label: '연회색', value: '#c8ccd1' },
  ...ACCENT_PALETTE.slice(8, 12),
  { label: '연한 파랑', value: '#aabaff' },
  ACCENT_PALETTE[13],
]

export function SettingsStrongIndustryColorSection({
  color,
  onChange,
  fixed = false,
}: {
  color: string
  onChange: (color: string) => void
  fixed?: boolean
}) {
  // 색을 고르면 지도 전체가 다시 그려져 선택 링이 늦게 보이므로, 링은 누른 즉시 따로 보여 주고 지도 색 반영은 한 프레임 뒤로 미룬다(이 값은 외부 저장소라 startTransition으로는 미뤄지지 않는다).
  const [pendingColor, setPendingColor] = useState<{ value: string; base: string } | null>(null)
  const selectedColor = pendingColor && pendingColor.base === color.toLowerCase() ? pendingColor.value : color.toLowerCase()
  const pick = (value: string) => {
    if (fixed) return
    setPendingColor({ value, base: color.toLowerCase() })
    requestAnimationFrame(() => setTimeout(() => onChange(value), 0))
  }
  return (
    <div className="settings-second-strong-color flex flex-col text-ui-white pt-3">
      <p className={`flex items-center text-[15px] ${fixed ? 'opacity-35' : ''}`}>
        <SettingTitle help draftKeys={['heatmap.strongIndustryColor']}>강조 색상</SettingTitle>
        <SettingHelpBubble
          label="강조 색상"
          description={<>지도 내 그룹명(대분류)과<br /><span className="inline-block whitespace-nowrap font-bold">{settingNumber('topPick')}) 상위 그룹 강조</span>의 색상을 설정합니다.</>}
        />
      </p>
      <div className="relative flex min-h-0 flex-1 flex-col">
      {fixed && <BlockedClickHint className="inset-0" showOnHover>강조 색상은 [내 기준] 모드에서만 바꿀 수 있습니다.</BlockedClickHint>}
      <SettingDescription dimmed={fixed}>그룹명과 상위 그룹의 강조 색상</SettingDescription>
      {/* 부드러운 색상 7개만 한 줄로 배치한다. */}
      <div className="flex min-h-[82px] flex-1 items-center pb-3">
        <div className="settings-slider-control strong-color-options grid grid-cols-[repeat(7,16px)] justify-between">
          {STRONG_INDUSTRY_COLOR_OPTIONS.map(option => (
            <span key={option.value} className="group relative inline-flex">
              <button
                type="button"
                aria-label={`${option.label} 색상 선택`}
                aria-pressed={selectedColor === option.value}
                disabled={fixed}
                // 마우스·터치는 누르는 순간 바로 고르고(떼기를 기다리지 않는다), 키보드(Enter/Space)는 click(detail 0)으로 고른다.
                onPointerDown={event => { if (event.button === 0) pick(option.value) }}
                onClick={event => { if (event.detail === 0) pick(option.value) }}
                style={{ backgroundColor: option.value }}
                className={`h-[48px] w-[16px] shrink-0 border border-ui-white/45 p-0 [clip-path:polygon(50%_0,100%_18%,100%_100%,0_100%,0_18%)] disabled:cursor-not-allowed disabled:opacity-35 ${selectedColor === option.value ? 'ring-2 ring-ui-white' : ''}`}
              >
                {/* 모양은 사이트 공통 체크 아이콘, 색은 색 칸 위에서 보이도록 밝기에 따라 흰색·검정(2026-12-09 사용자 결정). 칸이 좁아 선은 굵게 둔다. */}
                {selectedColor === option.value && <CheckIcon aria-hidden="true" className="mx-auto h-3 w-3" stroke={hexToHsl(option.value).l > 45 ? 'var(--ui-surface)' : 'var(--ui-white)'} strokeWidth={3.5} />}
              </button>
              <span
                role="tooltip"
                className={`pointer-events-none invisible absolute bottom-full left-1/2 z-50 mb-1 -translate-x-1/2 whitespace-nowrap ${HINT_BUBBLE_CLASS} opacity-0 transition-opacity group-hover:visible group-hover:opacity-100`}
              >
                {option.label}
              </span>
            </span>
          ))}
        </div>
      </div>
      </div>
    </div>
  )
}
