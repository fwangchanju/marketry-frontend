import assert from 'node:assert/strict'
import { test } from 'node:test'
import { currencySuffix } from './currencyUnit.ts'
import { draftScopeOfKeyMap } from './settingsDraft.ts'
import { JAPAN_MAP_DRAFT_KEY_MAP } from './japanMapSettings.ts'
import { USA_MAP_DEFAULTS, USA_MAP_DRAFT_KEY_MAP, USA_MAP_SETTING_PREFIX, usaMapManagedDefaults, usaMapSettingKey } from './usaMapSettings.ts'

test('미국 지도 내 기준 저장 이름은 usa.mine.으로 시작한다', () => {
  assert.equal(USA_MAP_SETTING_PREFIX, 'usa.mine.')
  assert.equal(usaMapSettingKey('maxDepth'), 'usa.mine.maxDepth')
})

test('설정 항목마다 변경 점 이름 표에 미국 저장 이름이 하나씩 있다', () => {
  const targets = Object.values(USA_MAP_DRAFT_KEY_MAP)
  for (const name of Object.keys(USA_MAP_DEFAULTS)) {
    assert.ok(targets.includes(usaMapSettingKey(name)), `${name}의 변경 점 이름이 없다`)
  }
  assert.equal(new Set(targets).size, targets.length)
})

test('미국 설정의 임시값은 일본과 따로 센다', () => {
  assert.equal(draftScopeOfKeyMap(USA_MAP_DRAFT_KEY_MAP), 'usa')
  assert.equal(draftScopeOfKeyMap(JAPAN_MAP_DRAFT_KEY_MAP), 'japan')
})

test('변경 점 이름 표가 비어 있으면 일본 범위로 본다', () => {
  assert.equal(draftScopeOfKeyMap({}), 'japan')
})

test('시가총액 뒤에는 해외 화폐만 단위를 붙이고 원은 붙이지 않는다', () => {
  assert.equal(currencySuffix('원'), '')
  assert.equal(currencySuffix('JPY'), ' JPY')
  assert.equal(currencySuffix('USD'), ' USD')
})

test('미국 지도 기본값은 관리자가 정한 usa 값을 코드 기본값 위에 얹고 일본 값은 쓰지 않는다', () => {
  const managed = usaMapManagedDefaults({ usa: { maxDepth: 1, topPickCount: 5, unknown: 1 }, japan: { decimalPlaces: 2 } })
  assert.equal(managed.maxDepth, 1)
  assert.equal(managed.topPickCount, 5)
  assert.equal(managed.decimalPlaces, USA_MAP_DEFAULTS.decimalPlaces)
  assert.equal('unknown' in managed, false)
  assert.deepEqual(usaMapManagedDefaults(undefined), USA_MAP_DEFAULTS)
})
