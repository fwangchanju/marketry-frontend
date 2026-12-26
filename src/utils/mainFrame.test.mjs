import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fittedRowPx, lineGapToHide } from './tableBottomLine.ts'

const ROOT = join(import.meta.dirname, '..')
const read = file => readFileSync(join(ROOT, file), 'utf8')

test('표와 관리자·정보 화면의 본문은 공통 틀(MainFrame)이 그린다', () => {
  for (const file of ['components/StockTable.tsx', 'components/SectorTable.tsx', 'components/AdminMembers.tsx', 'components/PageMainFrame.tsx', 'pages/AdminDashboardPage.tsx']) {
    assert.match(read(file), /<MainFrame[ >]/, file)
  }
})

test('하단 줄 높이는 20px로 고정한다', () => {
  assert.match(read('components/DisclaimerFooter.tsx'), /mt-\(--divider\) flex h-5 shrink-0/)
})

test('틀 바닥 가까이에 걸린 줄 선만 숨긴다', () => {
  assert.equal(lineGapToHide(900, 30), 0)
  assert.equal(lineGapToHide(901, 30), 1)
  assert.equal(lineGapToHide(904, 30), 4)
  assert.equal(lineGapToHide(905, 30), null)
  assert.equal(lineGapToHide(925, 30), null)
  // 화면 배율로 높이가 소수가 되어 줄 선이 살짝 못 미친 경우.
  assert.equal(lineGapToHide(899.6, 30), 0)
})

test('보이는 높이에 줄이 딱 떨어지게 줄 높이를 맞춘다', () => {
  // 마지막 줄의 아래 선 1px은 틀 테두리가 대신한다.
  assert.equal(fittedRowPx(839, 30), 30)
  assert.equal(fittedRowPx(841, 30) * 28, 842)
  assert.equal(fittedRowPx(868, 30) * 28, 869)
  assert.equal(fittedRowPx(10, 30), 30)
})

test('STOCK·SECTOR·MEMBER 표의 겉모양은 SheetTable 부품만 쓴다', () => {
  for (const file of ['components/StockTable.tsx', 'components/SectorTable.tsx', 'components/AdminMembers.tsx']) {
    const source = read(file)
    assert.match(source, /<SheetTable[ >]/, file)
    // 표·머리줄·필터 초기화 버튼을 화면에 직접 적지 않는다.
    assert.doesNotMatch(source, /<table|<thead|<th[ >\n]|>\s*필터 초기화/, file)
  }
})

test('PC 화면의 상단바·메뉴·설정창 자리·스크린샷 창은 PcPageShell만 만든다', () => {
  for (const file of ['MapScreen', 'GraphScreen', 'CompareScreen', 'HomeScreen', 'SummaryScreen', 'SheetScreen', 'AdminPageFrame', 'PcPageFrame', 'DocumentPageLayout']) {
    const source = read(`components/${file}.tsx`)
    assert.match(source, /<PcPageShell[ >\n]/, file)
    assert.doesNotMatch(source, /<NavBar|<NavSubBar|<ScreenshotModal|className="main-settings-row/, file)
  }
})
