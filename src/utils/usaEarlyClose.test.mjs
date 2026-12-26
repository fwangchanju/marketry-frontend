import assert from 'node:assert/strict'
import { test } from 'node:test'
import { afterHoursCloseTime } from './afterHoursBasis.ts'
import { graphFlowRange } from './flowRange.ts'
import { snapshotReplaySlotCount, snapshotReplayTimes } from './replayTimes.ts'
import { trimUsaEarlyCloseIndex, usaEarlyCloseReason, usaShownTime } from './usaEarlyClose.ts'
import { usaSessionAt } from './usaMarketSession.ts'

const at = (clock, date = '2026-12-24') => `${date}T${clock}:00`
const clocks = (from, to) => {
  const minutes = clock => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3))
  const list = []
  for (let now = minutes(from); now <= minutes(to); now += 5) list.push(`${String(Math.floor(now / 60)).padStart(2, '0')}:${String(now % 60).padStart(2, '0')}`)
  return list
}
const replayOf = stored => {
  const times = snapshotReplayTimes('USA', stored, stored[0].slice(0, 10))
  return { times, slotCount: snapshotReplaySlotCount('USA', times), lastShownTime: usaShownTime(times.at(-1)) }
}

test('조기 폐장일과 사유를 날짜로 가린다', () => {
  for (const date of ['2024-11-29', '2025-11-28', '2026-11-27', '2027-11-26']) assert.equal(usaEarlyCloseReason(date), '추수감사절 다음 날', date)
  assert.equal(usaEarlyCloseReason('2025-07-03'), '독립기념일 전날')
  assert.equal(usaEarlyCloseReason('2026-12-24'), '크리스마스 이브')
  for (const date of ['2026-07-03', '2027-07-03', '2027-12-24', '2022-12-24', '2026-11-20', '2024-11-22', '2026-12-23']) assert.equal(usaEarlyCloseReason(date), null, date)
})

test('조기 폐장일의 세션은 13:00에 바뀌고 종가 줄은 장 마감이다', () => {
  assert.deepEqual(['09:25', '13:00', '13:05', '15:55', '16:00', '17:00'].map(clock => usaSessionAt(at(clock))), ['프리마켓', '정규장', '애프터마켓', '애프터마켓', '장 마감', '애프터마켓'])
  assert.equal(usaSessionAt(at('13:05', '2026-12-23')), '정규장')
  assert.equal(afterHoursCloseTime(at('13:05'), '16:00'), at('16:00'))
  assert.equal(afterHoursCloseTime(at('16:00'), '16:00'), null)
  assert.equal(afterHoursCloseTime(at('13:05', '2026-12-23'), '16:00'), null)
})

test('종가의 시각은 13:00으로 적고 평소 날은 그대로 둔다', () => {
  assert.equal(usaShownTime(at('16:00')), at('13:00'))
  assert.equal(usaShownTime(at('16:00', '2026-12-23')), at('16:00', '2026-12-23'))
})

test('조기 폐장일의 정규장은 13:00에서 끝나고 마지막 칸은 종가 줄이다', () => {
  const full = replayOf(clocks('09:30', '17:00').map(clock => at(clock)))
  assert.deepEqual([full.times.length, full.slotCount, full.times.at(-2), full.times.at(-1), full.lastShownTime], [43, 43, at('12:55'), at('16:00'), at('13:00')])
  assert.equal(graphFlowRange(full, at('16:00'), 'USA').endLabel, '13:00')
  // 종가가 들어오기 전에는 13:00 줄에서 멈추고, 장중에는 13:00까지의 칸을 비워 둔다.
  assert.equal(replayOf(clocks('09:30', '13:20').map(clock => at(clock))).times.at(-1), at('13:00'))
  assert.equal(replayOf(clocks('09:30', '11:00').map(clock => at(clock))).slotCount, 43)
  assert.equal(replayOf(clocks('09:30', '16:00').map(clock => at(clock, '2026-12-23'))).times.length, 79)
})

test('조기 폐장일의 합산 선은 17:00까지이고 종가 줄은 한 번만 쓴다', () => {
  const range = graphFlowRange(replayOf(clocks('09:30', '17:00').map(clock => at(clock))), at('17:00'), 'USA')
  assert.deepEqual([range.labels[42], range.labels[43], range.labels.at(-1), range.endLabel], ['13:00', '13:05', '17:00', '17:00'])
  assert.equal(range.times.filter(time => time === at('16:00')).length, 1)
  assert.equal(range.times.length, range.slotCount)
  const early = graphFlowRange(replayOf(clocks('09:30', '13:10').map(clock => at(clock))), at('13:10'), 'USA')
  assert.deepEqual([early.labels.at(-1), early.slotCount], ['13:10', range.slotCount])
})

test('조기 폐장일의 지수는 마감 값에서 끝난다', () => {
  const quotes = ['12:55', '13:00', '13:05', '13:10', '16:05'].map((clock, index) => ({ snapshotTime: at(clock), changeRate: index }))
  assert.deepEqual(trimUsaEarlyCloseIndex(quotes).map(quote => [quote.snapshotTime.slice(11, 16), quote.changeRate]), [['12:55', 0], ['13:00', 1], ['16:00', 2]])
})
