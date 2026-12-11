import assert from 'node:assert/strict'
import test from 'node:test'
import { SNAPSHOT_MARKET_LIST, SNAPSHOT_SEGMENT_PATTERN, snapshotMarketBySegment, snapshotMarketInfo, snapshotRoute, taiwanListingOf } from './markets.ts'
import { SECTOR_JAPAN, SECTOR_USA, STOCK_JAPAN, STOCK_USA } from './customRoutes.ts'

test('해외 시장 목록: 주소 조각·배지 글자·목록 이름', () => {
  assert.deepEqual(SNAPSHOT_MARKET_LIST.map(market => [market.id, market.routeSegment, market.badgeLabel, market.menuLabel]), [
    ['JAPAN', 'japan', 'NIKKEI 225', 'JAPAN'],
    ['TAIWAN', 'taiwan', 'T-STOCK', 'TAIWAN'],
    ['USA', 'usa', 'S&P 500', 'USA'],
  ])
  assert.equal(SNAPSHOT_SEGMENT_PATTERN, 'japan|taiwan|usa')
  assert.equal(snapshotMarketInfo('USA').badgeLabel, 'S&P 500')
})

test('주소 조각으로 시장을 찾는다', () => {
  assert.equal(snapshotMarketBySegment('japan')?.id, 'JAPAN')
  assert.equal(snapshotMarketBySegment('usa')?.id, 'USA')
  assert.equal(snapshotMarketBySegment('korea'), null)
  assert.equal(snapshotMarketBySegment(null), null)
})

test('해외 시장 주소는 화면 이름 뒤에 시장 조각이 붙는다', () => {
  assert.equal(snapshotRoute('/map', 'JAPAN'), '/map/japan')
  assert.equal(snapshotRoute('/graph', 'USA'), '/graph/usa')
  assert.equal(snapshotRoute('/summary', 'JAPAN'), '/summary/japan')
  assert.equal(snapshotRoute('/sector', 'USA'), '/sector/usa')
  assert.equal(snapshotRoute('/stock', 'JAPAN'), '/stock/japan')
})

test('섹터·주식 주소 상수는 예전 값과 같다', () => {
  assert.deepEqual([SECTOR_JAPAN, STOCK_JAPAN, SECTOR_USA, STOCK_USA], ['/sector/japan', '/stock/japan', '/sector/usa', '/stock/usa'])
})

test('대만 상장·장외는 대만 주소 아래에서만 찾는다', () => {
  assert.equal(taiwanListingOf('/map/taiwan/twse')?.id, 'TWSE')
  assert.equal(taiwanListingOf('/graph/taiwan/tpex')?.badgeLabel, 'TPEx')
  assert.equal(taiwanListingOf('/map/taiwan'), null)
  assert.equal(taiwanListingOf('/chart/taiwan/tpex'), null)
  assert.equal(taiwanListingOf('/map/korea/kospi'), null)
})
