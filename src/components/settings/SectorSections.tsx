import { useState, type RefObject } from 'react'
import { useLocation } from 'react-router-dom'
import type { DepthMetric } from '@/utils/heatmapTypes'
import SettingsDropdown from '@/components/SettingsDropdown'
import type { TaxonomyKey } from '@/utils/taxonomyNames'
import { exchangeNameOf } from '@/utils/markets'
import { DEPTH_LABELS } from '@/components/settings/settingLabels'
import { type CursorHint, cursorHintFrom } from '@/components/settings/cursorHint'
import { SettingButton, SettingDescription, SettingHelpBubble, SettingItem, SettingNotSavedMark, SettingPlainTitle, SettingTitle } from '@/components/settings/SettingItemParts'
import { settingNumber } from '@/components/settings/settingsSections'
import { ToggleSwitch } from '@/components/settings/ToggleSwitch'
import { DepthStairSelect, DepthStairRange } from '@/components/settings/DepthStairs'
import { CursorHintBubble } from '@/components/settings/CursorHintBubble'
import { SingleValueSlider } from '@/components/settings/SettingsSliders'

// 활성화는 제목 오른쪽 토글, 슬라이더는 표시할 개수만 선택한다.
const TOP_PICK_COUNT_OPTIONS: { key: '1' | '2' | '3'; label: string }[] = [
  { key: '1', label: '1개' },
  { key: '2', label: '2개' },
  { key: '3', label: '3개' },
]

// 그룹명 옆에는 이 중 하나만 표시한다.
const GRAPH_TAB_METRIC_OPTIONS: { key: DepthMetric; label: string }[] = [
  { key: 'weightedAvgChangeRate', label: '시총 가중 등락률' },
  { key: 'simpleAvgChangeRate', label: '동일 가중 등락률' },
  { key: 'upDownCount', label: '상승/하락 종목 수' },
  { key: 'marketValue', label: '그룹 시가총액 합계' },
]

// 등락률 소수점 슬라이더 라벨 — 인덱스 그대로 소수점 자릿수(toPctSigned의 decimalPlaces 인자, 0=정수).
const DECIMAL_PLACES_LABELS = ['0%', '0.0%', '0.00%']

export interface SectorLevelSettings {
  // null이면 제한 없음(=availableMaxDepth 전체 다 보여줌). 슬라이더가 다룰 수 있는 실제 상한은
  // 지금 트리(시가총액 범위까지 반영된)의 최대 뎁스라 따로 내려받는다.
  maxDepth: number | null
  sectorLevelEnabled: boolean
  onToggleSectorLevel: () => void
  availableMaxDepth: number
  // 거래소(KRX·NXT) 분류는 대분류만 있어서 중·소분류는 고를 수 없다. MARKETRY만 하위 분류를 가진다.
  taxonomy?: TaxonomyKey
  onChangeMaxDepth: (value: number) => void
  // 그룹명 옆에 적을 값. 관리자 탭에서만 바꾸고 저장하지 않는다(useDepthMetric).
  activeDepthMetric: DepthMetric
  onChangeActiveDepthMetric: (metric: DepthMetric) => void
  // 인덱스는 뎁스에 직접 대응(0=대분류, 1=중분류, ...).
  depthMetricMinIndex: number
  depthMetricMaxIndex: number
  onChangeDepthMetricRange: (minIndex: number, maxIndex: number) => void
  // 등락률(%) 표시 소수점 자릿수(0=정수, 1=소수 1자리, 2=소수 2자리).
  decimalPlacesIndex: number
  onChangeDecimalPlacesIndex: (index: number) => void
}

// 깊이와 지표 표시 단계가 같이 쓰는 단계 이름과 고를 수 있는 단계 수.
function depthOptions({ availableMaxDepth, taxonomy }: Pick<SectorLevelSettings, 'availableMaxDepth' | 'taxonomy'>) {
  // 설정에서 선택할 수 있는 최소 단계는 대/중/소분류까지 보장한다. 실제 데이터가 얕으면 해당 단계의
  // 화면 결과만 비어 있을 뿐, 사용자가 미리 설정해 둔 값을 UI가 임의로 막거나 지우지는 않는다.
  const depthLabelCount = Math.max(availableMaxDepth, DEPTH_LABELS.length)
  return {
    depthLabelCount,
    // 분류 자체에 하위 단계가 없으면(거래소 분류 KRX·NXT) 그 단계는 고를 수 없다. MARKETRY와 내 기준(MINE)는 대·중·소분류 트리라 고를 수 있다.
    // 저장된 값은 건드리지 않고 화면에서만 막는다.
    selectableDepth: taxonomy === 'KRX' || taxonomy === 'NXT' ? 1 : depthLabelCount,
    depthMetricLabels: Array.from({ length: depthLabelCount }, (_, index) => DEPTH_LABELS[index] ?? `${index + 1}차 분류`),
  }
}

