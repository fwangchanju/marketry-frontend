import { SlidingHighlight } from '@/components/SlidingHighlight'
import SettingsSectionIcon, { type SettingsSectionIconName } from '@/components/SettingsSectionIcon'
import { SettingDescription, SettingNotSavedMark, SettingPlainTitle } from '@/components/settings/SettingItemParts'
import { DepthStairSelect } from '@/components/settings/DepthStairs'
import { DEPTH_LABELS } from '@/components/settings/settingLabels'
import { ToggleSwitch } from '@/components/settings/ToggleSwitch'
import { BlockedClickHint } from '@/components/settings/CursorHintBubble'
import { SingleValueSlider } from '@/components/settings/SettingsSliders'
import { averageModeLabel } from '@/utils/groupAverage'

// 그래프 페이지 "업종 분류 단계" — 막대 하나가 대분류인지 중분류인지 소분류인지 고른다. 맵 설정의 업종 분류 깊이와 같은 계단 모양이지만 켬/끔 스위치가 없고, 고른 단계 하나만 켜진다.
// 분류 자체에 하위 단계가 없으면(거래소 분류 KRX·NXT) 대분류만 고를 수 있다. 저장된 값은 건드리지 않고 화면에서만 막는다.
export function SettingsGraphDepthSection({
  depth,
  onChange,
  selectableDepth,
  draftKey = 'heatmap.graphDepth',
  description = '그래프 막대가 가리킬 단계 하나 선택',
}: {
  depth: number
  onChange: (depth: number) => void
  selectableDepth: number
  draftKey?: string
  description?: string
}) {
  return (
    <div className="settings-first-depth-level settings-auto-item text-sm">
      <div className="flex max-w-full items-center justify-between">
        <SettingPlainTitle draftKeys={[draftKey]}>그룹 분류 단계</SettingPlainTitle>
      </div>
      <SettingDescription>{description}</SettingDescription>
      <div className="settings-control-inset">
        <DepthStairSelect
          depth={Math.min(depth, selectableDepth)}
          labels={DEPTH_LABELS}
          label="그룹 분류 단계"
          onChange={index => onChange(index + 1)}
          maxSelectableIndex={selectableDepth - 1}
          single
        />
      </div>
    </div>
  )
}

