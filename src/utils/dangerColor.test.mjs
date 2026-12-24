import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const ROOT = join(import.meta.dirname, '..')

test('주의 빨강은 dangerColor.ts에만 적는다', () => {
  const found = readdirSync(ROOT, { recursive: true })
    .filter(file => /\.tsx?$/.test(file) && ![join('utils', 'dangerColor.ts'), join('utils', 'heatmapColorScale.ts')].includes(file))
    .filter(file => /#bc2f2f/i.test(readFileSync(join(ROOT, file), 'utf8')))
  assert.deepEqual(found, [])
})
