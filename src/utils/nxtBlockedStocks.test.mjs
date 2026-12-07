import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatNxtBlockedLine } from './nxtBlockedStocks.ts'

test('막힌 종목이 없으면 줄을 만들지 않는다', () => {
  assert.equal(formatNxtBlockedLine([]), null)
})

test('한 종목이면 줄 전체를 괄호로 감싸고 이름 뒤 대괄호에 사유를 쓴다', () => {
  assert.equal(formatNxtBlockedLine([{ stockName: '안랩', orderWarning: '5' }]), '(NXT 불가: 안랩[투자경고])')
})

test('세 종목까지 이름을 쓰고 나머지는 외 N종목으로 줄인다', () => {
  const stocks = [
    { stockName: '안랩', orderWarning: '5' },
    { stockName: '코위버', orderWarning: '3' },
    { stockName: '썸에이지', orderWarning: '4' },
    { stockName: '동양2우B', orderWarning: '2' },
    { stockName: '덕성우', orderWarning: '3' },
  ]
  assert.equal(formatNxtBlockedLine(stocks), '(NXT 불가: 안랩[투자경고], 코위버[단기과열], 썸에이지[관리종목] 외 2종목)')
})

test('뜻을 모르는 값은 사유 없이 이름만 쓴다', () => {
  assert.equal(formatNxtBlockedLine([{ stockName: '새종목', orderWarning: '9' }]), '(NXT 불가: 새종목)')
})