export function SettingsDepthLevelSection({ maxDepth, sectorLevelEnabled, onToggleSectorLevel, availableMaxDepth, taxonomy, onChangeMaxDepth }: SectorLevelSettings) {
  const { depthLabelCount, selectableDepth, depthMetricLabels } = depthOptions({ availableMaxDepth, taxonomy })
  const depthValue = Math.min(maxDepth ?? depthLabelCount, selectableDepth)
  return (
    <div className="settings-first-depth-level settings-auto-item text-sm text-ui-white">
      <div className="flex max-w-full items-center justify-between">
        <span className="flex items-center text-left text-ui-white">
          <SettingTitle className="text-[15px]" draftKeys={['heatmap.selectedMaxDepth', 'heatmap.sectorLevelEnabled']}>그룹 분류 깊이</SettingTitle>
          <SettingHelpBubble
            label="그룹 분류 깊이"
            description={<>선택한 단계까지 그룹을 세분화합니다.<br />끄면 그룹 구분 없이 종목만 표시하고,<br /><span className="inline-block whitespace-nowrap font-bold">{settingNumber('depthRange')}) 지표 표시 단계</span>와<br /><span className="inline-block whitespace-nowrap font-bold">{settingNumber('topPick')}) 상위 그룹 강조</span>도<br />함께 비활성화됩니다.</>}
          />
        </span>
        <ToggleSwitch
          checked={sectorLevelEnabled}
          onChange={onToggleSectorLevel}
          label="그룹 분류 깊이 사용"
          hideLabel
        />
      </div>
      <SettingDescription dimmed={!sectorLevelEnabled}>선택한 단계까지 모두 표시</SettingDescription>
      <div className={`settings-control-inset ${sectorLevelEnabled ? '' : 'opacity-35'}`}>
        <DepthStairSelect
          depth={depthValue}
          labels={depthMetricLabels}
          label="그룹 분류 깊이"
          onChange={index => onChangeMaxDepth(index + 1)}
          disabled={!sectorLevelEnabled}
          maxSelectableIndex={selectableDepth - 1}
        />
      </div>
    </div>
  )
}

// 링크 편집 창(SectorLinkEditor)을 여는 버튼(2027-01-01 사용자 결정, 전에는 툴바 아이콘).
export function SettingsSectorLinkSection({ isOpen, onToggle, buttonRef }: { isOpen: boolean; onToggle: () => void; buttonRef: RefObject<HTMLButtonElement | null> }) {
  return (
    <div className="settings-section-plain-items">
      <SettingItem title="링크" description="컬러가 비슷한 그룹을 가까이 모으기">
        <div className="max-w-full settings-control-inset">
          <SettingButton ref={buttonRef} aria-haspopup="dialog" aria-expanded={isOpen} onClick={onToggle}>링크 편집</SettingButton>
        </div>
      </SettingItem>
    </div>
  )
}

