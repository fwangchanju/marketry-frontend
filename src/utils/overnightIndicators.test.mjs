import assert from 'node:assert/strict'
import { test } from 'node:test'
import { INDICATOR_GROUPS, changeFrom, chartLabelOf, nextSelection, nightChart, nightPosition } from './overnightIndicators.ts'

const night = { start: '2026-12-23T11:00:00Z', end: '2026-12-23T23:00:00Z', regularOpen: '2026-12-23T14:30:00Z', regularClose: '2026-12-23T21:00:00Z' }
const indicator = over => ({ code: 'SP500_FUTURES', price: 110, previousClose: 90, basePrice: 100, endPrice: 110, points: [], ...over })

test('지표는 묶음 네 개에 네 개씩이고, 기본 차트까지 합쳐 겹치지 않는다', () => {
  assert.deepEqual(INDICATOR_GROUPS.map(group => group.items.length), [4, 4, 4, 4])
  const codes = INDICATOR_GROUPS.flatMap(group => [...(group.chart ? [group.chart] : []), ...group.items]).map(label => label.code)
  assert.equal(codes.length, 19)
  assert.equal(new Set(codes).size, 19)
})

test('기본 차트가 따로 있는 묶음은 고른 지표를 다시 누르면 기본 차트로 돌아간다', () => {
  const group = INDICATOR_GROUPS.find(item => item.title === '반도체')
  assert.equal(chartLabelOf(group, null).code, 'SOXX')
  const picked = nextSelection(group, null, 'MICRON')
  assert.equal(chartLabelOf(group, picked).code, 'MICRON')
  assert.equal(nextSelection(group, picked, 'NVIDIA'), 'NVIDIA')
  assert.equal(chartLabelOf(group, nextSelection(group, picked, 'MICRON')).code, 'SOXX')
})

test('기본 차트가 없는 묶음은 첫 지표로 시작하고 다시 눌러도 그대로다', () => {
  const group = INDICATOR_GROUPS.find(item => item.title === '아시아')
  assert.equal(chartLabelOf(group, null).code, 'EWY')
  assert.equal(chartLabelOf(group, nextSelection(group, 'USD_JPY', 'USD_JPY')).code, 'USD_JPY')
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
