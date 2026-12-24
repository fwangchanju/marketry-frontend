import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { addMonths, monthCells, toMonthKey } from './calendarMonth.ts'

const ROOT = join(import.meta.dirname, '..')
// 닫기 훅, 누름 삼키기, 말풍선 숨기기(팝업이 아니라 누르면 사라지는 안내)만 문서 전체의 누름을 듣는다.
const ALLOWED = [join('hooks', 'useCloseOnOutside.ts'), join('utils', 'swallowNextClick.ts'), join('components', 'HoverHintLayer.tsx')]

test('팝업을 바깥 누름으로 닫는 일은 useCloseOnOutside만 한다', () => {
  const found = readdirSync(ROOT, { recursive: true })
    .filter(file => /\.tsx?$/.test(file) && !ALLOWED.includes(file))
    .filter(file => /(document|window)\.addEventListener\('(pointerdown|mousedown)'/.test(readFileSync(join(ROOT, file), 'utf8')))
  assert.deepEqual(found, [])
})

test('달력은 모든 달을 42칸으로 채우고 1일을 요일 자리에 둔다', () => {
  const december = monthCells({ year: 2026, monthIndex: 11 })
  assert.equal(december.cells.length, 42)
  assert.equal(december.cells.indexOf(1), 2) // 2026-12-01은 화요일
  assert.equal(december.cells.filter(Boolean).length, 31)
  assert.equal(monthCells({ year: 2024, monthIndex: 1 }).daysInMonth, 29)
  assert.equal(toMonthKey(addMonths({ year: 2026, monthIndex: 0 }, -1)), '2025-12')
})
