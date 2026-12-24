import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const ROOT = join(import.meta.dirname, '..')
const PART = join('components', 'StackedBarsChart.tsx')

// STATS의 세로 막대를 차트마다 그리면 높이·숫자·날짜 자리가 어긋난다(2026-12-24 공통화). 막대 높이 제한은 StackedBarsChart에만 있어야 한다.
const drawsBars = source => /maxHeight: 'calc\(100% - \d+px\)'/.test(source)

test('STATS의 세로 막대는 StackedBarsChart.tsx만 그린다', () => {
  assert.equal(drawsBars(readFileSync(join(ROOT, PART), 'utf8')), true)
  const found = readdirSync(ROOT, { recursive: true }).filter(file => file.endsWith('.tsx') && file !== PART && drawsBars(readFileSync(join(ROOT, file), 'utf8')))
  assert.deepEqual(found, [])
})
