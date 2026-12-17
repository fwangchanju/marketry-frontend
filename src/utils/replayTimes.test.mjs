import assert from 'node:assert/strict'
import { test } from 'node:test'
import { regularSessionTimes } from './replayTimes.ts'

test('지난 날짜는 정규장 09:00~15:30을 5분마다 넣는다', () => {
  const times = regularSessionTimes('2026-12-16', null)
  assert.equal(times.length, 79)
  assert.equal(times[0], '2026-12-16T09:00:00')
  assert.equal(times.at(-1), '2026-12-16T15:30:00')
})

test('오늘은 지금 시각까지만 넣는다', () => {
  assert.deepEqual(regularSessionTimes('2026-12-17', '2026-12-17T09:12:00'), ['2026-12-17T09:00:00', '2026-12-17T09:05:00', '2026-12-17T09:10:00'])
})

test('장 마감 뒤(애프터마켓)여도 15:30까지만 넣는다', () => {
  assert.equal(regularSessionTimes('2026-12-17', '2026-12-17T18:40:00').at(-1), '2026-12-17T15:30:00')
})

test('정규장 전이면 목록이 비어 재생 버튼이 나오지 않는다', () => {
  assert.deepEqual(regularSessionTimes('2026-12-17', '2026-12-17T08:30:00'), [])
})
