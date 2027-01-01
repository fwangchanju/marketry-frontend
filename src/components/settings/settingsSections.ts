import type { SettingsSectionIconName } from '@/components/SettingsSectionIcon'
import { CALENDAR_DEPTH_KEY } from '@/utils/settingsSchema'

export type SettingsPanelSectionId = 'sheet' | 'composition' | 'industry' | 'adminOps' | 'adminManage' | 'adminBanner' | 'special'
export const ADMIN_ONLY_SECTIONS: ReadonlySet<string> = new Set(['adminOps', 'adminManage', 'adminBanner'])

export interface SettingsPageTab {
  id: SettingsPanelSectionId
  // 그 탭에 속한 항목들의 저장 이름 — 항목 제목의 변경 점과 같은 이름이다. 탭 아이콘 우상단 점이 이 중 하나라도 바뀌었는지 본다.
  draftKeys: readonly string[]
}

const TIER_RANGE_KEYS = ['heatmap.tierRangeMinIndex', 'heatmap.tierRangeMaxIndex', 'heatmap.tierRangeMinValue', 'heatmap.tierRangeMaxValue', 'heatmap.tierRange2MinValue', 'heatmap.tierRange2MaxValue', 'heatmap.tierRange3MinValue', 'heatmap.tierRange3MaxValue', 'heatmap.tierRangeSlot']

// 페이지마다 보이는 탭과 순서(2027-01-01 사용자 결정). 네 페이지 모두 종목·그룹이고, MAP만 공통 설정과 관리자 탭이 더 있다.
export const PAGE_TABS = {
  map: [
    { id: 'composition', draftKeys: [...TIER_RANGE_KEYS, 'heatmap.boxSizeMarketCapRatio', 'heatmap.decimalPlacesIndex'] },
    { id: 'industry', draftKeys: ['heatmap.selectedMaxDepth', 'heatmap.sectorLevelEnabled', 'heatmap.depthMetricMinIndex', 'heatmap.depthMetricMaxIndex', 'heatmap.topPickEnabled', 'heatmap.topPickDepth', 'heatmap.topPickCount'] },
    { id: 'special', draftKeys: ['heatmap.colorCustomOn', 'heatmap.colorScale', 'heatmap.strongIndustryColor'] },
    { id: 'adminOps', draftKeys: [] },
  ],
  graph: [
    { id: 'composition', draftKeys: TIER_RANGE_KEYS },
    { id: 'industry', draftKeys: ['heatmap.graphDepth', 'heatmap.graphMode', 'heatmap.avgChangeRateUseSimple'] },
  ],
  calendar: [
    { id: 'composition', draftKeys: TIER_RANGE_KEYS },
    { id: 'industry', draftKeys: [CALENDAR_DEPTH_KEY, 'heatmap.avgChangeRateUseSimple'] },
  ],
  trend: [
    { id: 'composition', draftKeys: TIER_RANGE_KEYS },
    { id: 'industry', draftKeys: [CALENDAR_DEPTH_KEY, 'heatmap.avgChangeRateUseSimple'] },
  ],
} as const satisfies Record<string, readonly SettingsPageTab[]>

export const SETTINGS_SECTIONS: { id: SettingsPanelSectionId; label: string; icon: SettingsSectionIconName }[] = [
  // 아이콘은 왼쪽 메뉴의 STOCK·GROUP과 같다(2027-01-01 사용자 결정). 탭 번호는 이 순서에서 만들어지므로 순서를 바꾸면 안내 말풍선의 번호도 따라간다.
  { id: 'composition', label: '종목', icon: 'stock-menu' },
  { id: 'industry', label: '그룹', icon: 'industry' },
  // 공통 설정 탭 — 네 국가가 같이 쓰는 값(등락률 색상·강조 색상·초기화).
  { id: 'special', label: '공통 설정', icon: 'experiment' },
  // 관리자 전용 탭 — 번호 참조가 있는 기존 설정은 순서를 유지한다.
  // GROUP·STOCK 페이지의 MARKETRY 분류 업데이트·롤백 탭과 MAP의 그룹 지표 탭. 화면 이름은 어드민 페이지의 탭과 같은 "관리자"지만 서로 다른 페이지에 있어 한 설정창에 같이 뜨지 않는다.
  { id: 'adminOps', label: '관리자', icon: 'member' },
  { id: 'adminManage', label: '관리자', icon: 'member' },
  // GROUP·STOCK 화면의 탭. 화면에 보이는 이름은 SheetScreen이 sheetTabLabel로 준다(GROUP은 '그룹', STOCK은 '종목'). id를 바꾸면 브라우저에 저장된 탭도 storageKeys.ts에서 옮긴다.
  { id: 'sheet', label: '그룹·종목', icon: 'group-edit' },
  // 배너 관리 전용 탭 — 기존 탭 번호를 바꾸지 않도록 뒤에 둔다.
  { id: 'adminBanner', label: '배너', icon: 'ad' },
]

// 탭 제목에는 숫자를 표시하지 않지만 안내 말풍선에는 설정 위치("탭 번호-항목 번호", 예: 3-1)를 표기한다.
// 탭 번호는 SETTINGS_SECTIONS 순서에서, 항목 번호는 SETTING_ITEM_POSITIONS의 탭 안 순서에서 만들어서
// 탭 순서나 항목 순서를 바꾸면 말풍선의 번호가 함께 바뀐다.
const SETTINGS_SECTION_NUMBERS = Object.fromEntries(
  SETTINGS_SECTIONS.map((section, index) => [section.id, index + 1]),
) as Record<SettingsPanelSectionId, number>

// 말풍선이 가리키는 항목이 탭 안에서 놓인 순서(1부터). 새 항목을 말풍선에서 가리키려면 여기에 더한다.
type SettingItemId = 'depthLevel' | 'depthRange' | 'topPick'

const SETTING_ITEM_POSITIONS: Record<SettingItemId, { section: SettingsPanelSectionId; item: number }> = {
  depthLevel: { section: 'industry', item: 1 },
  depthRange: { section: 'industry', item: 2 },
  topPick: { section: 'industry', item: 3 },
}

// "2-1" 같은 설정 위치 번호.
export const settingNumber = (id: SettingItemId) => {
  const position = SETTING_ITEM_POSITIONS[id]
  return `${SETTINGS_SECTION_NUMBERS[position.section]}-${position.item}`
}
