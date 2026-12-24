import assert from 'node:assert/strict'
import { test } from 'node:test'
import { keepCloseRows, latestCloseTime, nextMonthKey, resolveRangeStartSnapshot, resolveSnapshotOnOrBefore, snapshotTimesAsDays } from './snapshotPick.ts'

const TIMES = [
  '2026-11-24T16:00:00',
  '2026-11-25T04:05:00',
  '2026-11-25T09:30:00',
  '2026-11-25T16:00:00',
  '2026-11-25T16:05:00',
  '2026-11-25T19:55:00',
  '2026-11-27T04:05:00',
  '2026-11-27T04:10:00',
]

test('미국은 종가 줄이 있는 날은 그 줄만 남기고 아직 종가가 없는 날은 그대로 둔다', () => {
  assert.deepEqual(keepCloseRows(TIMES, '16:00'), [
    '2026-11-24T16:00:00',
    '2026-11-25T16:00:00',
    '2026-11-27T04:05:00',
    '2026-11-27T04:10:00',
  ])
})

test('종가 시각이 없는 시장은 시각 목록을 그대로 둔다', () => {
  assert.deepEqual(keepCloseRows(TIMES, null), TIMES)
})

test('다른 시장에서 고른 날짜는 종가 줄이 있는 날이면 그날 종가 줄로 옮긴다', () => {
  const days = snapshotTimesAsDays(keepCloseRows(TIMES, '16:00'))
  assert.equal(resolveSnapshotOnOrBefore(days, '2026-11-25'), '2026-11-25T16:00:00')
})

test('가장 최근 종가 줄의 시각을 찾고 없으면 null이다', () => {
  assert.equal(latestCloseTime(TIMES, '16:00'), '2026-11-25T16:00:00')
  assert.equal(latestCloseTime(['2026-11-27T04:05:00'], '16:00'), null)
})

const JAPAN_NEW_YEAR = snapshotTimesAsDays(['2025-12-29T15:30:00', '2025-12-30T15:30:00', '2026-01-05T15:30:00', '2026-01-06T15:30:00'])

test('기간 시작일이 이 시장 휴장일이면 이후 거래일로 옮긴다(한국 YTD → 일본)', () => {
  assert.equal(resolveRangeStartSnapshot(JAPAN_NEW_YEAR, '2026-01-02', '2026-01-06'), '2026-01-05T15:30:00')
})

test('기간 시작일과 같은 날짜가 있으면 그날을 쓴다', () => {
  assert.equal(resolveRangeStartSnapshot(JAPAN_NEW_YEAR, '2026-01-05', '2026-01-06'), '2026-01-05T15:30:00')
})

test('이후 거래일이 종료일보다 뒤면 이전 거래일을 쓴다', () => {
  assert.equal(resolveRangeStartSnapshot(JAPAN_NEW_YEAR, '2026-01-02', '2026-01-03'), '2025-12-30T15:30:00')
})

test('시작일 이전에 데이터가 없으면 첫 거래일로 간다', () => {
  assert.equal(resolveRangeStartSnapshot(JAPAN_NEW_YEAR, '2025-12-01', '2026-01-06'), JAPAN_NEW_YEAR[0].snapshotTime)
})

test('첫 거래일도 종료일보다 뒤면 기간을 정하지 않는다', () => {
  assert.equal(resolveRangeStartSnapshot(JAPAN_NEW_YEAR, '2025-12-01', '2025-12-10'), undefined)
})

test('다음 달 이름은 해를 넘긴다', () => {
  assert.equal(nextMonthKey('2026-12'), '2027-01')
  assert.equal(nextMonthKey('2026-01'), '2026-02')
})

test('하루에 시세가 여러 개면 그날의 마지막 시각으로 옮긴다', () => {
  const days = snapshotTimesAsDays(['2026-12-18T15:35:00', '2026-12-21T09:05:00', '2026-12-21T12:00:00', '2026-12-21T15:35:00'])
  assert.equal(resolveSnapshotOnOrBefore(days, '2026-12-21'), '2026-12-21T15:35:00')
  assert.equal(resolveRangeStartSnapshot(days, '2026-12-19', null), '2026-12-21T15:35:00')
})
