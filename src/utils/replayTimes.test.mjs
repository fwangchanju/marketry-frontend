import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hasSnapshotReplay, koreaReplayTimes, regularSessionTimes, snapshotReplaySlotCount, snapshotReplayTimes } from './replayTimes.ts'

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

test('한국 재생의 마지막 칸은 마감 가격이 모두 들어온 15:35 저장분이다', () => {
  const past = koreaReplayTimes('2026-12-16', null)
  assert.equal(past.length, 79)
  assert.deepEqual(past.slice(-2), ['2026-12-16T15:25:00', '2026-12-16T15:35:00'])
  assert.equal(koreaReplayTimes('2026-12-17', '2026-12-17T15:30:00').at(-1), '2026-12-17T15:30:00')
  assert.equal(koreaReplayTimes('2026-12-17', '2026-12-17T18:40:00').at(-1), '2026-12-17T15:35:00')
  assert.equal(koreaReplayTimes('2026-12-17', '2026-12-17T10:00:00').at(-1), '2026-12-17T10:00:00')
})

test('정규장 전이면 목록이 비어 재생 버튼이 나오지 않는다', () => {
  assert.deepEqual(regularSessionTimes('2026-12-17', '2026-12-17T08:30:00'), [])
})

test('미국은 저장된 시각 중 정규장 09:30~16:00만 재생한다', () => {
  const saved = ['2026-12-16T04:05:00', '2026-12-16T09:25:00', '2026-12-16T09:30:00', '2026-12-16T12:00:00', '2026-12-16T16:00:00', '2026-12-16T16:05:00', '2026-12-15T10:00:00']
  assert.deepEqual(snapshotReplayTimes('USA', saved, '2026-12-16'), ['2026-12-16T09:30:00', '2026-12-16T12:00:00', '2026-12-16T16:00:00'])
  assert.equal(snapshotReplaySlotCount('USA', ['2026-12-16T09:30:00', '2026-12-16T10:00:00']), 79)
  assert.equal(snapshotReplaySlotCount('USA', ['2026-12-16T09:30:00', '2026-12-16T16:00:00']), 2)
})

test('일본은 그날 저장된 장중 시각을 차례로 재생하고 점심 휴장은 칸에서 뺀다', () => {
  const saved = ['2026-12-16T15:30:00', '2026-12-16T09:10:00', '2026-12-16T12:35:00', '2026-12-16T11:35:00']
  assert.deepEqual(snapshotReplayTimes('JAPAN', saved, '2026-12-16'), ['2026-12-16T09:10:00', '2026-12-16T11:35:00', '2026-12-16T12:35:00', '2026-12-16T15:30:00'])
  assert.equal(snapshotReplaySlotCount('JAPAN', ['2026-12-16T09:10:00', '2026-12-16T09:15:00']), 66)
  assert.equal(snapshotReplaySlotCount('JAPAN', ['2026-12-16T09:10:00', '2026-12-16T15:30:00']), 2)
})

test('일본 종가를 15:35에도 저장하던 날은 확인한 15:30까지만 재생한다', () => {
  const saved = ['2026-12-23T15:25:00', '2026-12-23T15:30:00', '2026-12-23T15:35:00']
  assert.deepEqual(snapshotReplayTimes('JAPAN', saved, '2026-12-23'), ['2026-12-23T15:25:00', '2026-12-23T15:30:00'])
})

test('대만은 09:05~13:30을 재생하고 한국은 따로 만든다', () => {
  const saved = ['2026-12-30T13:30:00', '2026-12-30T09:05:00', '2026-12-29T13:30:00']
  assert.deepEqual(snapshotReplayTimes('TAIWAN', saved, '2026-12-30'), ['2026-12-30T09:05:00', '2026-12-30T13:30:00'])
  assert.equal(snapshotReplaySlotCount('TAIWAN', ['2026-12-30T09:05:00', '2026-12-30T09:10:00']), 54)
  assert.equal(hasSnapshotReplay('TAIWAN'), true)
  assert.equal(hasSnapshotReplay('KOREA'), false)
})
