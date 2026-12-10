import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getHeatmapScale } from '@/api/heatmap'
import { getCustomScale } from '@/api/custom'
import { heatmapKeys, customHeatmapKeys } from './queryKeys'
import { STATIC_REFERENCE_CACHE } from './cacheConfig'
import { useIsLoggedIn } from './useSession'
import { readBrowserSetting } from '@/utils/browserProfileSettings'
import { COLOR_SCALE_SETTING_KEY } from '@/utils/settingsSchema'
import { useDraftVersion } from '@/utils/settingsDraft'
import type { ColorScaleConfig } from '@/utils/heatmapColorScale'

// 마켓맵 박스/범례 등락률 컬러 스케일 설정 — 처음 한 번만 시드용으로 쓰인다. 편집하는 동안은
// 서머리·맵·그래프가 공유하는 메모리 colorScaleDraft가 실제 렌더 소스다.
//
// 비로그인은 공개 기본값(GET /map/scale)을, 로그인 사용자는 이 브라우저에 저장한 값을 쓴다(2026-12-11).
// 브라우저에 없으면 예전에 계정에 저장한 값(GET /custom/scale)을 쓴다.
export function useHeatmapColorScale() {
  const isLoggedIn = useIsLoggedIn()
  const version = useDraftVersion()
  const query = useQuery<ColorScaleConfig>({
    queryKey: isLoggedIn ? customHeatmapKeys.scale() : heatmapKeys.scale(),
    queryFn: isLoggedIn ? getCustomScale : getHeatmapScale,
    ...STATIC_REFERENCE_CACHE,
  })
  // 저장 버튼을 누르면 version이 올라가 다시 읽는다.
  const stored = useMemo(() => {
    void version
    const saved = isLoggedIn ? readBrowserSetting(COLOR_SCALE_SETTING_KEY).value as Partial<ColorScaleConfig> | null | undefined : null
    return Array.isArray(saved?.thresholds) ? saved as ColorScaleConfig : null
  }, [isLoggedIn, version])
  return { data: query.data && (stored ?? query.data) }
}
