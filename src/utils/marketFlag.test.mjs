import assert from 'node:assert/strict'
import { test } from 'node:test'
import { KOREA_FLAG, flagForPath, flagOfSnapshotMarket } from './marketFlag.ts'

test('한국 시장은 태극기 하나다', () => {
  assert.equal(KOREA_FLAG, 'KR')
})

test('일본은 일장기, 미국은 성조기다', () => {
  assert.equal(flagOfSnapshotMarket('JAPAN'), 'JP')
  assert.equal(flagOfSnapshotMarket('USA'), 'US')
})

test('한국 시장 화면은 KOREA·KOSPI·KOSDAQ 모두 태극기다', () => {
  for (const path of ['/map/korea', '/map/korea/kospi', '/map/korea/kosdaq', '/graph/korea', '/graph/korea/kospi', '/chart/korea', '/chart/korea/005930', '/calendar/korea', '/trend/korea', '/group/korea', '/stock/korea', '/map', '/graph']) {
    assert.equal(flagForPath(path), 'KR', path)
  }
})

test('일본·미국 시장 화면은 각자의 국기다', () => {
  for (const page of ['map', 'graph', 'chart', 'calendar', 'trend', 'group', 'stock']) {
    assert.equal(flagForPath(`/${page}/japan`), 'JP', page)
    assert.equal(flagForPath(`/${page}/usa`), 'US', page)
  }
})

test('내 기준 표시가 붙은 목록 주소도 각자의 국기다', () => {
  for (const kind of ['group', 'stock']) {
    for (const [current, flag] of [['korea', 'KR'], ['japan', 'JP'], ['taiwan', 'TW'], ['usa', 'US']]) {
      assert.equal(flagForPath(`/${kind}/${current}?mode=MINE`), flag, `${kind} ${current}`)
    }
  }
})

test('시장 화면이 아니면 국기가 없다', () => {
  for (const path of ['/', '/test/tonight', '/test/country', '/test/compare', '/admin/member', '/admin/message', '/info/terms', '/profile', '/login']) {
    assert.equal(flagForPath(path), null, path)
  }
})
