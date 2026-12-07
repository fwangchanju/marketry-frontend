import { MEMBER_DEFAULTS } from './settingDefaults.ts'
import { settingItemName } from './settingsSchema.ts'
import { marketValueSliderSteps } from './marketValueTier.ts'
import type { TelegramImageLegacySetting } from '../api/adminTelegram.ts'
import type { TelegramImageValues } from '../hooks/useTelegramImageSetting.ts'

// 텔레그램 발송값은 관리 기본값처럼 항목 이름만 쓴다(tierRangeMinValue 등, 2026-12-07). 그 전 저장값은 'heatmap.' 앞머리가 붙어 있어 읽을 때 뗀다.
export function telegramPreferenceItems(preferences: Record<string, unknown>): Record<string, unknown> {
  const items: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(preferences)) {
    const item = key.startsWith('heatmap.') ? key.slice('heatmap.'.length) : key
    if (!Object.hasOwn(items, item) || item === key) items[item] = value
  }
  return items
}

// 텔레그램 판은 한국 MARKETRY 화면이다. 저장 이름(korea.marketry.항목)에서 항목 이름을 뽑아 발송값을 찾는다.
export function resolveTelegramPreference<T>(capture: boolean, values: Record<string, unknown> | undefined, key: string, fallback: T): T {
  if (!capture || !values) return fallback
  const items = telegramPreferenceItems(values)
  const item = key.startsWith('korea.marketry.') ? key.slice('korea.marketry.'.length) : settingItemName(key)
  return Object.hasOwn(items, item) ? items[item] as T : fallback
}

// 별도 발송값이 아직 없을 때 렌더러 소유자 설정의 기본값과 옛 범위 인덱스를 현재 표시값으로 풀어낸다.
export function legacyTelegramImageValues(legacy: TelegramImageLegacySetting): TelegramImageValues {
  const p = legacy.preferences
  // 소유자 저장값은 korea.marketry.항목 이름이다.
  const get = (item: string, fallback: unknown) => Object.hasOwn(p, `korea.marketry.${item}`) ? p[`korea.marketry.${item}`] : fallback
  const base = legacy.tiers
  const steps = marketValueSliderSteps(base)
  const defaultMin = Math.max(0, base.length - 3)
  const legacyMin = Number(get('tierRangeMinIndex', -1))
  const legacyMax = Number(get('tierRangeMaxIndex', -1))
  const minIndex = legacyMin >= 0 ? legacyMin : defaultMin
  const maxIndex = legacyMax >= 0 ? legacyMax : base.length - 1
  const rawMin = Number(get('tierRangeMinValue', -1))
  const rawMax = get('tierRangeMaxValue', -1) as number | null
  const min = rawMin >= 0 ? rawMin : (base[minIndex]?.thresholdValue ?? 0)
  const max = rawMax !== -1 ? rawMax : (base[maxIndex + 1]?.thresholdValue ?? null)
  const stepMin = steps.findLastIndex(tier => tier.thresholdValue <= min)
  const stepMax = Math.max(stepMin, steps.findLastIndex(tier => max === null || tier.thresholdValue < max))
  const metric = get('activeDepthMetric', MEMBER_DEFAULTS.depthMetric)
  const mode = get('stockLabelModeIndex', MEMBER_DEFAULTS.stockLabelModeIndex)
  const count = get('topPickCount', MEMBER_DEFAULTS.topPickCount)
  const color = get('strongIndustryColor', MEMBER_DEFAULTS.strongIndustryColor)
  return {
    preferences: {
      tierRangeMinValue: steps[stepMin]?.thresholdValue ?? 0,
      tierRangeMaxValue: steps[stepMax + 1]?.thresholdValue ?? null,
      sectorFilterEnabled: get('sectorFilterEnabled', MEMBER_DEFAULTS.sectorFilterEnabled),
      sectorLevelEnabled: get('sectorLevelEnabled', MEMBER_DEFAULTS.sectorLevelEnabled),
      selectedMaxDepth: get('selectedMaxDepth', MEMBER_DEFAULTS.maxDepth),
      activeDepthMetric: metric,
      depthMetricEnabled: get('depthMetricEnabled', metric !== null),
      depthMetricMinIndex: get('depthMetricMinIndex', MEMBER_DEFAULTS.depthMetricMinIndex),
      depthMetricMaxIndex: get('depthMetricMaxIndex', MEMBER_DEFAULTS.depthMetricMaxIndex),
      boxSizeMarketCapRatio: get('boxSizeMarketCapRatio', MEMBER_DEFAULTS.boxSizeMarketCapRatio),
      stockLabelModeIndex: mode,
      stockLabelEnabled: get('stockLabelEnabled', mode !== 0),
      decimalPlacesIndex: get('decimalPlacesIndex', MEMBER_DEFAULTS.decimalPlacesIndex),
      strongIndustryColor: color === '#eab308' ? MEMBER_DEFAULTS.strongIndustryColor : color,
      topPickDepth: get('topPickDepth', MEMBER_DEFAULTS.topPickDepth),
      topPickCount: count,
      topPickEnabled: get('topPickEnabled', count !== 0),
    },
    excludedSectors: legacy.excludedSectors,
  }
}
