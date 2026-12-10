import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findPeriodStart, monthsBefore } from './calendarPeriod.ts'

test('몇 달 전 같은 날을 구한다', () => {
  assert.equal(monthsBefore('2026-12-10', 1), '2026-11-10')
  assert.equal(monthsBefore('2026-12-10', 3), '2026-09-10')
  assert.equal(monthsBefore('2026-01-15', 3), '2025-10-15')
})

test('같은 날이 없는 달은 말일로 맞춘다', () => {
  assert.equal(monthsBefore('2026-05-31', 3), '2026-02-28')
  assert.equal(monthsBefore('2028-03-31', 1), '2028-02-29')
  assert.equal(monthsBefore('2026-12-31', 1), '2026-11-30')
})

test('기준일 다음 첫 거래일에서 시작한다', () => {
  const days = ['2026-09-10', '2026-09-14', '2026-09-11'].map(date => ({ date }))
  assert.equal(findPeriodStart(days, '2026-09-10')?.date, '2026-09-11')
  assert.equal(findPeriodStart(days, '2026-09-12')?.date, '2026-09-14')
})

test('기준일 이전 자료가 없으면 고르지 않는다', () => {
  assert.equal(findPeriodStart([{ date: '2026-09-11' }], '2026-09-10'), null)
})
