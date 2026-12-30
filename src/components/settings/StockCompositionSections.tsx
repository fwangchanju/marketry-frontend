import type { TierRangeSlot } from '@/utils/tierRangeSlot'
import { currencyCode, type CurrencyUnit } from '@/utils/currencyUnit'
import { SUSPENDED_EXCLUDE_HINT, SUSPENDED_SECTOR_NAME } from '@/utils/protectedSector'
import { toCount } from '@/utils/format'
import ScrollArea from '@/components/ScrollArea'
import type { StockChangeChoice, StockChangeSectionState } from '@/markets/stockChangeFilter'
import SettingsSegmentedControl from '@/components/SettingsSegmentedControl'
import { ReturnArrowIcon } from '@/components/icons/AppIcons'
import type { MarketValueTierItem } from '@/types/api'
import { appConfirm } from '@/utils/appDialogBus'
import { SettingPlainTitle, SettingTitle, SettingDescription, SettingChangeDot, SettingNotSavedMark } from '@/components/settings/SettingItemParts'
import { RangeSlider } from '@/components/settings/SettingsSliders'
import { ToggleSwitch } from '@/components/settings/ToggleSwitch'
import type { ExcludedSector } from '@/utils/sectorExclusion'

// 제외 업종 툴팁 — 맨 위에 `제외 업종`, 아래에 이름 전체 경로("대분류 > 중분류 > 소분류")를 보여 준다. 목록에서 이름이 말줄임표로 잘려도 여기서 전체를 읽을 수 있다.
const excludedSectorHint = (sectorName: string, coveredByParent: boolean, stockCount: number | null) =>
  `제외 그룹\n${sectorName}${coveredByParent ? '\n~~상위 그룹도 제외됨~~' : ''}${stockCount === 0 ? '\n~~현재 조건에서 제외되는 종목이 없습니다.~~' : ''}`

// 시가총액(원)을 "200조"·"5,000억"처럼 읽기 쉬운 단위로 적는다.
function toWonLabel(won: number): string {
  if (won >= 1e12) return `${(won / 1e12).toLocaleString('ko-KR')}조`
  return `${(won / 1e8).toLocaleString('ko-KR')}억`
}

const NO_TICK_LABELS: string[] = []

