import assert from 'node:assert/strict'
import { test } from 'node:test'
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
