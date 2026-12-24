import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const ROOT = join(import.meta.dirname, '..')
const PARTS = join('components', 'settings', 'SettingItemParts.tsx')

// 설정창 항목의 제목·설명·180px 자리를 화면마다 적으면 글자와 간격이 어긋난다(2026-12-24 사용자 결정). SettingItem 부품만 쓴다.
export function findDirectItems(source) {
  return source.split('\n').flatMap((line, index) => (/settings-plain-title|settings-ops-item|<(p|span|div) className=["{`]+settings-description/.test(line) && !/^\s*\/\//.test(line) ? [index + 1] : []))
}

test('직접 적은 설정 항목을 찾아낸다', () => {
  assert.deepEqual(findDirectItems('<h2 className="settings-plain-title m-0">기간</h2>'), [1])
  assert.deepEqual(findDirectItems('\n<p className={`settings-description mt-1`}>설명</p>'), [2])
  assert.deepEqual(findDirectItems('<SettingItem title="기간" description="설명">'), [])
})

test('설정 항목의 제목·설명·자리는 SettingItemParts.tsx만 그린다', () => {
  const found = readdirSync(ROOT, { recursive: true })
    .filter(file => file.endsWith('.tsx') && file !== PARTS)
    .flatMap(file => findDirectItems(readFileSync(join(ROOT, file), 'utf8')).map(line => `${file}:${line}`))
  assert.deepEqual(found, [])
})
