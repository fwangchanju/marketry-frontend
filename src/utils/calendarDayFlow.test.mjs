import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mayHaveDayFlow } from './calendarDayFlow.ts'

test('하루 선은 최근 날짜에서만 찾는다', () => {
  assert.equal(mayHaveDayFlow('2026-12-30', '2026-12-30'), true)
  assert.equal(mayHaveDayFlow('2026-12-23', '2027-01-04'), true)
  assert.equal(mayHaveDayFlow('2026-12-01', '2026-12-30'), false)
  assert.equal(mayHaveDayFlow('2026-12-30', null), false)
})
