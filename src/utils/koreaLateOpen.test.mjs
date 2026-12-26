import assert from 'node:assert/strict'
import { test } from 'node:test'
import { graphFlowRange } from './flowRange.ts'
import { koreaClockTime } from './koreaClockTime.ts'
import { koreaLateOpenGuide, koreaRegularHours } from './koreaLateOpen.ts'
import { koreaReplayTimes, regularSessionTimes } from './replayTimes.ts'

const scheduleOf = (date, open, close, after, pre = null) => {
  const window = (start, end) => ({ startTime: `${date}T${start}:00`, endTime: `${date}T${end}:00` })
  return { date, status: 'TRADING_DAY', preMarket: pre && window(...pre), regularMarket: window(open, close), afterMarket: window(after, '20:00'), nxtOnlyWindows: [] }
}
const CSAT = scheduleOf('2026-11-19', '10:00', '16:30', '16:40')
const NEW_YEAR = scheduleOf('2026-01-02', '10:00', '15:30', '15:40')
const NORMAL = scheduleOf('2026-11-18', '09:00', '15:30', '15:40', ['08:00', '09:00'])

test('지연 개장일만 그날 시간표를 덧붙인다', () => {
  assert.deepEqual(koreaLateOpenGuide(CSAT), { title: '지연 개장 (수능)', guide: [{ session: '프리마켓', range: '없음' }, { session: '정규장', range: '10:00~16:30' }, { session: '애프터마켓', range: '16:40~20:00' }] })
  assert.equal(koreaLateOpenGuide(NEW_YEAR).title, '지연 개장 (새해 첫 거래일)')
  assert.equal(koreaLateOpenGuide(NEW_YEAR).guide[1].range, '10:00~15:30')
  assert.equal(koreaLateOpenGuide(NORMAL), null)
  assert.equal(koreaLateOpenGuide(undefined), null)
  assert.equal(koreaLateOpenGuide({ date: '2027-01-04', status: 'FAILED', preMarket: null, regularMarket: null, afterMarket: null, nxtOnlyWindows: [] }), null)
})

test('지연 개장일의 재생과 선은 그날 정규장 시간이다', () => {
  for (const [schedule, count, saved, shown] of [[CSAT, 79, '16:35', '16:30'], [NEW_YEAR, 67, '15:35', '15:30'], [NORMAL, 79, '15:35', '15:30']]) {
    const { open, close } = koreaRegularHours(schedule)
    const times = koreaReplayTimes(schedule.date, null, open, close)
    assert.deepEqual([times.length, times[0].slice(11, 16), times.at(-1).slice(11, 16)], [count, open, saved])
    const lastShownTime = koreaClockTime(times.at(-1), null, schedule)
    assert.equal(lastShownTime.slice(11, 16), shown)
    const slotCount = regularSessionTimes(schedule.date, null, open, close).length
    assert.equal(graphFlowRange({ times, slotCount, lastShownTime }, times.at(-1), 'KOREA').endLabel, close)
    assert.equal(graphFlowRange({ times: times.slice(0, 3), slotCount, lastShownTime: times[2] }, times[2], 'KOREA').endLabel, close)
  }
  assert.deepEqual(koreaReplayTimes('2026-11-19', '2026-11-19T09:30:00', '10:00', '16:30'), [])
})
