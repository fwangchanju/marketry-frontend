import assert from 'node:assert/strict'
import test from 'node:test'
import { stepTradingDay } from './stepTradingDay.ts'

const days = ['2026-12-23', '2026-12-24', '2026-12-28', '2026-12-29'].map(date => ({ date, snapshotTime: `${date}T15:30:00` }))

test('휴장일을 건너뛰어 앞뒤 거래일로 간다', () => {
  assert.deepEqual(stepTradingDay(days, '2026-12-28', '2026-12-29', -1), { snapshotTime: '2026-12-24T15:30:00' })
  assert.deepEqual(stepTradingDay(days, '2026-12-24', '2026-12-29', 1), { snapshotTime: '2026-12-28T15:30:00' })
  assert.deepEqual(stepTradingDay(days, '2026-12-29', '2026-12-29', -1), { snapshotTime: '2026-12-28T15:30:00' })
})

test('최근일은 목록에 있든 없든 실시간으로 연다', () => {
  assert.deepEqual(stepTradingDay(days, '2026-12-28', '2026-12-29', 1), { snapshotTime: null })
  assert.deepEqual(stepTradingDay(days.slice(0, 3), '2026-12-28', '2026-12-29', 1), { snapshotTime: null })
})

test('최근일의 다음과 첫날의 이전은 없다', () => {
  assert.equal(stepTradingDay(days, '2026-12-29', '2026-12-29', 1), null)
  assert.equal(stepTradingDay(days, '2026-12-23', '2026-12-29', -1), null)
})