// 관리자 탭의 그룹 지표 — 시가총액 합계 등을 잠깐 볼 때 쓴다. 저장하지 않고, 일반 화면은 늘 시총 가중 등락률이다(2027-01-01 사용자 결정).
export function SettingsDepthMetricSection({ sectorLevelEnabled, activeDepthMetric, onChangeActiveDepthMetric }: SectorLevelSettings) {
  const isDisabled = !sectorLevelEnabled
  const [hint, setHint] = useState<CursorHint | null>(null)
  return (
    <div className="settings-second-depth-metric settings-auto-item relative text-sm text-ui-white">
      <div className={`settings-auto-content ${isDisabled ? 'opacity-35' : ''}`}>
        <div className="flex max-w-full items-center justify-between">
          <span className="flex items-center text-left text-ui-white">
            <SettingPlainTitle>그룹 지표</SettingPlainTitle>
                <SettingNotSavedMark />
          </span>
        </div>
        <SettingDescription>그룹명 옆에 표시할 값</SettingDescription>
        <SettingsDropdown
          options={GRAPH_TAB_METRIC_OPTIONS}
          value={activeDepthMetric}
          onChange={onChangeActiveDepthMetric}
          ariaLabel="그룹 지표"
          badge="그룹명"
          brandChevron
          disabled={isDisabled}
          className="max-w-full settings-control-inset"
        />
        {/* 업종 지표 버튼이 지도에서 종목 상자 위(업종 머리글)에 놓인다는 것을 보여 주는 가짜 상자 — 누를 수 없는 그림이라 회색 선으로만 그린다. */}
        <div aria-hidden="true" className="settings-control-inset pointer-events-none max-w-full">
          <div className="relative h-[63px] rounded-b-[4px] border-x-2 border-b-2 border-ui-control pb-px">
            <span className="absolute inset-y-0 left-[42%] border-l-2 border-ui-control" />
            <span className="absolute left-[42%] right-0 top-1/2 border-t-2 border-ui-control" />
            <span className="absolute left-0 top-[58%] w-[42%] border-t-2 border-ui-control" />
            <span className="absolute bottom-0 left-[20%] top-[58%] border-l-2 border-ui-control" />
            <span className="absolute left-[70%] top-0 h-1/2 border-l-2 border-ui-control" />
            <span className="absolute left-[70%] right-0 top-1/4 border-t-2 border-ui-control" />
            <span className="absolute left-[85%] top-0 h-1/4 border-l-2 border-ui-control" />
            <span className="absolute left-[85%] top-1/4 h-1/4 border-l-2 border-ui-control" />
            <span className="absolute bottom-0 left-[64%] top-1/2 border-l-2 border-ui-control" />
            <span className="absolute bottom-0 left-[79%] top-1/2 border-l-2 border-ui-control" />
            <span className="absolute left-[64%] right-0 top-[75%] border-t-2 border-ui-control" />
          </div>
        </div>
      </div>
      {isDisabled && (
        <div
          className="absolute inset-0 z-10 cursor-not-allowed"
          onPointerEnter={e => setHint(cursorHintFrom(e))}
          onPointerMove={e => setHint(cursorHintFrom(e))}
          onPointerLeave={() => setHint(null)}
          onPointerDown={e => {
            e.preventDefault()
            setHint(cursorHintFrom(e))
          }}
        />
      )}
      {isDisabled && hint && (
        <CursorHintBubble hint={hint}>
          <span className="inline-block whitespace-nowrap font-bold">{settingNumber('depthLevel')}) 그룹 분류 깊이</span> 토글을 켜면<br />활성화됩니다.
        </CursorHintBubble>
      )}
    </div>
  )
}

