import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isClosedOn } from './compareClosed.ts'
import { compareHolidays, compareOpenDays } from './compareCalendar.ts'
import { buildCompareRows } from './compareRows.ts'
import { usaCompareDay } from './compareUsaDay.ts'

const cell = (name, value) => ({ name, value })

test('고른 국가의 등락률 순서로 놓고, 한 국가에만 있는 그룹은 아래에 둔다', () => {
  const groups = { KOREA: [cell('금융', 1), cell('배터리', 9), cell('로봇', 3)], USA: [cell('금융', 5), cell('미디어', 7)], JAPAN: [cell('로봇', -2)] }
  assert.deepEqual(buildCompareRows(groups, 'KOREA').map(row => row.name), ['로봇', '금융', '배터리', '미디어'])
  assert.deepEqual(buildCompareRows(groups, 'USA').map(row => row.name), ['금융', '로봇', '미디어', '배터리'])
})

test('이름이 다른 그룹은 묶지 않는다', () => {
  assert.deepEqual(buildCompareRows({ KOREA: [cell('메모리', 1)], USA: [cell('반도체', 2)] }, 'USA').map(row => row.name), ['반도체', '메모리'])
})

const TIMES = ['2026-12-18T16:00:00', '2026-12-18T20:00:00', '2026-12-21T04:05:00', '2026-12-21T16:00:00', '2026-12-22T16:00:00', '2026-12-22T20:00:00', '2026-12-23T04:05:00']

test('이전 미국 장은 기준 날짜보다 앞선 마지막 정규장이다', () => {
  assert.deepEqual(usaCompareDay(TIMES, null, '2026-12-23', 'previous'), { time: '2026-12-22T16:00:00' })
  // 월요일 아시아 장 앞에는 금요일 미국 장이 온다.
  assert.deepEqual(usaCompareDay(TIMES, null, '2026-12-21', 'previous'), { time: '2026-12-18T16:00:00' })
  assert.equal(usaCompareDay(TIMES, null, '2026-12-18', 'previous'), null)
})

test('같은 날짜의 미국 장이 열리기 전이면 비운다', () => {
  assert.equal(usaCompareDay(TIMES, '2026-12-23T04:05:00', '2026-12-23', 'same'), null)
  assert.deepEqual(usaCompareDay(TIMES, null, '2026-12-22', 'same'), { time: '2026-12-22T16:00:00' })
})

test('정규장이 열려 있으면 최신 시세를 쓰고, 애프터마켓이면 정규장 종가를 쓴다', () => {
  assert.deepEqual(usaCompareDay(TIMES, '2026-12-23T10:00:00', '2026-12-23', 'same'), { time: null })
  assert.deepEqual(usaCompareDay([...TIMES, '2026-12-23T16:00:00'], '2026-12-23T17:00:00', '2026-12-23', 'same'), { time: '2026-12-23T16:00:00' })
})

test('기준 날짜에 쉰 국가만 휴장이다', () => {
  const closed = (market, now, rest = {}) => isClosedOn({ market, date: '2026-12-25', hasQuotes: false, isKoreaHoliday: false, now: new Date(now), ...rest })
  // 시세가 있으면 휴장이 아니고, 한국은 거래 일정이 휴장이면 장중에도 휴장이다.
  assert.equal(closed('JAPAN', '2026-12-26T18:00:00+09:00', { hasQuotes: true }), false)
  assert.equal(closed('KOREA', '2026-12-25T10:00:00+09:00', { isKoreaHoliday: true }), true)
  assert.equal(closed('KOREA', '2026-12-25T10:00:00+09:00'), false)
  assert.equal(closed('KOREA', '2026-12-26T18:00:00+09:00'), true)
  // 일본은 휴장일 목록으로 장 시작 전에도 안다.
  assert.equal(closed('JAPAN', '2026-12-31T08:00:00+09:00', { date: '2026-12-31' }), true)
  assert.equal(closed('JAPAN', '2026-12-25T09:01:00+09:00'), false)
  // 대만·미국은 현지에서 장이 끝날 때까지 시세가 없어야 휴장이다.
  assert.equal(closed('TAIWAN', '2026-12-25T14:29:00+08:00'), false)
  assert.equal(closed('TAIWAN', '2026-12-25T14:30:00+08:00'), true)
  assert.equal(closed('USA', '2026-12-25T16:59:00-05:00'), false)
  assert.equal(closed('USA', '2026-12-25T17:00:00-05:00'), true)
})

test('COMPARE 달력은 한 국가라도 열린 날을 고를 수 있고, 모두 쉰 평일만 휴장일이다', () => {
  const korea = [{ date: '2026-12-24', snapshotTime: '2026-12-24T15:35:00' }]
  const others = [
    { times: ['2026-11-30T15:30:00', '2026-12-24T15:30:00', '2026-12-25T09:05:00', '2026-12-25T15:30:00'], closeClock: null },
    { times: ['2026-12-23T16:00:00', '2026-12-23T19:55:00'], closeClock: '16:00' },
  ]
  const days = compareOpenDays('2026-12', korea, others)
  assert.deepEqual(days, [
    { date: '2026-12-23', snapshotTime: '2026-12-23T16:00:00' },
    { date: '2026-12-24', snapshotTime: '2026-12-24T15:35:00' },
    { date: '2026-12-25', snapshotTime: '2026-12-25T15:30:00' },
  ])
  // 22일은 모두 쉰 평일, 26일은 주말, 28일은 최신 날짜 뒤다.
  assert.deepEqual([...compareHolidays(['2026-12-22', '2026-12-25', '2026-12-26', '2026-12-28'], days, '2026-12-25')], ['2026-12-22'])
})

test('조기 폐장일의 13:00 뒤 시간외 시세는 고르지 않는다', () => {
  assert.deepEqual(usaCompareDay(['2026-12-24T13:00:00', '2026-12-24T13:05:00'], '2026-12-24T13:10:00', '2026-12-24', 'same'), { time: '2026-12-24T13:00:00' })
})
