import assert from 'node:assert/strict'
import { test } from 'node:test'
import { snapshotRoute } from './markets.ts'
import { GROUP_KOREA, STOCK_KOREA, isSheetPagePath, legacyCustomTarget } from './sheetRoutes.ts'

test('구글에 등록돼 있던 옛 주소(/custom/sector)만 새 주소로 간다', () => {
  assert.equal(legacyCustomTarget('/custom/sector'), GROUP_KOREA)
  assert.equal(legacyCustomTarget('/custom'), null)
  assert.equal(legacyCustomTarget('/custom/stock'), null)
})

test('일본 옛 주소는 비공개 화면이라 이동시키지 않는다', () => {
  assert.equal(legacyCustomTarget('/custom/sector/japan'), null)
  assert.equal(legacyCustomTarget('/custom/stock/japan'), null)
})

test('끝 슬래시가 붙은 옛 주소도 새 주소로 간다', () => {
  assert.equal(legacyCustomTarget('/custom/sector/'), GROUP_KOREA)
})

test('옛 주소가 아니면 이동하지 않는다', () => {
  assert.equal(legacyCustomTarget('/group/korea'), null)
  assert.equal(legacyCustomTarget('/custom/unknown'), null)
  assert.equal(legacyCustomTarget('/map/korea'), null)
})

test('새 주소와 옛 주소는 모두 GROUP·STOCK 화면으로 본다', () => {
  for (const path of [GROUP_KOREA, snapshotRoute('/group', 'JAPAN'), STOCK_KOREA, snapshotRoute('/stock', 'JAPAN'), '/custom', '/custom/sector', '/custom/stock/japan']) assert.equal(isSheetPagePath(path), true, path)
  for (const path of ['/map/korea', '/graph/japan', '/summary', '/sectorx', '/admin/member']) assert.equal(isSheetPagePath(path), false, path)
})

test('미국 GROUP·STOCK 주소는 GROUP·STOCK 화면으로 센다', () => {
  assert.equal(snapshotRoute('/group', 'USA'), '/group/usa')
  assert.equal(snapshotRoute('/stock', 'USA'), '/stock/usa')
  assert.ok(isSheetPagePath(snapshotRoute('/group', 'USA')))
  assert.ok(isSheetPagePath(snapshotRoute('/stock', 'USA')))
  assert.equal(legacyCustomTarget(snapshotRoute('/group', 'USA')), null)
})