export function SettingsDepthRangeSection({ maxDepth, sectorLevelEnabled, availableMaxDepth, taxonomy, activeDepthMetric, depthMetricMinIndex, depthMetricMaxIndex, onChangeDepthMetricRange }: SectorLevelSettings) {
  const { depthLabelCount, selectableDepth, depthMetricLabels } = depthOptions({ availableMaxDepth, taxonomy })
  const depthMetricMaxSelectableIndex = Math.max(0, Math.min(selectableDepth, maxDepth ?? selectableDepth) - 1)
  // 레벨 값은 1=대분류, 2=중분류, 3=소분류. 슬라이더 인덱스와 1만큼 차이 난다.
  // 선택값은 저장한 범위를 그대로 유지하되, 현재 업종 단계를 넘는 부분만 화면에서 잘라 보여준다.
  const depthMetricSliderMinIndex = Math.min(depthMetricMinIndex, depthMetricMaxSelectableIndex)
  const depthMetricSliderMaxIndex = Math.min(depthMetricMaxIndex, depthMetricMaxSelectableIndex)
  const isDisabled = !sectorLevelEnabled
  const exchangeName = exchangeNameOf(useLocation().pathname)
  const [hint, setHint] = useState<CursorHint | null>(null)
  return (
    <div
      aria-disabled={isDisabled}
      className={`settings-third-depth-range settings-auto-item relative text-sm text-ui-white mt-6 ${isDisabled ? 'cursor-not-allowed' : ''}`}
    >
      <span className={`flex items-center text-left text-[15px] text-ui-white ${isDisabled ? 'opacity-35' : ''}`}>
        <SettingTitle draftKeys={['heatmap.depthMetricMinIndex', 'heatmap.depthMetricMaxIndex']}>지표 표시 단계</SettingTitle>
      </span>
      <div className={isDisabled ? 'opacity-35' : ''}>
        <SettingDescription>지표를 표시할 그룹 단계 범위</SettingDescription>
      </div>
      <div className={`settings-control-inset ${isDisabled ? 'opacity-35' : ''}`}>
        <DepthStairRange
          minIndex={depthMetricSliderMinIndex}
          maxIndex={depthMetricSliderMaxIndex}
          labels={depthMetricLabels}
          maxSelectableIndex={depthMetricMaxSelectableIndex}
          valueLabel={GRAPH_TAB_METRIC_OPTIONS.find(option => option.key === activeDepthMetric)?.label}
          blockedHint={selectableDepth < depthLabelCount
            ? `[${exchangeName}] 모드는\n대분류만 제공합니다.`
            : `**${settingNumber('depthLevel')}) 그룹 분류 깊이**에서\n더 깊은 그룹 단계를 선택하면\n활성화됩니다.`}
          onChange={onChangeDepthMetricRange}
          disabled={isDisabled}
        />
      </div>
      {isDisabled && (
        <div
          className="absolute inset-0 z-10 cursor-not-allowed"
          onPointerEnter={e => setHint(cursorHintFrom(e))}
          onPointerMove={e => setHint(cursorHintFrom(e))}
          onPointerLeave={() => setHint(null)}
          onPointerDown={e => {
            e.preventDefault()
            setHint(cursorHintFrom(e))
          }}
        />
      )}
      {isDisabled && hint && (
        <CursorHintBubble hint={hint}>
          <span className="inline-block whitespace-nowrap font-bold">{settingNumber('depthLevel')}) 그룹 분류 깊이</span> 토글을 켜면<br />활성화됩니다.
        </CursorHintBubble>
      )}
    </div>
  )
}

