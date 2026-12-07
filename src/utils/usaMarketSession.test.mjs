import assert from 'node:assert/strict'
import { test } from 'node:test'
import { USA_SESSION_GUIDE, usaCloseInKst, usaRangeInKst, usaRefreshHelp, usaSessionAt } from './usaMarketSession.ts'

test('현지 마감은 겨울에 한국 06:00, 서머타임에 05:00이고 모두 다음 날이다', () => {
  assert.deepEqual(usaCloseInKst('2026-11-13'), { time: '06:00', nextDay: true })
  assert.deepEqual(usaCloseInKst('2026-07-15'), { time: '05:00', nextDay: true })
})

test('서머타임이 바뀌는 날도 그날의 현지 마감으로 계산한다', () => {
  assert.deepEqual(usaCloseInKst('2026-03-06'), { time: '06:00', nextDay: true })
  assert.deepEqual(usaCloseInKst('2026-03-09'), { time: '05:00', nextDay: true })
  assert.deepEqual(usaCloseInKst('2026-10-30'), { time: '05:00', nextDay: true })
  assert.deepEqual(usaCloseInKst('2026-11-02'), { time: '06:00', nextDay: true })
})

test('새로고침 안내는 한국·일본처럼 5분 갱신과 지연을 알리고 한국 시간 마감·하루 한 번 문구가 없다', () => {
  assert.equal(usaRefreshHelp(), '5분마다 갱신됩니다.\n시세는 약 2분 지연됩니다.')
})

test('세션 안내는 한국 칩과 같은 세 시간대 이름을 쓴다', () => {
  assert.deepEqual(USA_SESSION_GUIDE.map(row => row.session), ['프리마켓', '정규장', '애프터마켓'])
})

test('보는 시각이 어느 세션인지 따라가고 16:00 종가 줄은 장 마감다', () => {
  const at = clock => usaSessionAt(`2026-11-27T${clock}:00`)
  assert.equal(at('04:00'), '프리마켓')
  assert.equal(at('09:25'), '프리마켓')
  assert.equal(at('09:30'), '프리마켓')
  assert.equal(at('09:35'), '정규장')
  assert.equal(at('15:55'), '정규장')
  assert.equal(at('16:00'), '장 마감')
  assert.equal(at('16:05'), '애프터마켓')
  assert.equal(at('20:00'), '애프터마켓')
  assert.equal(at('03:55'), '장 마감')
})

test('세션 안내의 한국 시각 칸은 서머타임에 따라 13·14시간을 더한다', () => {
  assert.equal(usaRangeInKst('04:00~09:30', new Date('2026-12-07T15:00:00Z')), '18:00~23:30')
  assert.equal(usaRangeInKst('09:30~16:00', new Date('2026-12-07T15:00:00Z')), '23:30~06:00')
  assert.equal(usaRangeInKst('16:00~20:00', new Date('2026-07-07T15:00:00Z')), '05:00~09:00')
})
