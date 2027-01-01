import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

// 코드 이름 규칙(2026-12-07 정리, docs/ui-areas.md "지도·분류 코드 이름"): 한 뜻에 한 이름. 정리하며 없앤 옛 이름이 다시 생기면 막는다.
// 주소 값(?sheet=MINE)·설정 저장 이름·서버 요청 주소는 규칙 밖이라 문자열 안의 글자는 보지 않는다.
const RETIRED = [
  // 네 시장이 함께 쓰는데 한 시장 이름이 붙어 있던 것
  'KoreaStockFiles', 'SnapshotDatePicker', 'useSnapshotDayLookup', 'useSnapshotSelection',
  // 길던 이름
  'useSnapshotClassificationData', 'MobileMarketScreen', 'MarketToolbarContent',
  // Mode 선택을 Sheet로 부르던 것(지금은 Taxonomy)
  'SnapshotSheet', 'useSnapshotSheet', 'selectSheet', 'handleSelectSheet', 'chosenSheet', 'explicitSheet', 'isReadOnlySheet', 'canReadSheet', 'sheetMarket',
  // PC·MOBILE 진입 이름 규칙(Responsive + 시장 + 화면) 밖이던 것
  'ResponsiveSummaryPage', 'ResponsiveGraphPage', 'SnapshotSummaryPage', 'isCustomPagePath', 'MobileMapMarket',
  // 주소의 Mode 값을 sheet로 만들던 도우미(지금은 mode, 옛 sheet는 modeParam이 읽기만 한다)
  'mineSheetReturnPath', 'hasMineSheetRequest', 'withoutSheetParam', 'requestsMineSheet', 'withSheet', 'sheetParam', 'hasMineModeRequest', 'withoutModeParam', 'requestsMineMode', 'canUseMine',
  // 없어진 '커스텀 페이지'를 가리키던 것(2026-12-23)
  'CustomPageBadgeLink', 'customTabLabel', 'customTabIcon',
  // 관리자 화면이 하나뿐이던 때의 이름(지금은 AdminMemberPage)
  'AdminPage',
  // '내 기준'과 설정을 함께 Custom으로 부르던 것. 분류는 Mine, 설정은 UserPreferences·Settings로 나눴다(2026-12-23)
  'useHeatmapCustom', 'customHeatmapKeys', 'useCustomPreferences', 'CustomPreferences', 'useCustomSectors', 'invalidateCustomTaxonomy', 'resetCustomClassification', 'getCustomScale', 'getCustomValueTiers', 'customMenu', 'overseasErrorMessages',
  // 그룹을 Category로 부르던 것(지금은 Group). 서버 주소 /categories와 브라우저 기록의 categoryName은 그대로다
  'TreeCategory', 'SnapshotCategory', 'categoryPath', 'categoryNamesOf', 'CategoryTable', 'stockCategoryName', 'publicCategories', 'mineCategories',
  // 내용이 같은데 이름이 둘이던 것(2026-12-24). 지금은 GroupInfo, Classification, CloseDay, ChartStock
  'TreeSector', 'TreeStock', 'TreeQuote', 'TreeClassification', 'SnapshotSectorInfo', 'SnapshotClassification', 'GuideSector', 'NoticeSector', 'ExcludedSectorRow', 'SnapshotDayLike', 'PickedDay', 'ChartTreeStock',
]

function codeWithoutStringsAndComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
    .replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g, "''")
}

test('정리하며 없앤 옛 코드 이름을 다시 쓰지 않는다', () => {
  const found = []
  const walk = dir => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name)
      if (statSync(path).isDirectory()) walk(path)
      else if (/\.tsx?$/.test(name)) {
        const code = codeWithoutStringsAndComments(readFileSync(path, 'utf8'))
        for (const retired of RETIRED) if (new RegExp(`\\b${retired}\\b`).test(code)) found.push(`${path}: ${retired}`)
      }
    }
  }
  walk(join(dirname(fileURLToPath(import.meta.url)), '..'))
  assert.deepEqual(found, [])
})

// 그룹을 Sector로 부르던 것(2027-01-01). 아래 이름만 서버 응답·저장된 값·거래소(야후) 업종이라 남아 있다.
const KEPT_SECTOR_NAMES = new Set([
  // 서버와 주고받는 항목
  'sectorId', 'sectorName', 'legacySectorId', 'parentSectorName', 'subSectorNames', 'deletableSectors', 'createdSectorCount', 'sectors', 'sector', 'excludedSectors',
  'sectorSendMinute', 'sectorSendIntervalMinutes', 'defaultSectorSendMinute', 'defaultSectorSendIntervalMinutes',
  // 저장된 설정과 브라우저 기록
  'sectorLevelEnabled', 'excludedSectorKeys', 'excludedSectorNames', 'sectorTags', 'sectorPath',
  // 거래소(야후)가 나눈 업종
  'sectorTaxonomyOf', 'yahooSector', 'YAHOO_SECTOR_KO', 'SECTOR_NAMES', 'BUNDLED_SECTORS', 'bundledSectors',
])

test('그룹을 Sector로 부르는 새 이름을 만들지 않는다', () => {
  const found = new Set()
  const walk = dir => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name)
      if (statSync(path).isDirectory()) walk(path)
      else if (/\.tsx?$/.test(name)) {
        const code = codeWithoutStringsAndComments(readFileSync(path, 'utf8')).replace(/\/mine\/(?:stock-)?sectors|\?sector=/g, '')
        for (const word of code.match(/\w*sector\w*/gi) ?? []) if (!KEPT_SECTOR_NAMES.has(word)) found.add(`${path}: ${word}`)
      }
    }
  }
  walk(join(dirname(fileURLToPath(import.meta.url)), '..'))
  assert.deepEqual([...found], [])
})

// 설명글과 화면 문구에 남은 옛 화면 이름은 그 화면이 아직 있는 것처럼 읽혀 잘못 고치게 한다(2026-12-23). 지금 이름은 docs/ui-areas.md에 있다.
const RETIRED_WORDS = /서머리|마켓트리|마켓맵|트리맵|커스텀 ?(?:페이지|화면|모드|종목|업종|설정창|탭)|섹터 페이지|(?<![가-힣])내 분류|업종 지도/
// 옛 이름을 일부러 적은 줄: 저장된 옛 값을 읽는 곳, 이름이 바뀐 이력, 지금도 쓰는 "색상 범위 커스텀" 설정.
const ALLOWED_LINE = /옛 이름|LEGACY_|'업종 지도'|"업종 지도"로 정했다가|쓰던 때의 값|색상 커스텀/

test('설명글과 문구에 없어진 화면 이름을 다시 쓰지 않는다', () => {
  const found = []
  const walk = dir => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name)
      if (statSync(path).isDirectory()) walk(path)
      else if (/\.(tsx?|css)$/.test(name)) {
        readFileSync(path, 'utf8').split('\n').forEach((line, index) => {
          if (RETIRED_WORDS.test(line) && !ALLOWED_LINE.test(line)) found.push(`${path}:${index + 1}: ${line.trim()}`)
        })
      }
    }
  }
  walk(join(dirname(fileURLToPath(import.meta.url)), '..'))
  assert.deepEqual(found, [])
})