export function SettingsMarketValueSection({
  tiers,
  tierRangeMinIndex,
  tierRangeMaxIndex,
  onChangeTierRange,
  slot,
  onChangeSlot,
  showDivider = true,
  currencyUnit = '원',
  countLabel,
}: {
  isMine: boolean
  // 오름차순(소→초) 정렬된 시가총액 구간 정의 — GET /map/value-tiers 조회 결과(useMarketValueTiers).
  // 아직 로딩 전이면 빈 배열.
  tiers: MarketValueTierItem[]
  // tiers 배열 기준 인덱스. 이 구간(포함) 밖의 시가총액 등급은 히트맵에서 제외된다.
  tierRangeMinIndex: number
  tierRangeMaxIndex: number
  onChangeTierRange: (minIndex: number, maxIndex: number) => void
  // 범위 두 벌 중 켜진 번호. 누르면 그 번호에 기억된 범위로 바뀌고, 막대를 옮기면 켜진 번호의 범위가 바뀐다(2026-12-30 사용자 결정).
  slot: TierRangeSlot
  onChangeSlot: (slot: TierRangeSlot) => void
  // 위에 구분선(border-t)을 그릴지 — 고정된 Mode 칸 바로 다음에 올 때(지도 페이지)는
  // false로 꺼서 이중 구분선을 피한다.
  showDivider?: boolean
  // 제목에 한 번 적는 화폐 단위.
  currencyUnit?: CurrencyUnit
  // 시가총액 순위로 나누는 시장(일본·대만·미국)이 고른 범위의 이름. 있으면 금액 대신 이 이름을 보여 주고 제목에 화폐 단위를 적지 않는다.
  countLabel?: string
}) {
  // 저장 인덱스는 작은 금액부터, 화면은 큰 금액부터 표시한다.
  const lastTierIndex = Math.max(tiers.length - 1, 0)
  // 눈금은 금액 한 점이다 — 왼쪽 끝은 상한 없음, 그다음부터 칸마다의 하한 금액(큰 것부터), 오른쪽 끝은 0이다.
  // 그래서 어느 손잡이든 같은 눈금이면 같은 금액을 뜻한다. 등급 이름(대형주 등)은 적지 않는다(2026-12-11 사용자 결정).
  const edgeOf = (tierIndex: number) => lastTierIndex - tierIndex + 1
  const selectedLower = tiers[tierRangeMinIndex]?.thresholdValue
  const selectedUpper = tiers[tierRangeMaxIndex + 1]?.thresholdValue
  const selectedRangeLabel = countLabel !== undefined ? countLabel
    : selectedLower === undefined ? ''
    : selectedLower === 0 && selectedUpper === undefined ? '전체 시가총액'
    : selectedLower === 0 ? `${toWonLabel(selectedUpper!)} 미만`
    : selectedUpper === undefined ? `${toWonLabel(selectedLower)} 이상`
    : `${toWonLabel(selectedUpper)} 미만 ~ ${toWonLabel(selectedLower)} 이상`

  return (
    <div className={`settings-market-value flex flex-col text-ui-white ${showDivider ? 'mt-6 pt-8' : 'pt-3'}`}>
      <div className="flex items-center justify-between text-[15px]">
        <p className="flex items-center">
        <SettingTitle draftKeys={['heatmap.tierRangeMinIndex', 'heatmap.tierRangeMaxIndex', 'heatmap.tierRangeMinValue', 'heatmap.tierRangeMaxValue', 'heatmap.tierRange2MinValue', 'heatmap.tierRange2MaxValue', 'heatmap.tierRangeSlot']}>{countLabel !== undefined ? '시가총액 범위' : `시가총액 범위 (${currencyCode(currencyUnit)})`}</SettingTitle>
        </p>
        {/* 스위치 모양이면 청록이 켜짐으로 읽혀 범위를 바꿔 뒀는지 알 수 없어, 번호 두 개를 나란히 둔다. 고른 번호는 1번과 2번 모두 다른 버튼의 고른 색과 같은 청록 동그라미다(2026-12-30 사용자 지시). */}
        <div role="radiogroup" aria-label="시가총액 범위 번호" className="-mr-1.5 flex shrink-0 items-center gap-1">
          {([0, 1] as const).map(value => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={slot === value}
              aria-label={`${value + 1}번 범위`}
              onClick={() => onChangeSlot(value)}
              className={`relative h-[18px] w-[18px] cursor-pointer appearance-none rounded-full border-0 p-0 text-center text-[12px]/[18px] font-bold tabular-nums shadow-none after:absolute after:-inset-x-0.5 after:-inset-y-1.5 after:content-[''] ${slot === value ? 'bg-brand-surface text-ui-white' : 'bg-transparent text-ui-muted hover:text-ui-white'}`}
            >
              {value + 1}
            </button>
          ))}
        </div>
      </div>
      <SettingDescription>{countLabel !== undefined ? '전일 종가 시총이 큰 순서로 지도에 넣을 종목' : '지도를 구성할 종목의 전일 종가 시총'}</SettingDescription>
      <div className="flex min-h-[90px] flex-1 items-center pb-3 text-sm">
        <div className="settings-slider-control">
          <p className="mb-2 flex min-h-[22px] justify-center text-[13px]/4 text-ui-white" aria-live="polite" aria-atomic="true">
            {selectedRangeLabel && (
              <span className="rounded-[4px] border border-ui-border bg-ui-control px-1.5 py-0.5">
                {selectedRangeLabel}
              </span>
            )}
          </p>
          <RangeSlider
            minIndex={lastTierIndex - tierRangeMaxIndex}
            maxIndex={edgeOf(tierRangeMinIndex)}
            steps={lastTierIndex + 1}
            labels={NO_TICK_LABELS}
            minGap={1}
            showTicks
            minAriaLabel={countLabel !== undefined ? '가장 큰 종목 순위' : '최대 시가총액 구간'}
            maxAriaLabel={countLabel !== undefined ? '가장 작은 종목 순위' : '최소 시가총액 구간'}
            onChange={(left, right) => onChangeTierRange(lastTierIndex - right + 1, lastTierIndex - left)}
            disabled={tiers.length === 0}
          />
        </div>
      </div>
    </div>
  )
}

