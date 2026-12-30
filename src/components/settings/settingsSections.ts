import type { SettingsSectionIconName } from '@/components/SettingsSectionIcon'

export type SettingsPanelSectionId = 'sheet' | 'composition' | 'industry' | 'stockDisplay' | 'adminOps' | 'adminManage' | 'adminBanner' | 'special' | 'graph'
export const ADMIN_ONLY_SECTIONS: ReadonlySet<string> = new Set(['adminOps', 'adminManage', 'adminBanner'])
export const SPECIAL_SECTIONS: ReadonlySet<string> = new Set(['special'])

// 설정창 탭에 속한 항목들의 저장 이름 — 항목 제목의 변경 점과 같은 이름이다. 탭 아이콘 우상단 점이 이 중 하나라도 바뀌었는지 본다.
export const SECTION_DRAFT_KEYS: Partial<Record<SettingsPanelSectionId, readonly string[]>> = {
  composition: ['heatmap.tierRangeMinIndex', 'heatmap.tierRangeMaxIndex', 'heatmap.tierRangeMinValue', 'heatmap.tierRangeMaxValue', 'heatmap.tierRange2MinValue', 'heatmap.tierRange2MaxValue', 'heatmap.tierRangeSlot', 'heatmap.sectorFilterEnabled', 'heatmap.excludedSectorKeys'],
  industry: ['heatmap.selectedMaxDepth', 'heatmap.sectorLevelEnabled', 'heatmap.activeDepthMetric', 'heatmap.depthMetricEnabled', 'heatmap.depthMetricMinIndex', 'heatmap.depthMetricMaxIndex', 'heatmap.topPickEnabled', 'heatmap.topPickDepth', 'heatmap.topPickCount'],
  stockDisplay: ['heatmap.boxSizeMarketCapRatio', 'heatmap.stockLabelEnabled', 'heatmap.stockLabelModeIndex', 'heatmap.decimalPlacesIndex'],
  special: ['heatmap.colorCustomOn', 'heatmap.colorScale', 'heatmap.strongIndustryColor'],
  graph: ['heatmap.graphDepth', 'heatmap.graphMode', 'heatmap.avgChangeRateUseSimple'],
}

export const SETTINGS_SECTIONS: { id: SettingsPanelSectionId; label: string; icon: SettingsSectionIconName }[] = [
  // 종목 구성이 맨 앞이다(2026-12-09 사용자 결정 — 시가총액 범위·등락 방향을 박스 크기보다 자주 바꾼다. 11/19에는 종목 박스가 맨 앞이었다).
  // 탭 번호는 이 순서에서 만들어지므로 순서를 바꾸면 안내 말풍선의 번호도 따라간다.
  { id: 'composition', label: '종목 구성', icon: 'composition' },
  { id: 'stockDisplay', label: '종목 박스', icon: 'stock-display' },
  { id: 'industry', label: '그룹 분류', icon: 'industry' },
  // 공통 설정 탭 — 한국·일본·미국이 같이 쓰는 값(등락률 색상·강조 색상·종목 정보·종목 차트·종목 이동). 2026-12-09에 색상 탭을 없애고 이 자리로 옮겼다.
  { id: 'special', label: '공통 설정', icon: 'experiment' },
  { id: 'graph', label: '그래프', icon: 'bar-chart' },
  // 관리자 전용 탭 — 번호 참조가 있는 기존 설정은 순서를 유지한다.
  // SECTOR·STOCK 페이지의 MARKETRY 분류 업데이트·롤백 탭. 화면 이름은 어드민 페이지의 탭과 같은 "관리자"지만 서로 다른 페이지에 있어 한 설정창에 같이 뜨지 않는다.
  { id: 'adminOps', label: '관리자', icon: 'member' },
  { id: 'adminManage', label: '관리자', icon: 'member' },
  // SECTOR·STOCK 화면의 탭. 화면에 보이는 이름은 SheetScreen이 sheetTabLabel로 준다(SECTOR는 '섹터', STOCK은 '종목'). id를 바꾸면 브라우저에 저장된 탭도 storageKeys.ts에서 옮긴다.
  { id: 'sheet', label: '섹터·종목', icon: 'group-edit' },
  // 배너 관리 전용 탭 — 기존 탭 번호를 바꾸지 않도록 뒤에 둔다.
  { id: 'adminBanner', label: '배너', icon: 'ad' },
]

// 탭 제목에는 숫자를 표시하지 않지만 안내 말풍선에는 설정 위치("탭 번호-항목 번호", 예: 3-1)를 표기한다.
// 탭 번호는 SETTINGS_SECTIONS 순서에서, 항목 번호는 SETTING_ITEM_POSITIONS의 탭 안 순서에서 만들어서
// 탭 순서나 항목 순서를 바꾸면 말풍선의 번호가 함께 바뀐다.
const SETTINGS_SECTION_NUMBERS = Object.fromEntries(
  SETTINGS_SECTIONS.map((section, index) => [section.id, index + 1]),
) as Record<SettingsPanelSectionId, number>

// 각 탭 안에서 항목이 놓인 순서(1부터).
type SettingItemId =
  | 'depthLevel' | 'depthMetric' | 'depthRange' | 'topPick'
  | 'marketValueRange' | 'excludeSector'
  | 'boxSize' | 'boxLabel' | 'decimalPlaces'
  | 'colorScale' | 'strongColor' | 'bannerList' | 'bannerUnpublished' | 'bannerEnded' | 'bannerRotation'

const SETTING_ITEM_POSITIONS: Partial<Record<SettingItemId, { section: SettingsPanelSectionId; item: number }>> = {
  marketValueRange: { section: 'composition', item: 1 },
  excludeSector: { section: 'composition', item: 2 },
  depthLevel: { section: 'industry', item: 1 },
  depthMetric: { section: 'industry', item: 2 },
  depthRange: { section: 'industry', item: 3 },
  boxSize: { section: 'stockDisplay', item: 1 },
  boxLabel: { section: 'stockDisplay', item: 2 },
  decimalPlaces: { section: 'stockDisplay', item: 3 },
  topPick: { section: 'industry', item: 4 },
  colorScale: { section: 'special', item: 1 },
  strongColor: { section: 'special', item: 2 },
  bannerList: { section: 'adminBanner', item: 1 },
  bannerUnpublished: { section: 'adminBanner', item: 2 },
  bannerEnded: { section: 'adminBanner', item: 3 },
  bannerRotation: { section: 'adminBanner', item: 4 },
}

// "2-1" 같은 설정 위치 번호.
export const settingNumber = (id: SettingItemId) => {
  const position = SETTING_ITEM_POSITIONS[id]
  return position ? `${SETTINGS_SECTION_NUMBERS[position.section]}-${position.item}` : ''
}
