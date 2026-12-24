import assert from 'node:assert/strict'
import { test } from 'node:test'
import { koreaClockTime } from './koreaClockTime.ts'

const at = (clock, day = '2026-12-23') => `${day}T${clock}:00`

test('프리마켓이 끝난 뒤 받은 08:55는 08:50으로 보인다', () => {
  assert.equal(koreaClockTime(at('08:45')), at('08:45'))
  assert.equal(koreaClockTime(at('08:50')), at('08:50'))
  assert.equal(koreaClockTime(at('08:55')), at('08:50'))
  assert.equal(koreaClockTime(at('09:00')), at('09:00'))
})

test('정규장이 끝난 뒤 받은 15:35는 15:30으로 보인다', () => {
  assert.equal(koreaClockTime(at('15:25')), at('15:25'))
  assert.equal(koreaClockTime(at('15:35')), at('15:30'))
  assert.equal(koreaClockTime(at('15:40')), at('15:40'))
  assert.equal(koreaClockTime(at('15:35'), at('15:40')), at('15:30'))
})

test('수능일은 그날 시간외 시작에 맞춰 16:35를 16:30으로 보이고 15:35는 그대로 둔다', () => {
  const day = '2026-11-19'
  assert.equal(koreaClockTime(at('16:35', day), at('16:40', day)), at('16:30', day))
  assert.equal(koreaClockTime(at('15:35', day), at('16:40', day)), at('15:35', day))
})

test('오늘 시간표가 있으면 프리마켓·정규장 시각을 그 시간표로 정한다', () => {
  const window = (start, end) => ({ startTime: at(start), endTime: at(end) })
  const schedule = { date: '2026-12-23', status: 'TRADING_DAY', preMarket: window('09:00', '09:50'), regularMarket: window('10:00', '16:30'), afterMarket: window('16:40', '20:00'), nxtOnlyWindows: [] }
  assert.equal(koreaClockTime(at('08:55'), null, schedule), at('08:55'))
  assert.equal(koreaClockTime(at('09:55'), null, schedule), at('09:50'))
  assert.equal(koreaClockTime(at('16:35'), null, schedule), at('16:30'))
  // 다른 날짜의 시간표는 쓰지 않는다.
  assert.equal(koreaClockTime(at('08:55', '2026-12-22'), null, schedule), at('08:50', '2026-12-22'))
})
