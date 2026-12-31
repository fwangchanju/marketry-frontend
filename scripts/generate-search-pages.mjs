import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const siteUrl = 'https://marketry.co.kr'
const escapeHtml = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

function replaceOnce(html, pattern, replacement) {
  const matches = [...html.matchAll(pattern)]
  if (matches.length !== 1) throw new Error(`Expected one metadata tag for ${pattern}, found ${matches.length}`)
  return html.replace(pattern, () => replacement)
}

// 링크 미리보기 그림(2026-12-26 사용자 결정) — MAP·GRAPH는 그 국가의 지도, 나머지는 네 국가를 모은 첫 화면 그림이다.
// 고정 그림이고 public/images/og에 있다. 그림을 바꿀 때는 메신저가 옛 그림을 다시 쓰지 않게 파일 이름도 바꾼다.
export function previewImagePath(path) {
  const market = /^\/(?:map|graph)\/(korea|japan|taiwan|usa)(?:\/|$)/.exec(path)?.[1]
  return `/images/og/${market ?? 'home'}-4.jpg`
}

export function renderSearchPage(template, path, { title, description, canonicalPath = path }) {
  const url = escapeHtml(`${siteUrl}${canonicalPath}`)
  const safeTitle = escapeHtml(title)
  const safeDescription = escapeHtml(description)
  let html = replaceOnce(template, /<title>[^<]*<\/title>/g, `<title>${safeTitle}</title>`)
  html = replaceOnce(html, /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?\s*>/g, `<link rel="canonical" href="${url}" />`)
  html = replaceOnce(html, /<meta\s+name="description"\s+content="[^"]*"\s*\/?\s*>/g, `<meta name="description" content="${safeDescription}" />`)
  html = replaceOnce(html, /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?\s*>/g, `<meta property="og:url" content="${url}" />`)
  html = replaceOnce(html, /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?\s*>/g, `<meta property="og:title" content="${safeTitle}" />`)
  html = replaceOnce(html, /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?\s*>/g, `<meta property="og:description" content="${safeDescription}" />`)
  html = replaceOnce(html, /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?\s*>/g, `<meta property="og:image" content="${siteUrl}${previewImagePath(canonicalPath)}" />`)
  if (path !== '/') {
    const siteNameSchema = /<script\s+type="application\/ld\+json"\s+data-site-name>[\s\S]*?<\/script>\s*/g
    if ([...html.matchAll(siteNameSchema)].length !== 1) throw new Error('Expected one site name schema block for the homepage')
    html = html.replace(siteNameSchema, '')
  }
  return html
}

// 열어 둔 탭이 새 배포를 알아보는 버전(src/utils/autoReload.ts). 화면 파일 이름에는 내용으로 만든 값이 붙으므로, 첫 HTML이 부르는 파일 이름만으로 만든다.
// 같은 화면을 다시 빌드하면 값이 같다.
export function appVersionOf(html) {
  const files = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map(match => match[1]).sort()
  if (files.length === 0) throw new Error('Expected built asset files in dist/index.html')
  return createHash('sha256').update(files.join('\n')).digest('hex').slice(0, 16)
}

export function withAppVersion(html, version) {
  return replaceOnce(html, /<\/head>/g, `<meta name="app-version" content="${version}" /></head>`)
}

async function generate() {
  const pages = JSON.parse(await readFile('src/utils/searchMetadata.json', 'utf8'))
  const built = await readFile('dist/index.html', 'utf8')
  const version = appVersionOf(built)
  const template = withAppVersion(built, version)
  for (const [path, page] of Object.entries(pages)) {
    // 첫 화면은 아래에서 index.html로 쓴다.
    if (path === '/') continue
    if (!/^\/(?:map|graph|info|(?:map|graph)\/korea(?:\/(?:kospi|kosdaq))?|(?:map|graph)\/(?:japan|usa|taiwan)|info\/guide)$/.test(path)) throw new Error(`Unexpected search page path: ${path}`)
    if (page.canonicalPath && !/^(?:\/(?:map|graph)\/korea|\/info\/guide)$/.test(page.canonicalPath)) throw new Error(`Unexpected canonical search page path: ${page.canonicalPath}`)
    const destination = resolve('dist', `.${path}.html`)
    await mkdir(dirname(destination), { recursive: true })
    await writeFile(destination, renderSearchPage(template, path, page))
  }
  await writeFile('dist/index.html', renderSearchPage(template, '/', pages['/']))
  await writeFile('dist/version.json', JSON.stringify({ version }))
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await generate()