// 종목 구성 탭의 "등락 방향" — 제목 오른쪽 스위치로 켜고 끈다(끄면 전체 종목). 켜면 상승·하락·아웃퍼폼·언더퍼폼 중 하나를 고른다(2026-12-25 사용자 결정).
// 상승·하락은 0%와, 아웃퍼폼·언더퍼폼은 지수와 비교한다. 비교할 지수가 없으면 뒤의 두 버튼만 이유와 함께 막는다.
// 고른 버튼과 켜기·끄기 모두 저장하지 않고 이 탭의 메모리에만 둔다(모드마다 따로, 2026-12-29 사용자 결정). 항목 높이 180px, 제목 번호는 탭의 번호를 이어서 매긴다.
export function SettingsStockChangeSection({
  enabled,
  onToggle,
  choice,
  onChangeChoice,
  indexUnavailableReason,
}: StockChangeSectionState) {
  const indexBlock = enabled && indexUnavailableReason !== null ? { disabled: true, hint: indexUnavailableReason } : undefined
  return (
    <div className="settings-third-stock-change settings-admin-item h-[180px] text-sm text-ui-white">
      <div className="flex max-w-full items-center justify-between text-[15px] leading-[22px]">
        <div className="flex items-center gap-1">
          <SettingPlainTitle dimmed={!enabled}>등락 방향</SettingPlainTitle>
          <SettingNotSavedMark />
        </div>
        <ToggleSwitch checked={enabled} onChange={onToggle} label="종목 등락 방향" hideLabel />
      </div>
      <SettingDescription dimmed={!enabled}>상승·하락 또는 지수 대비 상승·하락 종목</SettingDescription>
      <div className="settings-button-area flex flex-col justify-center">
        <SettingsSegmentedControl<StockChangeChoice>
          label="종목 등락 방향 필터"
          options={[
            { value: 'rising', label: '상승' },
            { value: 'falling', label: '하락' },
            { value: 'outperform', label: '아웃퍼폼', ...indexBlock },
            { value: 'underperform', label: '언더퍼폼', ...indexBlock },
          ]}
          value={choice}
          onChange={onChangeChoice}
          disabled={!enabled}
          columns={2}
        />
      </div>
    </div>
  )
}

