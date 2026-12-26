import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHART_INDICATORS, SIDE_INDICATORS, changeFrom, nightChart, nightPosition } from './overnightIndicators.ts'

const night = { start: '2026-12-23T11:00:00Z', end: '2026-12-23T23:00:00Z', regularOpen: '2026-12-23T14:30:00Z', regularClose: '2026-12-23T21:00:00Z' }
const indicator = over => ({ code: 'SP500_FUTURES', price: 110, previousClose: 90, basePrice: 100, endPrice: 110, points: [], ...over })

test('지표 이름표는 서버 지표 14개와 짝이 맞고 겹치지 않는다', () => {
  const codes = [...CHART_INDICATORS, ...SIDE_INDICATORS].map(label => label.code)
  assert.equal(new Set(codes).size, 14)
})

test('큰 칸은 한 줄에 세 개씩 빈자리 없이 찬다', () => {
  assert.equal(CHART_INDICATORS.length, 9)
})

test('등락은 기준 값에서 계산하고 부호를 붙인다', () => {
  assert.deepEqual(changeFrom(7442.25, 7383.5, 2), { amount: '+58.75', rate: '+0.80%', direction: 1 })
  assert.deepEqual(changeFrom(81.39, 84.34, 2), { amount: '-2.95', rate: '-3.50%', direction: -1 })
})

test('변화가 0이면 부호가 없고, 기준 값이 없으면 등락도 없다', () => {
  assert.deepEqual(changeFrom(100, 100, 2), { amount: '0.00', rate: '0.00%', direction: 0 })
  assert.equal(changeFrom(100, null, 2), null)
  assert.equal(changeFrom(null, 100, 2), null)
})

test('정규장 시각은 밤 12시간 안의 자리로 바뀐다', () => {
  assert.equal(nightPosition(night.start, night), 0)
  assert.equal(nightPosition(night.end, night), 100)
  assert.ok(Math.abs(nightPosition(night.regularOpen, night) - 29.17) < 0.01)
})

test('첫 거래가 20시 무렵이면 선이 20시 값에서 시작한다', () => {
  const chart = nightChart(indicator({ points: [{ time: '2026-12-23T11:05:00Z', price: 105 }, { time: '2026-12-23T11:10:00Z', price: 110 }] }), night)
  assert.equal(chart.baseY, 98)
  assert.ok(chart.line.startsWith('M0.00 98L'))
})

test('늦게 열리는 지표는 첫 거래부터 그리고, 오래 비면 선을 끊는다', () => {
  const chart = nightChart(indicator({ points: [{ time: '2026-12-23T14:00:00Z', price: 105 }, { time: '2026-12-23T14:05:00Z', price: 106 }, { time: '2026-12-23T17:00:00Z', price: 110 }] }), night)
  assert.ok(chart.line.startsWith('M25.00 '))
  assert.equal(chart.line.split('M').length - 1, 2)
})

test('20시 값이 없는 밤은 전일 종가로 색만 나누고, 거래가 없으면 그리지 않는다', () => {
  const points = [{ time: '2026-12-23T14:35:00Z', price: 95 }]
  assert.equal(nightChart(indicator({ basePrice: null, points }), night).baseY, 98)
  assert.equal(nightChart(indicator({}), night), null)
})
