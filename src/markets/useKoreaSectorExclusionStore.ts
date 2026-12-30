import { useEffect, useMemo } from 'react'
import { useTransientSetting } from '@/hooks/useTransientSetting'
import { usePageSetting } from '@/hooks/usePageSetting'
import { useSession } from '@/hooks/useSession'
import { saveMineExclusion } from '@/hooks/useSectorExclusion'
import { useTelegramCaptureSetting } from '@/hooks/useTelegramImageSetting'
import type { HeatmapResponse, HeatmapSectorNode } from '@/types/api'
import { profileSettingKey } from '@/utils/settingsSchema'
import { excludedNamesForPaths } from '@/utils/excludedSectorPaths'
import { findSectorPath } from '@/utils/sectorExclusion'

// 내 기준 제외 목록을 서버 값으로 채운 상태를 화면 메모리에만 기억한다. 새로고침하면 다시 채운다.
let lastSeededExclusionKey: string | null = null

// 내 기준 제외 목록의 기본값. 예방 조치: 매 렌더 새 Map을 넘기면 useTransientSetting 스냅샷이 계속 바뀌어 무한 렌더가 될 수 있다.
// 거래소 모드 제외 목록에서 실제로 무한 렌더가 난 적이 있다.
// 지우지 말 것: 이 상수는 같은 패턴의 무한 렌더를 막는 예방 장치다. 빈 Map을 다시 인라인으로 넘기지 말 것.
const EMPTY_MINE_EXCLUSIONS = new Map<number, string>()
// 제외 그룹의 기본값은 "없음"이다(2026-12-11 사용자 결정). 매 렌더 새 배열을 넘기면 무한 렌더가 될 수 있으니 인라인으로 바꾸지 말 것.
const NO_EXCLUSIONS: string[] = []

// sectorId -> "상위 - 하위" 형태의 전체 경로. "이 섹터가 제외 목록에 있는지"만 관리하고,
// 실제로 화면에서 걸러낼지는 별도의 sectorFilterEnabled 마스터 스위치가 결정한다.
function seedExcludedSectorNames(
  nodes: HeatmapSectorNode[],
  ancestors: string[] = [],
  out: Map<number, string> = new Map(),
) {
  for (const node of nodes) {
    const path = [...ancestors, node.sectorName]
    if (node.isExcluded) out.set(node.sectorId, path.join(' > '))
    seedExcludedSectorNames(node.children, path, out)
  }
  return out
}

function seedExcludedSectorKeys(nodes: HeatmapSectorNode[], out: string[] = []): string[] {
  for (const node of nodes) {
    if (node.isExcluded && node.stableKey) out.push(node.stableKey)
    seedExcludedSectorKeys(node.children, out)
  }
  return out
}

function excludedNamesForStableKeys(nodes: HeatmapSectorNode[], keys: string[]): Map<number, string> {
  const selected = new Set(keys)
  const result = new Map<number, string>()
  const walk = (items: HeatmapSectorNode[], ancestors: string[] = []) => {
    for (const node of items) {
      const path = [...ancestors, node.sectorName]
      if (node.stableKey && selected.has(node.stableKey)) result.set(node.sectorId, path.join(' > '))
      walk(node.children, path)
    }
  }
  walk(nodes)
  return result
}

function stableKeyForSectorId(nodes: HeatmapSectorNode[], sectorId: number): string | null {
  for (const node of nodes) {
    if (node.sectorId === sectorId) return node.stableKey ?? null
    const key = stableKeyForSectorId(node.children, sectorId)
    if (key) return key
  }
  return null
}