export function SettingsExcludeSection({
  sectorFilterEnabled,
  onToggleSectorFilter,
  excludedSectors,
  onRemoveExcludedSector,
  suspendedStockCount,
  afterStockChange = false,
}: {
  // 개별 섹터를 켜고 끄는 토글이 아니라, "섹터 제외를 적용할지 말지" 자체를 한 번에 켜고 끄는 스위치.
  // 어떤 섹터를 제외 목록에 넣을지는 히트맵에서 우클릭으로 추가/이 목록에서 X로 제거하는 것으로만 관리한다.
  sectorFilterEnabled: boolean
  onToggleSectorFilter: () => void
  excludedSectors: ExcludedSector[]
  onRemoveExcludedSector: (sectorId: number) => void
  // 연속 5거래일 정지로 항상 빼는 종목 수 — 있으면 목록 맨 위에 해제할 수 없는 `거래 정지` 항목으로 보여 준다(업종 제외 스위치와 상관없이 늘 적용된다).
  suspendedStockCount?: number
  afterStockChange?: boolean
}) {
  return (
    <div className={`${afterStockChange ? 'settings-fourth-exclude' : 'settings-second-exclude'} text-ui-white mt-4 pt-6`}>
      <div className="text-sm">
        <ToggleSwitch
          checked={sectorFilterEnabled}
          onChange={onToggleSectorFilter}
          label="그룹 제외"
          labelSuffix={<SettingChangeDot draftKeys={['heatmap.sectorFilterEnabled', 'heatmap.excludedSectorKeys']} />}
          forceLabelWhite
          labelClassName="text-[15px] settings-section-num"

        />
        <SettingDescription dimmed={!sectorFilterEnabled}>그룹 박스를 우클릭 후 제외</SettingDescription>
        <ScrollArea
          className="settings-control-inset settings-exclude-list mt-[7px] h-[92px] max-h-[92px] flex-shrink-0"
        >
            {suspendedStockCount !== undefined && (
              // 업종 제외를 끄거나 켜는 것과 상관없이 항상 제외되므로 흐리게 하지 않고, 눌러도 복원되지 않는다.
              <div
                data-hint={SUSPENDED_EXCLUDE_HINT}
                className="flex h-5 w-full shrink-0 cursor-default items-center gap-1.5 pl-2 pr-1.5 text-[13px] font-medium text-[#f04452]"
              >
                {/* 다른 제외 업종 줄과 같은 자리·크기의 아이콘 — 복원할 수 없는 항목이라 흐리게 해서 이름이 같은 선에서 시작하게 맞춘다. */}
                <ReturnArrowIcon strokeWidth={2.3} className="h-3.5 w-3.5 shrink-0 text-ui-muted" aria-hidden="true" />
                <span className="min-w-0 truncate">{SUSPENDED_SECTOR_NAME}</span>
                <span className="ml-auto shrink-0 tabular-nums text-ui-muted">{toCount(suspendedStockCount)}</span>
              </div>
            )}
            {excludedSectors.map(sector => (
              // 지도 위쪽 이동 경로의 되돌아가기 버튼과 같은 모양 — 이름 앞에 되돌아가기 표시가 붙은 한 버튼이다.
              <button
                key={sector.sectorId}
                type="button"
                onClick={async () => {
                  if (!await appConfirm(`[${sector.sectorName}]\n지도로 복원하시겠습니까?`, { title: '그룹 복원' })) return
                  onRemoveExcludedSector(sector.sectorId)
                }}
                aria-label={`${sector.sectorName} 지도에 다시 표시`}
                data-hint={excludedSectorHint(sector.sectorName, sector.coveredByParent, sector.stockCount)}
                // 업종 제외 스위치를 끄면 목록이 흐려지고 눌리지 않는다(위의 거래 정지 고정 항목은 늘 적용되므로 제외한다).
                inert={!sectorFilterEnabled}
                className={`flex h-5 w-full shrink-0 cursor-pointer items-center justify-start gap-1.5 border-0 bg-transparent pl-2 pr-1.5 text-left text-[13px] font-medium text-ui-white transition-colors hover:bg-[var(--accent)]/35 ${!sectorFilterEnabled ? 'opacity-35' : sector.coveredByParent ? 'opacity-50' : ''}`}
              >
                <ReturnArrowIcon strokeWidth={2.3} className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 truncate">{sector.sectorName}</span>
                {/* 이름이 길면 말줄임표로 줄고 숫자 칸은 그대로 남는다. 상위 업종도 제외된 줄은 줄 전체를 흐리게 하며, 눌러서 복원하는 것은 그대로 된다. */}
                <span className="ml-auto shrink-0 tabular-nums text-ui-muted">{sector.stockCount === null ? '–' : toCount(sector.stockCount)}</span>
              </button>
            ))}
        </ScrollArea>
      </div>
    </div>
  )
}
