import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const src = join(dirname(fileURLToPath(import.meta.url)), '..')

test('캡처창 열기·복사 상태는 공통 훅에서만 만든다', () => {
  for (const folder of ['pages', 'components', 'markets']) {
    for (const name of readdirSync(join(src, folder), { recursive: true }).filter(file => file.endsWith('.tsx'))) {
      const source = readFileSync(join(src, folder, name), 'utf8')
      assert.ok(!source.includes('setCopyStatus') && !source.includes('setIsShareOpen'), `${name}: useScreenshotShare를 쓴다`)
      assert.ok(!source.includes('copyDataUrlToClipboard'), `${name}: 복사 함수를 직접 부르지 않는다`)
    }
  }
})