export function SettingsAverageModeSection({
  avgChangeRateUseSimple,
  onChange,
  enabled = true,
  onToggle,
  toggleDisabled = false,
}: {
  avgChangeRateUseSimple: boolean
  onChange: (useSimple: boolean) => void
  enabled?: boolean
  // GRAPH에서 비교 시점과 번갈아 켜는 스위치. 비교 시점이 없는 CALENDAR·TREND는 넘기지 않는다.
  onToggle?: () => void
  toggleDisabled?: boolean
}) {
  const options: { value: boolean; label: string; icon: SettingsSectionIconName }[] = [
    { value: false, label: averageModeLabel(false), icon: 'composition' },
    { value: true, label: averageModeLabel(true), icon: 'equal-size' },
  ]
  return (
    <div className="settings-first-depth-level settings-graph-item text-sm">
      <div className="flex max-w-full items-center justify-between text-left text-[15px] font-medium leading-[22px]">
        <SettingPlainTitle dimmed={!enabled} draftKeys={['heatmap.avgChangeRateUseSimple']}>등락률 기준</SettingPlainTitle>
        {onToggle && (
          <span className="relative inline-flex">
            <ToggleSwitch checked={enabled} onChange={onToggle} label="등락률 그래프" hideLabel disabled={toggleDisabled} />
            {toggleDisabled && <BlockedClickHint className="-inset-1">기간 등락률을 보는 동안에는<br />N분 전 대비로 바꿀 수 없습니다.</BlockedClickHint>}
          </span>
        )}
      </div>
      <div className={`settings-average-control ${enabled ? '' : 'settings-locked'}`}>
        <SettingDescription>그룹 등락률 계산 기준</SettingDescription>
        <div className="settings-control-inset mt-auto mb-auto max-w-full">
          <div role="radiogroup" aria-label="등락률 기준" aria-disabled={!enabled} className="relative grid grid-cols-2 gap-[6px]">
            <SlidingHighlight count={options.length} index={options.findIndex(option => option.value === avgChangeRateUseSimple)} className="rounded-[4px] bg-brand-surface" topInset={62} />
            {options.map(option => {
              const selected = avgChangeRateUseSimple === option.value
              return (
                <button
                  key={option.label}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onChange(option.value)}
                  disabled={!enabled}
                  className="group relative z-10 flex flex-col items-center border-0 bg-transparent p-0 text-ui-white disabled:cursor-not-allowed"
                >
                  <span className="flex h-[54px] w-full items-center justify-center">
                    <SettingsSectionIcon
                      icon={option.icon}
                      className={`mx-auto ${option.value ? 'h-12 w-12' : 'h-[54px] w-[54px]'} ${selected ? 'text-brand' : 'text-ui-muted group-hover:text-ui-white'}`}
                      strokeWidth={option.value ? 0.675 : 0.6}
                    />
                  </span>
                  <span className={`settings-average-option-label mt-2 flex min-h-[25px] w-full items-center justify-center rounded-[4px] px-1 py-1 text-[13px]/4 font-medium whitespace-nowrap ${selected ? '' : 'group-hover:text-ui-white'}`}>
                    {option.label}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

// 그래프 페이지 "N분 전 대비"의 비교 시점 — 15/30/60/120분 중 하나를 슬라이더로 고른다.
const BEFORE_MINUTES_OPTIONS = [15, 30, 60, 120]

export function SettingsBeforeMinutesSection({
  beforeMinutes,
  onChange,
  enabled,
  onToggle,
  disabled = false,
}: {
  beforeMinutes: number
  onChange: (minutes: number) => void
  enabled: boolean
  onToggle: () => void
  // 기간 등락률을 보는 동안처럼 잠깐 쓸 수 없을 때(클릭하면 안내가 뜬다).
  disabled?: boolean
}) {
  // 옵션에 없는 값이어도 슬라이더는 가장 가까운 칸을 가리킨다.
  const index = BEFORE_MINUTES_OPTIONS.reduce(
    (best, minutes, i) =>
      Math.abs(minutes - beforeMinutes) < Math.abs(BEFORE_MINUTES_OPTIONS[best] - beforeMinutes) ? i : best,
    0,
  )
  return (
    <div className="settings-second-depth-metric settings-graph-item relative mt-6 text-sm">
      {disabled && <BlockedClickHint className="inset-0">기간 등락률을 보는 동안에는<br />N분 전 대비를 사용할 수 없습니다.</BlockedClickHint>}
      <div className="flex max-w-full items-center justify-between text-left text-[15px] font-medium leading-[22px]">
        <div className="flex items-center gap-1">
          <SettingPlainTitle dimmed={!enabled} draftKeys={['heatmap.graphMode']}>비교 시점</SettingPlainTitle>
          <SettingNotSavedMark />
        </div>
        <ToggleSwitch checked={enabled} onChange={onToggle} label="비교 그래프" hideLabel disabled={disabled} />
      </div>
      <div className={`settings-before-minutes-control ${enabled ? '' : 'settings-locked'}`}>
        <SettingDescription>현재 등락률과 비교할 시점</SettingDescription>
        <div className="settings-slider-control mt-[18px]">
          <SingleValueSlider
            index={index}
            labels={BEFORE_MINUTES_OPTIONS.map(minutes => `${minutes}분`)}
            ariaLabel="비교 시점(분 전)"
            onChange={i => onChange(BEFORE_MINUTES_OPTIONS[i])}
            disabled={disabled || !enabled}
          />
        </div>
      </div>
    </div>
  )
}