// 한국의 제외 업종을 저장하고 읽는 곳. 내 기준은 서버의 업종, MARKETRY는 계정 설정의 고정 키, 거래소는 계정 설정의 그룹 이름이다(비로그인은 화면 메모리).
export function useKoreaSectorExclusionStore({ data, rootNodes, isMine, isMarketry, isLoggedIn, readOnly, isTelegramCapture, sectorFilterEnabled }: {
  data: HeatmapResponse | undefined
  rootNodes: HeatmapSectorNode[]
  isMine: boolean
  isMarketry: boolean
  isLoggedIn: boolean
  readOnly: boolean
  isTelegramCapture: boolean
  sectorFilterEnabled: boolean
}) {
  const { data: session } = useSession()
  const telegramCaptureSetting = useTelegramCaptureSetting()
  const [mineExcludedSectorNames, setMineExcludedSectorNames] = useTransientSetting<Map<number, string>>(
    'heatmap.excludedSectorNames.mine', EMPTY_MINE_EXCLUSIONS,
  )
  // 새로 받아온 (market, source) 조합의 데이터가 처음 도착했을 때만 서버 isExcluded로 시드하고,
  // 그 뒤 60초 백그라운드 재조회가 로컬에서 방금 토글한 상태를 덮어쓰지 않게 한다(fire-and-forget 저장이라
  // 서버 반영 전에 재조회가 먼저 도착할 수 있음).
  // 거래소 제외 목록은 그룹 이름으로 저장한다(거래소 그룹에는 고정 키가 없다). 로그인은 계정, 비로그인은 화면 메모리다(usePageSetting).
  const [exchangeExcludedNames, setExchangeExcludedNames] = usePageSetting<string[]>(
    profileSettingKey('exchange', 'heatmap.excludedSectorNames'), NO_EXCLUSIONS,
  )
  const exchangeExcludedSectorNames = useMemo(() => excludedNamesForPaths(rootNodes, exchangeExcludedNames), [rootNodes, exchangeExcludedNames])

  const [savedMarketryExcludedKeys, setSavedMarketryExcludedKeys] = usePageSetting<string[]>(
    profileSettingKey('marketry', 'heatmap.excludedSectorKeys'), NO_EXCLUSIONS,
  )
  const [guestMarketryExcludedKeys, setGuestMarketryExcludedKeys] = useTransientSetting<string[]>(
    'heatmap.excludedSectorKeys.marketry.guest', savedMarketryExcludedKeys,
  )
  const marketryExcludedSectorNames = useMemo(
    () => excludedNamesForStableKeys(rootNodes, isLoggedIn ? savedMarketryExcludedKeys : guestMarketryExcludedKeys),
    [rootNodes, isLoggedIn, savedMarketryExcludedKeys, guestMarketryExcludedKeys],
  )
  const excludedSectorNames = isMarketry ? marketryExcludedSectorNames : isMine ? mineExcludedSectorNames : exchangeExcludedSectorNames
  const setExcludedSectorNames = isMarketry
    ? (next: (previous: Map<number, string>) => Map<number, string>) => {
      const value = next(marketryExcludedSectorNames)
      const keys = [...value.keys()].map(id => stableKeyForSectorId(rootNodes, id)).filter((key): key is string => key !== null)
      if (isLoggedIn) setSavedMarketryExcludedKeys(keys)
      else setGuestMarketryExcludedKeys(keys)
    }
    : isMine
      ? setMineExcludedSectorNames
      : (next: (previous: Map<number, string>) => Map<number, string>) => {
        const value = next(exchangeExcludedSectorNames)
        // 지금 시장(KOSPI 등)에 없는 그룹의 선택은 그대로 남긴다.
        const hidden = exchangeExcludedNames.filter(name => ![...exchangeExcludedSectorNames.values()].includes(name))
        setExchangeExcludedNames([...hidden, ...value.values()])
      }

  useEffect(() => {
    if (!data) return
    if (readOnly) return
    // 내 기준의 서버 isExcluded 값은 분류 데이터가 기준이다. MARKETRY 제외 목록은 stable key로
    // 프로필 설정에 저장하므로 업로드된 트리의 numeric ID를 다시 저장하지 않는다.
    if (!isMine) return
    const seedKey = `mine:${session?.userId ?? 'anonymous'}`
    try {
      if (lastSeededExclusionKey === seedKey) return
      lastSeededExclusionKey = seedKey
    } catch {
      // 기억하지 못해도 다음 트리 응답 때 서버 값으로 다시 채운다.
    }
    setMineExcludedSectorNames(seedExcludedSectorNames(data.items, []))
  }, [data, isMine, session?.userId, setMineExcludedSectorNames, readOnly])

  const captureExcluded = telegramCaptureSetting.data?.values?.excludedSectors
  const snapshotExcludedSectorNames = readOnly && data
    ? isTelegramCapture
      ? excludedNamesForStableKeys(data.items, captureExcluded?.map(([key]) => key) ?? seedExcludedSectorKeys(data.items))
      : marketryExcludedSectorNames
    : excludedSectorNames

  const excludedSectorIds = useMemo(
    () => sectorFilterEnabled
      ? new Set(isTelegramCapture && captureExcluded
        ? excludedNamesForStableKeys(rootNodes, captureExcluded.map(([key]) => key)).keys()
        : excludedSectorNames.keys())
      : new Set<number>(),
    [sectorFilterEnabled, excludedSectorNames, isTelegramCapture, captureExcluded, rootNodes],
  )
  const addName = (sectorId: number, name: string) => setExcludedSectorNames(prev => new Map(prev).set(sectorId, name))
  const deleteName = (sectorId: number) => setExcludedSectorNames(prev => {
    const next = new Map(prev)
    next.delete(sectorId)
    return next
  })
  const exclude = (sectorId: number, sectorName: string) => {
    const path = findSectorPath(rootNodes, sectorId)
    addName(sectorId, path ? path.join(' > ') : sectorName)
    // 서버에는 내 기준(본인 데이터)일 때만 저장한다. MARKETRY·거래소는 계정 설정, 비로그인은 이 탭에만 남는다.
    if (isMine) saveMineExclusion('KOREA', sectorId, true, () => deleteName(sectorId))
  }
  const remove = (sectorId: number) => {
    const name = excludedSectorNames.get(sectorId)
    deleteName(sectorId)
    if (isMine) saveMineExclusion('KOREA', sectorId, false, () => { if (name !== undefined) addName(sectorId, name) })
  }
  // 텔레그램 이미지 설정에 남길 [고정 키, 이름].
  const snapshotExcludedSectors = Array.from(snapshotExcludedSectorNames.entries()).flatMap(([id, name]) => {
    const stableKey = stableKeyForSectorId(rootNodes, id)
    return stableKey ? [[stableKey, name] as [string, string]] : []
  })
  return { names: excludedSectorNames, excludedIds: excludedSectorIds, exclude, remove, snapshotExcludedSectors }
}
