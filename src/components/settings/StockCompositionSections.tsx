import { TIER_RANGE_SLOTS, type TierRangeSlot } from '@/utils/tierRangeSlot'
import type { MarketValueTierItem } from '@/types/api'
import { SettingTitle, SettingDescription } from '@/components/settings/SettingItemParts'
import { RangeSlider } from '@/components/settings/SettingsSliders'

// 시가총액(원)을 "200조"·"5,000억"처럼 읽기 쉬운 단위로 적는다.
function toWonLabel(won: number): string {
  if (won >= 1e12) return `${(won / 1e12).toLocaleString('ko-KR')}조`
  return `${(won / 1e8).toLocaleString('ko-KR')}억`
}

// 고른 범위의 이름과 막대. 잠근 채로 보여 주는 HOME 설정창도 같이 쓴다.
export function MarketValueRangeControl({ tiers, tierRangeMinIndex, tierRangeMaxIndex, onChangeTierRange, countLabel }: {
  tiers: MarketValueTierItem[]
  tierRangeMinIndex: number
  tierRangeMaxIndex: number
  onChangeTierRange: (minIndex: number, maxIndex: number) => void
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
        minGap={1}
        minAriaLabel={countLabel !== undefined ? '가장 큰 종목 순위' : '최대 시가총액 구간'}
        maxAriaLabel={countLabel !== undefined ? '가장 작은 종목 순위' : '최소 시가총액 구간'}
        onChange={(left, right) => onChangeTierRange(lastTierIndex - right + 1, lastTierIndex - left)}
        disabled={tiers.length === 0}
      />
    </div>
  )
}

export function SettingsMarketValueSection({
  tiers,
  tierRangeMinIndex,
  tierRangeMaxIndex,
  onChangeTierRange,
  slot,
  onChangeSlot,
  showDivider = true,
  countLabel,
}: {
  // 오름차순(소→초) 정렬된 시가총액 구간 정의 — GET /map/value-tiers 조회 결과(useMarketValueTiers).
  // 아직 로딩 전이면 빈 배열.
  tiers: MarketValueTierItem[]
  // tiers 배열 기준 인덱스. 이 구간(포함) 밖의 시가총액 등급은 히트맵에서 제외된다.
  tierRangeMinIndex: number
  tierRangeMaxIndex: number
  onChangeTierRange: (minIndex: number, maxIndex: number) => void
  // 범위 세 벌 중 켜진 번호. 누르면 그 번호에 기억된 범위로 바뀌고, 막대를 옮기면 켜진 번호의 범위가 바뀐다(2026-12-30 사용자 결정).
  // 한국만 준다. 없으면 번호를 그리지 않는다.
  slot?: TierRangeSlot
  onChangeSlot?: (slot: TierRangeSlot) => void
  // 위에 구분선(border-t)을 그릴지 — 고정된 Mode 칸 바로 다음에 올 때(지도 페이지)는
  // false로 꺼서 이중 구분선을 피한다.
  showDivider?: boolean
  // 시가총액 순위로 나누는 시장(일본·대만·미국)이 고른 범위의 이름. 있으면 금액 대신 이 이름을 보여 준다. 제목에는 어느 국가도 화폐 단위를 적지 않는다(2027-01-01 사용자 결정).
  countLabel?: string
}) {
  return (
    <div className={`settings-market-value flex flex-col text-ui-white ${showDivider ? 'mt-6 pt-8' : 'pt-3'}`}>
      <div className="flex items-center justify-between text-[15px]">
        <p className="flex items-center">
        <SettingTitle draftKeys={['heatmap.tierRangeMinIndex', 'heatmap.tierRangeMaxIndex', 'heatmap.tierRangeMinValue', 'heatmap.tierRangeMaxValue', 'heatmap.tierRange2MinValue', 'heatmap.tierRange2MaxValue', 'heatmap.tierRange3MinValue', 'heatmap.tierRange3MaxValue']}>시가총액 범위</SettingTitle>
        </p>
        {/* 스위치 모양이면 청록이 켜짐으로 읽혀 범위를 바꿔 뒀는지 알 수 없어, 번호를 나란히 둔다(2027-01-01 3번 추가). 고른 번호는 모두 다른 버튼의 고른 색과 같은 청록 동그라미다(2026-12-30 사용자 지시). */}
        {slot !== undefined && onChangeSlot && (
          <div role="radiogroup" aria-label="시가총액 범위 번호" className="-mr-1.5 flex shrink-0 items-center gap-1">
            {TIER_RANGE_SLOTS.map(value => (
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
        )}
      </div>
      <SettingDescription>{countLabel !== undefined ? '전일 종가 시총이 큰 순서로 지도에 넣을 종목' : '지도를 구성할 종목의 전일 종가 시총'}</SettingDescription>
      <div className="flex min-h-[90px] flex-1 items-center pb-3 text-sm">
        <MarketValueRangeControl tiers={tiers} tierRangeMinIndex={tierRangeMinIndex} tierRangeMaxIndex={tierRangeMaxIndex} onChangeTierRange={onChangeTierRange} countLabel={countLabel} />
      </div>
    </div>
  )
}
