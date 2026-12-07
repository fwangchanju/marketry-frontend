import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

// 코드 이름 규칙(2026-12-07 정리, docs/ui-areas.md "지도·분류 코드 이름"): 한 뜻에 한 이름. 정리하며 없앤 옛 이름이 다시 생기면 막는다.
// 주소 값(?sheet=MINE)·설정 저장 이름·서버 요청 주소는 규칙 밖이라 문자열 안의 글자는 보지 않는다.
const RETIRED = [
  // 세 시장이 함께 쓰는데 한 시장 이름이 붙어 있던 것
  'KoreaStockFiles', 'SnapshotDatePicker', 'useSnapshotDayLookup', 'useSnapshotSelection',
  // 길던 이름
  'useSnapshotClassificationData', 'MobileMarketScreen', 'MarketToolbarContent',
  // Mode 선택을 Sheet로 부르던 것(지금은 Taxonomy)
  'SnapshotSheet', 'useSnapshotSheet', 'selectSheet', 'handleSelectSheet', 'chosenSheet', 'explicitSheet', 'isReadOnlySheet', 'canReadSheet', 'sheetMarket',
  // PC·MOBILE 진입 이름 규칙(Responsive + 시장 + 화면) 밖이던 것
  'ResponsiveSummaryPage', 'ResponsiveGraphPage', 'SnapshotSummaryPage', 'isCustomPagePath', 'MobileMapMarket',
  // 주소의 Mode 값을 sheet로 만들던 도우미(지금은 mode, 옛 sheet는 modeParam이 읽기만 한다)
  'mineSheetReturnPath', 'hasMineSheetRequest', 'withoutSheetParam', 'requestsMineSheet', 'withSheet', 'sheetParam', 'hasMineModeRequest', 'withoutModeParam', 'requestsMineMode', 'canUseMine',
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
