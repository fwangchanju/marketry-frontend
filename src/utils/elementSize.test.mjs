import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const ROOT = join(import.meta.dirname, '..')

test('요소의 폭과 높이를 같이 재는 일은 useElementSize만 한다', () => {
  const found = readdirSync(ROOT, { recursive: true })
    .filter(file => /\.tsx?$/.test(file) && file !== join('hooks', 'useElementSize.ts'))
    .filter(file => /setSize\(\{ width: \w+\.clientWidth, height: \w+\.clientHeight \}\)/.test(readFileSync(join(ROOT, file), 'utf8')))
  assert.deepEqual(found, [])
})
