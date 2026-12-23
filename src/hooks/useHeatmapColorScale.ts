import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getHeatmapScale } from '@/api/heatmap'
import { getCustomScale } from '@/api/custom'
import { heatmapKeys, customHeatmapKeys } from './queryKeys'
import { STATIC_REFERENCE_CACHE } from './cacheConfig'
import { useIsLoggedIn } from './useSession'
import { useCustomPreferences } from './useCustomPreferences'
import { COLOR_SCALE_SETTING_KEY } from '@/utils/settingsSchema'
import type { ColorScaleConfig } from '@/utils/heatmapColorScale'

// 히트맵 박스/범례 등락률 컬러 스케일 설정 — 처음 한 번만 시드용으로 쓰인다. 편집하는 동안은
// SUMMARY·MAP·GRAPH가 공유하는 메모리 colorScaleDraft가 실제 렌더 소스다.
//
// 비로그인은 공개 기본값(GET /map/scale)을, 로그인 사용자는 계정 설정에 저장한 값을 쓴다(2026-12-11).
// 계정 설정에 없으면 예전 자리에 저장한 값(GET /custom/scale)을 쓴다.
export function useHeatmapColorScale() {
  const isLoggedIn = useIsLoggedIn()
  const { data: preferences, isError } = useCustomPreferences()
  const query = useQuery<ColorScaleConfig>({
    queryKey: isLoggedIn ? customHeatmapKeys.scale() : heatmapKeys.scale(),
    queryFn: isLoggedIn ? getCustomScale : getHeatmapScale,
    ...STATIC_REFERENCE_CACHE,
  })
  const stored = useMemo(() => {
    const saved = isLoggedIn ? preferences?.[COLOR_SCALE_SETTING_KEY] as Partial<ColorScaleConfig> | null | undefined : null
    return Array.isArray(saved?.thresholds) ? saved as ColorScaleConfig : null
  }, [isLoggedIn, preferences])
  // 계정 설정을 받기 전에는 값을 정하지 않는다(옛 값이 먼저 보이지 않게).
  const isWaiting = isLoggedIn && preferences === undefined && !isError
  return { data: isWaiting ? undefined : query.data && (stored ?? query.data) }
}
