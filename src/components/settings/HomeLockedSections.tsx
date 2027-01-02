import { LoadNote } from '@/components/LoadState'
import MarketFlagIcon from '@/components/MarketFlagIcon'
import { SettingDescription, SettingTitle } from '@/components/settings/SettingItemParts'
import { SettingsStockSizeSelector } from '@/components/settings/StockBoxSections'
import { MarketValueRangeControl } from '@/components/settings/StockCompositionSections'
import { useDefaultPreferences } from '@/hooks/useDefaultPreferences'
import { useMarketValueTiers } from '@/hooks/useMarketValueTiers'
import { KOREA_FLAG, flagOfSnapshotMarket, type MarketFlag } from '@/utils/marketFlag'
import { valueRangeIndexes } from '@/utils/marketValueRange'
import { marketValueSliderSteps } from '@/utils/marketValueTier'
import { SNAPSHOT_MARKET_LIST } from '@/utils/markets'
import { settingDefaultsFor } from '@/utils/settingDefaults'
import { snapshotCountSelection, snapshotMarketValueSteps } from '@/utils/snapshotMarketValue'

// 저장한 기본값이 없을 때 서버(HomeSummarySettings)가 쓰는 한국의 하한.
const DEFAULT_KOREA_MIN = 500_000_000_000
const SNAPSHOT_TIERS = snapshotMarketValueSteps([])
const ignoreChange = () => {}

// HOME 설정창의 종목 탭 — HOME이 어떤 설정으로 계산됐는지 MAP의 종목 탭 모양으로 보여 주기만 하고 바꾸지 못하게 잠근다(2027-01-02 사용자 결정).
// HOME은 누구에게나 DEFAULT로 계산한 값이라 회원의 설정이 아니라 DEFAULT를 읽는다.
export function HomeLockedSections() {
  const defaults = useDefaultPreferences()
  const valueTiers = useMarketValueTiers()
  if (!defaults.data || !valueTiers.data) {
    return <div className="settings-empty-message"><LoadNote state={defaults.isError || valueTiers.isError ? 'error' : 'loading'} className="text-ui-muted" /></div>
  }
  const marketry = defaults.data.marketry ?? {}
  const numberOf = (key: string) => (typeof marketry[key] === 'number' ? marketry[key] : null)
  const koreaTiers = marketValueSliderSteps(valueTiers.data)
  const rows: { flag: MarketFlag; control: Omit<Parameters<typeof MarketValueRangeControl>[0], 'onChangeTierRange'> }[] = []
  const korea = valueRangeIndexes(koreaTiers, numberOf('tierRangeMinValue') ?? DEFAULT_KOREA_MIN, numberOf('tierRangeMaxValue'))
  rows.push({ flag: KOREA_FLAG, control: { tiers: koreaTiers, tierRangeMinIndex: korea.minIndex, tierRangeMaxIndex: korea.maxIndex } })
  for (const { id } of SNAPSHOT_MARKET_LIST) {
    const prefix = `${id.toLowerCase()}.`
    const { minIndex, maxIndex, label } = snapshotCountSelection(prefix, marketry[`${prefix}tierRangeMinValue`], marketry[`${prefix}tierRangeMaxValue`])
    rows.push({ flag: flagOfSnapshotMarket(id), control: { tiers: SNAPSHOT_TIERS, tierRangeMinIndex: minIndex, tierRangeMaxIndex: maxIndex, countLabel: label } })
  }
  return (
    <div data-home-settings className="cursor-not-allowed">
      <div inert className="settings-locked">
        <div className="mb-6 pt-3 pb-4 text-sm text-ui-white">
          <p className="flex items-center text-[15px]"><SettingTitle>시가총액 범위</SettingTitle></p>
          <SettingDescription>지도를 구성할 종목의 전일 종가 시총</SettingDescription>
          {rows.map(({ flag, control }) => (
            // 막대 아래에 늘 있는 눈금 글자 자리(20px)는 여기서 쓰지 않아 당긴다.
            <div key={flag} className="mt-2.5 -mb-5 grid grid-cols-[24px_minmax(0,1fr)] items-end gap-x-1 [&_.settings-slider-control]:!ml-3 [&_.settings-slider-control]:!w-auto">
              <MarketFlagIcon flag={flag} className="mb-5 !h-3.5" />
              <MarketValueRangeControl {...control} onChangeTierRange={ignoreChange} />
            </div>
          ))}
        </div>
        <SettingsStockSizeSelector marketCapRatio={numberOf('boxSizeMarketCapRatio') ?? settingDefaultsFor(false).boxSizeMarketCapRatio} onChangeMarketCapRatio={ignoreChange} />
      </div>
    </div>
  )
}
