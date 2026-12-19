import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

// PC 구분선(칸과 칸 사이 검은 띠)은 index.css의 --divider 하나로 정하고, 칸을 담는 쪽(본문 줄 main-settings-row,
// PC 툴바 줄 규칙, 안내 문구 줄)만 그 값을 쓴다. 메인 영역·설정창에 바깥 간격을 따로 넣으면 화면마다 굵기가 어긋나고
// 레이아웃을 바꿀 때 구분선이 따라가지 않는다(2026-11-16 설정창 닫힘 여백, 2026-12-19 구분선 통일).
const ROOT = join(import.meta.dirname, '..')

function tsxFiles(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return tsxFiles(path)
    return path.endsWith('.tsx') ? [path] : []
  })
}

const FILES = tsxFiles(ROOT).map(file => ({ file: file.slice(ROOT.length + 1), source: readFileSync(file, 'utf8') }))

function offenders(pattern) {
  return FILES.filter(({ source }) => pattern.test(source)).map(({ file }) => file)
}

test('구분선 굵기는 index.css의 --divider 하나로 정하고 본문 줄이 그 값을 쓴다', () => {
  const css = readFileSync(join(ROOT, 'index.css'), 'utf8')
  assert.match(css, /--divider: 4px;/)
  assert.match(css, /\.main-settings-row \{\s*padding-inline: var\(--divider\);\s*\}/)
  assert.match(css, /\.main-settings-row > \[data-main-area\] \{\s*margin-block: var\(--divider\);\s*\}/)
  assert.match(css, /\.main-settings-row:has\(\[data-settings-panel-shell\]\) \{\s*column-gap: var\(--divider\);\s*\}/)
  assert.match(css, /\[data-main-area\] > \.main-toolbar \{[^}]*margin-bottom: var\(--divider\);/)
})

test('main-settings-row에는 간격을 따로 넣지 않는다', () => {
  assert.deepEqual(offenders(/main-settings-row[^"`]*\b(gap|p[tblrxy]?|m[tblrxy]?)-\[/), [])
})

test('메인 영역에는 바깥 간격(margin)을 따로 넣지 않는다', () => {
  assert.deepEqual(offenders(/data-main-area[^>]*className=\{?["`][^"`]*\bm[tblrxy]?-\[/), [])
})

test('설정창 감싸개에는 위아래 간격을 따로 넣지 않는다', () => {
  assert.deepEqual(offenders(/data-settings-panel-shell[^>]*className=\{?["`][^"`]*\bm[tby]?-\[/), [])
  assert.deepEqual(offenders(/flex shrink-0 p[ty]-\[\d+px\] \$\{is(Settings)?OnLeft/), [])
})
