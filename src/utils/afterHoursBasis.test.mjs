import assert from 'node:assert/strict'
import { test } from 'node:test'
import { afterHoursCloseTime, applyAfterHoursBasis, latestSnapshotTime } from './afterHoursBasis.ts'

test('애프터마켓 시세가 최신이면 종가 줄이 없어도 그날 종가 시각을 돌려준다', () => {
  assert.equal(afterHoursCloseTime('2026-11-25T16:05:00', '16:00'), '2026-11-25T16:00:00')
  assert.equal(afterHoursCloseTime('2026-11-25T20:00:00', '16:00'), '2026-11-25T16:00:00')
})

test('정규장·종가 줄·다음 날 프리마켓이 최신이거나 종가 시각이 없는 시장이면 null이다', () => {
  assert.equal(afterHoursCloseTime('2026-11-25T10:00:00', '16:00'), null)
  assert.equal(afterHoursCloseTime('2026-11-25T16:00:00', '16:00'), null)
  assert.equal(afterHoursCloseTime('2026-11-26T04:05:00', '16:00'), null)
  assert.equal(afterHoursCloseTime('2026-11-25T16:05:00', null), null)
  assert.equal(afterHoursCloseTime(null, '16:00'), null)
})

test('시각 목록과 최신 시세 중 늦은 시각을 고른다', () => {
  assert.equal(latestSnapshotTime(['2026-11-25T15:55:00'], '2026-11-25T16:05:00'), '2026-11-25T16:05:00')
  assert.equal(latestSnapshotTime(['2026-11-25T16:05:00'], '2026-11-25T15:55:00'), '2026-11-25T16:05:00')
  assert.equal(latestSnapshotTime(undefined, '2026-11-25T16:05:00'), '2026-11-25T16:05:00')
  assert.equal(latestSnapshotTime([], null), null)
})

test('별도는 그날 종가 대비 현재가로 등락률을 다시 계산하고 종가 줄에 없는 종목은 그대로 둔다', () => {
  const latest = [
    { stockCode: 'AAPL', currentPrice: 110, lastPrice: 100, changeRate: 10, totalMarketValue: 1 },
    { stockCode: 'NEW', currentPrice: 50, lastPrice: 49, changeRate: 2.04, totalMarketValue: 1 },
  ]
  const close = [{ stockCode: 'AAPL', currentPrice: 105, lastPrice: 100, changeRate: 5, totalMarketValue: 1 }]
  const [aapl, fresh] = applyAfterHoursBasis(latest, close)
  assert.equal(aapl.lastPrice, 105)
  assert.equal(aapl.changeRate, 4.76)
  assert.equal(aapl.currentPrice, 110)
  assert.deepEqual(fresh, latest[1])
})