// 종목 탭의 마지막 항목.
export function SettingsDecimalPlacesSection({ decimalPlacesIndex, onChangeDecimalPlacesIndex }: SectorLevelSettings) {
  return (
    <div className="settings-fourth-decimal-places settings-auto-item relative text-sm text-ui-white mt-6">
      <span className="flex max-w-full items-center text-left text-[15px] text-ui-white">
        <SettingTitle draftKeys={['heatmap.decimalPlacesIndex']}>등락률 소수점</SettingTitle>
      </span>
      <SettingDescription>종목 등락률의 소수점 자릿수</SettingDescription>
      {/* 1-2)와 같은 가짜 종목 상자 — 세 칸이 0·1·2자리 눈금이고, 슬라이더 손잡이가 각 칸 가운데에 멈춘다. */}
      <div className="settings-control-inset max-w-full">
        <div aria-hidden="true" className="pointer-events-none flex h-[25px] items-center rounded-t-[4px] bg-ui-control pl-[2.5px]">
          <span className="whitespace-nowrap rounded-[4px] bg-ui-panel px-1.5 text-[12px] font-bold leading-[20px] text-ui-white">그룹명</span>
        </div>
        <div className="relative h-[62px]">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 top-[2px] grid grid-cols-3 gap-[2px]">
            <span className="rounded-bl-[4px] bg-ui-control" />
            <span className="bg-ui-control" />
            <span className="rounded-br-[4px] bg-ui-control" />
          </div>
          <div
            className="absolute top-[13px] [&_[data-slider-track]]:bg-ui-background"
            style={{ left: 'calc((100% - 4px) / 6 - 8px)', width: 'calc((100% - 4px) * 2 / 3 + 4px + 16px)' }}
          >
            <SingleValueSlider
              index={decimalPlacesIndex}
              labels={DECIMAL_PLACES_LABELS}
              ariaLabel="등락률 소수점 자릿수"
              onChange={onChangeDecimalPlacesIndex}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export function SettingsTopPickSection({
  sectorLevelEnabled,
  availableMaxDepth,
  taxonomy,
  topPickDepth,
  topPickCount,
  topPickEnabled,
  onToggleTopPick,
  topPickMaxSelectableDepth,
  onChangeTopPickDepth,
  onChangeTopPickCount,
}: {
  sectorLevelEnabled: boolean
  availableMaxDepth: number
  taxonomy?: TaxonomyKey
  topPickDepth: number
  topPickCount: number
  topPickEnabled: boolean
  onToggleTopPick: () => void
  topPickMaxSelectableDepth: number
  onChangeTopPickDepth: (depth: number) => void
  onChangeTopPickCount: (count: number) => void
}) {
  const depthLabelCount = Math.max(availableMaxDepth, DEPTH_LABELS.length)
  const selectableDepth = taxonomy === 'KRX' || taxonomy === 'NXT' ? 1 : depthLabelCount
  const depthMetricLabels = Array.from({ length: depthLabelCount }, (_, index) => DEPTH_LABELS[index] ?? `${index + 1}차 분류`)
  const isTopPickDisabled = !sectorLevelEnabled
  const [topPickSectionHint, setTopPickSectionHint] = useState<CursorHint | null>(null)

  return (
    <div className="settings-second-top-pick settings-auto-item relative text-sm text-ui-white mt-6">
      <div className={`settings-auto-content ${isTopPickDisabled ? 'opacity-35' : ''}`}>
        <div className="flex max-w-full items-center justify-between">
          <span className="flex items-center text-left text-ui-white">
            <SettingTitle className="text-[15px]" draftKeys={['heatmap.topPickEnabled', 'heatmap.topPickDepth', 'heatmap.topPickCount']}>상위 그룹 강조</SettingTitle>
            <SettingHelpBubble
              label="상위 그룹 강조"
              description={<>시총 가중 등락률로<br />순위를 매깁니다.</>}
            />
          </span>
          <ToggleSwitch
            checked={topPickEnabled}
            onChange={onToggleTopPick}
            label="상위 그룹 강조 사용"
            hideLabel
            disabled={isTopPickDisabled}
          />
        </div>
        <SettingDescription dimmed={!topPickEnabled}>등락률 상위 그룹을 강조</SettingDescription>
        <div className={`settings-slider-control relative ${topPickEnabled ? '' : 'opacity-35'} ${isTopPickDisabled || !topPickEnabled ? 'pointer-events-none' : ''}`}>
          <div className="absolute bottom-full right-0 mb-1.5">
            <SettingsDropdown
              options={TOP_PICK_COUNT_OPTIONS}
              value={String(topPickCount) as '1' | '2' | '3'}
              onChange={key => onChangeTopPickCount(Number(key))}
              ariaLabel="상위 그룹 강조 개수"
              disabled={isTopPickDisabled || !topPickEnabled}
              compact
              brandChevron
              className="w-[42px] shrink-0"
            />
          </div>
          <DepthStairSelect
            depth={topPickDepth + 1}
            labels={depthMetricLabels}
            label="상위 그룹 강조 단계"
            onChange={onChangeTopPickDepth}
            disabled={isTopPickDisabled || !topPickEnabled}
            maxSelectableIndex={Math.min(topPickMaxSelectableDepth, selectableDepth) - 1}
            single
            blockedHint={label => selectableDepth < depthLabelCount
              ? `현재 분류에는\n${label} 단계가 없습니다.`
              : `**${settingNumber('depthLevel')}) 그룹 분류 깊이**에서\n더 깊은 그룹 단계를 선택하면\n활성화됩니다.`}
          />
        </div>
      </div>
      {isTopPickDisabled && (
        <div
          className="absolute inset-0 z-10 cursor-not-allowed"
          onPointerEnter={e => setTopPickSectionHint(cursorHintFrom(e))}
          onPointerMove={e => setTopPickSectionHint(cursorHintFrom(e))}
          onPointerLeave={() => setTopPickSectionHint(null)}
          onPointerDown={e => {
            e.preventDefault()
            setTopPickSectionHint(cursorHintFrom(e))
          }}
        />
      )}
      {isTopPickDisabled && topPickSectionHint && (
        <CursorHintBubble hint={topPickSectionHint}>
          <span className="inline-block whitespace-nowrap font-bold">{settingNumber('depthLevel')}) 그룹 분류 깊이</span> 토글을 켜면<br />활성화됩니다.
        </CursorHintBubble>
      )}
    </div>
  )
}
