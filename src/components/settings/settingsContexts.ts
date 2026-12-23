import { createContext, useContext } from 'react'
import { useHasDraftForKeys } from '@/utils/settingsDraft'
import { MINE_COLOR_SETTING_KEYS, profileSettingKey, type SettingsProfile } from '@/utils/settingsSchema'

// 설정 반영 때 설정창 전체에 로딩 화면을 잠깐 덮는 실행기 — 저장·되돌리기와 같은 로딩 화면을 하위 항목(색상 초기화 등)도 쓰게 한다.
export const SettingsFeedbackContext = createContext<(action: () => void) => void>(action => action())

// 지금 설정창이 보여 주는 분류(MARKETRY·거래소·내 기준). 항목의 저장 이름을 이 분류의 이름으로 바꿔 변경 여부를 볼 때 쓴다.
export const SettingsProfileContext = createContext<SettingsProfile | null>(null)
// 저장 아이콘이 있는 설정창(저장해야 반영되는 설정)에서만 변경 점을 보여 준다. 일본 지도처럼 바꾸는 즉시 저장되는 화면은 저장하지 않은 변경이 없고,
// 다른 화면에서 바꾼 임시값이 같은 이름의 항목에 점으로 새지 않게 한다.
export const SettingsDraftDotsContext = createContext(true)
// 한국 설정 이름으로 적어 둔 항목의 변경 점을 다른 저장 이름(일본 지도 설정 등)으로 찾게 한다. 없으면 한국 설정 이름 그대로 본다.
export const SettingsDraftKeyMapContext = createContext<Readonly<Record<string, string>> | null>(null)

// 저장하지 않은 변경이 있는 항목의 제목 오른쪽 위에 찍는 작은 점. 상단 저장 아이콘·분류 배지의 점과 같은 청록이고, 글자 옆이라 더 작다(4px).
// draftKeys는 그 항목이 쓰는 저장 이름이다. 분류별 저장 이름은 지금 분류 것만 본다.
export function useSettingDraftDot(
  draftKeys: readonly string[],
  // 탭 목록은 아래 문맥 제공자 바깥에 있어 설정창이 값을 직접 넘긴다. 항목 제목은 문맥에서 읽는다.
  given?: { profile: SettingsProfile | null; dotsEnabled: boolean; keyMap: Readonly<Record<string, string>> | null },
) {
  const contextProfile = useContext(SettingsProfileContext)
  const contextDotsEnabled = useContext(SettingsDraftDotsContext)
  const contextKeyMap = useContext(SettingsDraftKeyMapContext)
  const profile = given ? given.profile : contextProfile
  const dotsEnabled = given ? given.dotsEnabled : contextDotsEnabled
  const keyMap = given ? given.keyMap : contextKeyMap
  const keys = keyMap
    ? draftKeys.map(key => keyMap[key] ?? MINE_COLOR_SETTING_KEYS[key] ?? key)
    : profile === null ? draftKeys : draftKeys.flatMap(key => [key, profileSettingKey(profile, key)])
  const hasDraft = useHasDraftForKeys(keys, keyMap ? undefined : profile ?? undefined)
  return dotsEnabled && hasDraft
}
