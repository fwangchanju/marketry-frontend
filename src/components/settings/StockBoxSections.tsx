import SettingsSectionIcon from '@/components/SettingsSectionIcon'
import { SettingTitle, SettingHelpBubble, SettingDescription } from '@/components/settings/SettingItemParts'
import { SingleRangeInput } from '@/components/settings/SettingsSliders'

export function SettingsStockSizeSelector({
  marketCapRatio,
  onChangeMarketCapRatio,
}: {
  marketCapRatio: number
  onChangeMarketCapRatio: (value: number) => void
}) {
  return (
    <div className="settings-first-stock-size settings-auto-item text-ui-white mb-6 pt-3 pb-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <SettingTitle help className="text-[15px]" draftKeys={['heatmap.boxSizeMarketCapRatio']}>박스 크기</SettingTitle>
          <SettingHelpBubble label="박스 크기" description={"박스 면적은 시가총액^(비율÷100)으로 계산합니다.\n시가총액은 전일 종가 기준입니다.\n0%는 모든 종목을 같은 크기로 표시합니다.\n50%는 시가총액의 제곱근 비율로 표시합니다.\n100%는 시가총액에 비례해 표시합니다."} />
        </div>
      </div>
      <SettingDescription>시가총액이 박스 크기에 반영되는 정도</SettingDescription>
      <div className="settings-slider-control">
        <div className="mb-2 flex h-[22px] items-center justify-between text-ui-muted">
          <SettingsSectionIcon icon="equal-size" className="h-7 w-7 shrink-0" strokeWidth={1.15} />
          <span aria-live="polite" aria-atomic="true" className="rounded-[4px] border border-ui-border bg-ui-control px-1.5 py-0.5 text-[13px]/4 text-ui-white">
            {marketCapRatio}%
          </span>
          <SettingsSectionIcon icon="composition" className="h-7 w-7 shrink-0" strokeWidth={1.15} />
        </div>
        <SingleRangeInput
          min={0}
          max={100}
          step={1}
          value={marketCapRatio}
          smooth={false}
          ariaLabel="박스 크기 시가총액 비율"
          ariaValueText={`${marketCapRatio}%`}
          onChange={onChangeMarketCapRatio}
        />
        <div className="relative mt-1 h-4 text-[13px]/4 text-ui-muted">
          <span className="absolute left-2 -translate-x-1/2 whitespace-nowrap">동일</span>
          <span className="absolute right-2 translate-x-1/2 whitespace-nowrap">비례</span>
        </div>
      </div>
    </div>
  )
}
