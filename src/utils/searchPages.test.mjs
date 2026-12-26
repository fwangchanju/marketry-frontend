import { strict as assert } from 'node:assert'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { previewImagePath, renderSearchPage } from '../../scripts/generate-search-pages.mjs'

const template = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
const pages = JSON.parse(readFileSync(new URL('./searchMetadata.json', import.meta.url), 'utf8'))

test('검색 페이지마다 첫 HTML에 각 제목과 대표 주소가 들어간다', () => {
  // 11개(한국 등록 주소와 별칭) + 일본·미국·대만 지도·그래프 6개.
  assert.equal(Object.keys(pages).length, 17)
  for (const [path, page] of Object.entries(pages)) {
    const html = renderSearchPage(template, path, page)
    assert.ok(html.includes(`<title>${page.title}</title>`))
    assert.ok(html.includes(`<link rel="canonical" href="https://marketry.co.kr${page.canonicalPath ?? path}" />`))
    assert.ok(html.includes(`<meta name="description" content="${page.description}" />`))
    assert.ok(html.includes(`<meta property="og:url" content="https://marketry.co.kr${page.canonicalPath ?? path}" />`))
    assert.ok(html.includes('<div id="root"></div>'))
  }
})

test('제목과 설명의 HTML 특수문자를 안전하게 표현한다', () => {
  const html = renderSearchPage(template, '/summary', { title: 'A & B <C>', description: '"A & B"' })
  assert.ok(html.includes('<title>A &amp; B &lt;C&gt;</title>'))
  assert.ok(html.includes('content="&quot;A &amp; B&quot;"'))
})

test('링크 미리보기 그림은 MAP·GRAPH면 그 국가, 나머지는 첫 화면 그림이고 파일이 있다', () => {
  const expected = { '/': 'home', '/info/guide': 'home', '/map': 'korea', '/graph': 'korea', '/map/korea/kospi': 'korea', '/graph/japan': 'japan', '/map/taiwan': 'taiwan', '/graph/usa': 'usa' }
  for (const [path, name] of Object.entries(expected)) {
    const html = renderSearchPage(template, path, pages[path])
    assert.ok(html.includes(`<meta property="og:image" content="https://marketry.co.kr/images/og/${name}-2.jpg" />`), path)
    assert.ok(existsSync(new URL(`../../public${previewImagePath(pages[path].canonicalPath ?? path)}`, import.meta.url)), path)
  }
})
