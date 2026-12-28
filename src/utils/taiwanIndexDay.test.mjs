import assert from 'node:assert/strict'
import test from 'node:test'
import { TAIWAN_INDEX_SLOT_COUNT, isTaiwanClosePending, taipeiToday, taiwanIndexDay, taiwanIndexSeries } from './taiwanIndexDay.ts'

const quote = (time, changeRate) => ({ snapshotTime: `${time}:00`, changeRate })

test('5분 칸에 맞춰 넣고 못 받은 칸은 비운다', () => {
  assert.equal(TAIWAN_INDEX_SLOT_COUNT, 55)
  assert.deepEqual(taiwanIndexSeries([quote('2026-12-24T09:05', 1), quote('2026-12-24T09:15', 2)]), [null, 1, null, 2])
  assert.equal(taiwanIndexSeries([quote('2026-12-24T13:30', 2)]).length, 55)
  assert.equal(taiwanIndexSeries([]), undefined)
})

test('오늘 종가가 없으면 오늘 장중 값, 들어오면 거래소 종가를 쓴다', () => {
  const todayQuotes = [quote('2026-12-24T09:05', 1.62), quote('2026-12-24T09:10', 1.7)]
  const closeDayQuotes = [quote('2026-12-23T13:30', -3.6)]
  const before = taiwanIndexDay({ closeDay: '2026-12-23', closeRate: -3.61, closeDayQuotes, todayQuotes })
  assert.equal(before.value, 1.7)
  assert.deepEqual(before.series, [null, 1.62, 1.7])
  const after = taiwanIndexDay({ closeDay: '2026-12-24', closeRate: 2.06, closeDayQuotes: todayQuotes, todayQuotes })
  assert.equal(after.value, 2.06)
  assert.deepEqual(after.series, [null, 1.62, 1.7])
})

test('개장 전이나 휴장이라 오늘 값이 없으면 앞 거래일을 그대로 둔다', () => {
  const day = taiwanIndexDay({ closeDay: '2026-12-23', closeRate: -3.61, closeDayQuotes: [quote('2026-12-23T09:05', -1)], todayQuotes: [] })
  assert.deepEqual(day, { value: -3.61, series: [null, -1] })
})

test('보는 날의 종가가 들어오기 전에만 그룹을 비운다', () => {
  assert.equal(isTaiwanClosePending({ closeDay: '2026-12-24', baseDate: '2026-12-28', todayDate: '2026-12-28' }), true)
  assert.equal(isTaiwanClosePending({ closeDay: '2026-12-24', baseDate: '2026-12-28', todayDate: null }), true)
  assert.equal(isTaiwanClosePending({ closeDay: '2026-12-24', baseDate: '2026-12-24', todayDate: '2026-12-28' }), true)
  assert.equal(isTaiwanClosePending({ closeDay: '2026-12-28', baseDate: '2026-12-28', todayDate: '2026-12-28' }), false)
  assert.equal(isTaiwanClosePending({ closeDay: '2026-12-24', baseDate: '2026-12-24', todayDate: null }), false)
  assert.equal(isTaiwanClosePending({ closeDay: null, baseDate: '2026-12-28', todayDate: null }), false)
})

test('날짜는 타이베이 기준이다', () => {
  assert.equal(taipeiToday(new Date('2026-12-24T15:59:00Z')), '2026-12-24')
  assert.equal(taipeiToday(new Date('2026-12-24T16:00:00Z')), '2026-12-25')
})
