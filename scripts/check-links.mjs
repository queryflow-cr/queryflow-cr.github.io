import fs from 'node:fs'
import path from 'node:path'

const distDir = path.resolve('docs/.vitepress/dist')

function walk(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full))
    else if (entry.isFile() && entry.name.endsWith('.html')) out.push(full)
  }
  return out
}

const pages = new Map()
const idRe = /\bid="([^"]+)"/g
const hrefRe = /<a\b[^>]*\bhref="([^"]+)"/g

for (const file of walk(distDir)) {
  const html = fs.readFileSync(file, 'utf8')
  const rel = '/' + path.relative(distDir, file).split(path.sep).join('/')
  let clean = rel
  if (clean.endsWith('/index.html')) clean = clean.slice(0, -10) || '/'
  else if (clean.endsWith('.html')) clean = clean.slice(0, -5)

  const ids = new Set()
  for (const m of html.matchAll(idRe)) ids.add(m[1])

  const hrefs = []
  for (const m of html.matchAll(hrefRe)) hrefs.push(m[1])

  pages.set(clean, { ids, hrefs })
}

const broken = []
for (const [url, { hrefs }] of pages.entries()) {
  for (const href of hrefs) {
    if (/^(https?:|mailto:|javascript:)/.test(href)) continue
    let targetUrl = url
    let frag = null
    if (href.startsWith('#')) {
      frag = href.slice(1)
    } else {
      const [rawPath, rawFrag] = href.split('#', 2)
      frag = rawFrag ?? null
      const base = rawPath || '/'
      const noSlash = base !== '/' && base.endsWith('/') ? base.slice(0, -1) : base
      const withSlash = base === '/' ? '/' : `${noSlash}/`
      if (pages.has(base)) targetUrl = base
      else if (pages.has(noSlash)) targetUrl = noSlash
      else if (pages.has(withSlash)) targetUrl = withSlash
      else {
        broken.push(`${url} -> ${href} (missing page)`)
        continue
      }
    }
    if (frag && !pages.get(targetUrl).ids.has(frag)) {
      broken.push(`${url} -> ${href} (missing anchor #${frag})`)
    }
  }
}

console.log(`Checked ${pages.size} built HTML pages.`)
if (broken.length > 0) {
  console.error(`Found ${broken.length} broken internal link(s):`)
  for (const item of broken) console.error(`  ${item}`)
  process.exit(1)
}
console.log('All internal links and heading anchors are valid.')
