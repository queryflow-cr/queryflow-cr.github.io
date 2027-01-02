import fs from 'node:fs'
import path from 'node:path'

export interface ApiLoc {
  f?: string
  l?: number
  u?: string
}

export interface ApiMethod {
  id: string
  name: string
  sig?: string
  abstract?: boolean
  doc?: string
  summary?: string
  loc?: ApiLoc
}

export interface ApiConst {
  name: string
  value: string
  doc?: string
}

export interface ApiType {
  id: string
  name: string
  kind: string
  ns?: string
  abstract?: boolean
  alias?: boolean
  aliased?: string
  enum?: boolean
  super?: string
  ancestors?: string[]
  includes?: string[]
  extends?: string[]
  subclasses?: string[]
  included_by?: string[]
  doc?: string
  locs?: ApiLoc[]
  consts?: ApiConst[]
  ctors?: ApiMethod[]
  cm?: ApiMethod[]
  im?: ApiMethod[]
  macros?: ApiMethod[]
  children?: string[]
}

export interface ShardDoc {
  shard: string
  repo: string
  group: string
  subgroup: string
  guide: string
  summary: string
  ref: string
  generated_at: string
  stats: { types: number; methods: number; constants: number }
  types: ApiType[]
}

export interface ManifestShard {
  shard: string
  repo: string
  group: string
  subgroup: string
  guide: string
  summary: string
  stats: { types: number; methods: number; constants: number }
  bytes: number
  top_types: string[]
}

export interface ApiManifest {
  generated_at: string
  ref: string
  totals: { shards: number; types: number; methods: number; constants: number; bytes: number }
  shards: ManifestShard[]
}

export const API_DATA_DIR = path.resolve(__dirname, '../.api-data')

export function readManifest(): ApiManifest {
  return JSON.parse(fs.readFileSync(path.join(API_DATA_DIR, 'manifest.json'), 'utf8'))
}

export function readShardDoc(shard: string): ShardDoc {
  return JSON.parse(fs.readFileSync(path.join(API_DATA_DIR, `${shard}.json`), 'utf8'))
}

/**
 * Computes collision-free, case-insensitive-safe URL slugs for every type in a shard.
 * Example: "QueryFlow::Session" -> "QueryFlow/Session".
 * Handles APFS/Windows case collisions (e.g. QueryFlow::PG vs QueryFlow::Pg).
 */
export function buildSlugMap(types: ApiType[]): Map<string, string> {
  const map = new Map<string, string>()
  const usedLower = new Set<string>()

  for (const t of types) {
    const base = t.id.replace(/\([^)]*\)/g, '').replace(/::/g, '/')
    let candidate = base
    let n = 2
    while (usedLower.has(candidate.toLowerCase())) {
      candidate = `${base}-${t.kind}`
      if (usedLower.has(candidate.toLowerCase())) {
        candidate = `${base}-${n++}`
      }
    }
    usedLower.add(candidate.toLowerCase())
    map.set(t.id, candidate)
  }
  return map
}

export function memberCount(t: ApiType): number {
  return (t.ctors?.length ?? 0) + (t.cm?.length ?? 0) + (t.im?.length ?? 0) + (t.macros?.length ?? 0)
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Sanitizes a Crystal docstring into safe VitePress Markdown:
 * - Preserves fenced code blocks (defaulting untagged fences to `crystal`) so Shiki highlights them.
 * - Escapes raw `<...>` tags and Vue `{{` mustaches outside code fences and inline backticks.
 * - Demotes headings (`#` -> `####`) so they don't break the page's h2/h3 outline.
 */
export function sanitizeCrystalMarkdown(doc?: string): string {
  if (!doc) return ''
  const lines = doc.replace(/\r\n/g, '\n').split('\n')
  const out: string[] = []
  let inFence = false
  let fenceMarker = '```'

  for (const rawLine of lines) {
    const trimmed = rawLine.trimStart()
    if (!inFence) {
      const m = trimmed.match(/^(`{3,}|~{3,})([a-zA-Z0-9_+-]*)\s*$/)
      if (m) {
        inFence = true
        fenceMarker = m[1]
        const lang = m[2] || 'crystal'
        out.push(`${fenceMarker}${lang}`)
        continue
      }

      // Demote any markdown headings inside docstrings to bold or h4
      const hm = rawLine.match(/^(#{1,6})\s+(.+)$/)
      let line = hm ? `#### ${hm[2]}` : rawLine

      // Escape `<...>` and `{{` outside inline code spans
      line = line
        .split(/(`+[^`]*`+)/g)
        .map((part, idx) => {
          if (idx % 2 === 1) return part
          return part
            .replace(/\{\{/g, '&#123;&#123;')
            .replace(/\}\}/g, '&#125;&#125;')
            .replace(/<([A-Za-z/!][^>]*)>/g, '&lt;$1&gt;')
            .replace(/<(?=[A-Za-z0-9_])/g, '&lt;')
        })
        .join('')

      out.push(line)
    } else {
      if (trimmed.startsWith(fenceMarker) && trimmed.slice(fenceMarker.length).trim() === '') {
        inFence = false
        out.push(fenceMarker)
      } else {
        out.push(rawLine)
      }
    }
  }

  if (inFence) {
    out.push(fenceMarker)
  }

  return out.join('\n').trim()
}

function renderTypeRef(shard: string, typeId: string, slugMap: Map<string, string>): string {
  const slug = slugMap.get(typeId)
  if (slug) {
    return `<a class="qf-api-rel-chip" href="/api/${shard}/${slug}">${escapeHtml(typeId)}</a>`
  }
  return `<code>${escapeHtml(typeId)}</code>`
}

/** Splits top-level comma-separated parameters inside `(...)` while respecting nesting and strings. */
function splitTopLevelParams(inner: string): string[] {
  const parts: string[] = []
  let depthParen = 0
  let depthBracket = 0
  let depthBrace = 0
  let quote: string | null = null
  let escaped = false
  let start = 0

  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i]
    if (quote) {
      if (escaped) {
        escaped = false
      } else if (ch === '\\') {
        escaped = true
      } else if (ch === quote) {
        quote = null
      }
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
    } else if (ch === '(') {
      depthParen++
    } else if (ch === ')') {
      depthParen--
    } else if (ch === '[') {
      depthBracket++
    } else if (ch === ']') {
      depthBracket--
    } else if (ch === '{') {
      depthBrace++
    } else if (ch === '}') {
      depthBrace--
    } else if (ch === ',' && depthParen === 0 && depthBracket === 0 && depthBrace === 0) {
      parts.push(inner.slice(start, i).trim())
      start = i + 1
    }
  }
  const tail = inner.slice(start).trim()
  if (tail) parts.push(tail)
  return parts
}

/** Formats a Crystal def/macro signature as valid Crystal code, wrapping long parameter lists cleanly. */
function formatCrystalSignature(header: string, rawSig?: string): string {
  const sig = (rawSig ?? '').trim()
  const oneLine = sig ? (sig.startsWith('(') ? `${header}${sig}` : `${header} ${sig}`) : header
  if (oneLine.length <= 88 || !sig.startsWith('(')) {
    return oneLine
  }

  // Find matching closing ')' for the parameter list
  let depth = 0
  let quote: string | null = null
  let escaped = false
  let closeIdx = -1
  for (let i = 0; i < sig.length; i++) {
    const ch = sig[i]
    if (quote) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") quote = ch
    else if (ch === '(') depth++
    else if (ch === ')') {
      depth--
      if (depth === 0) {
        closeIdx = i
        break
      }
    }
  }
  if (closeIdx <= 1) return oneLine

  const inner = sig.slice(1, closeIdx)
  const rest = sig.slice(closeIdx + 1)
  const params = splitTopLevelParams(inner)
  if (params.length <= 1) return oneLine

  return `${header}(\n${params.map((p) => `  ${p},`).join('\n')}\n)${rest}`
}

function renderMethodSection(title: string, isClassMethod: boolean, keyword: string, methods?: ApiMethod[]): string {
  if (!methods || methods.length === 0) return ''
  const parts: string[] = [`## ${title} (${methods.length})\n`]

  for (const m of methods) {
    const absPrefix = m.abstract ? 'abstract ' : ''
    const recvPrefix = isClassMethod ? 'self.' : ''
    const header = `${absPrefix}${keyword} ${recvPrefix}${m.name}`
    const code = formatCrystalSignature(header, m.sig)
    const srcLink = m.loc?.u
      ? `<a class="qf-api-source-link" href="${escapeHtml(m.loc.u)}" target="_blank" rel="noopener noreferrer">source ↗</a>`
      : ''

    parts.push(
      `<div class="qf-api-member">\n` +
        `<div class="qf-api-sig-row">\n` +
        `<div class="qf-api-sig">\n\n\`\`\`crystal\n${code}\n\`\`\`\n\n</div>\n` +
        `${srcLink}\n` +
        `</div>\n`,
    )
    if (m.doc) {
      parts.push(`\n<div class="qf-api-doc qf-api-doc-sm">\n\n${sanitizeCrystalMarkdown(m.doc)}\n\n</div>\n`)
    }
    parts.push(`</div>\n`)
  }
  return parts.join('\n')
}

export function renderTypePageMarkdown(doc: ShardDoc, t: ApiType, slugMap: Map<string, string>): string {
  const sections: string[] = []

  // Breadcrumbs
  const parts = t.id.split('::')
  const crumbs: string[] = [
    `<a class="qf-api-crumb" href="/api/">API</a>`,
    `<span class="qf-api-crumb-sep">/</span>`,
    `<a class="qf-api-crumb" href="/api/${doc.shard}/">${escapeHtml(doc.shard)}</a>`,
  ]
  let cur = ''
  for (let i = 0; i < parts.length; i++) {
    cur = cur ? `${cur}::${parts[i]}` : parts[i]
    crumbs.push(`<span class="qf-api-crumb-sep">${i === 0 ? '/' : '::'}</span>`)
    const slug = slugMap.get(cur)
    if (i < parts.length - 1 && slug) {
      crumbs.push(`<a class="qf-api-crumb" href="/api/${doc.shard}/${slug}">${escapeHtml(parts[i])}</a>`)
    } else {
      crumbs.push(`<span class="qf-api-crumb-cur">${escapeHtml(parts[i])}</span>`)
    }
  }

  const kindLabel = t.abstract ? `abstract ${t.kind}` : t.kind
  const sourceLinks = (t.locs ?? [])
    .filter((l) => l.u)
    .map(
      (l) =>
        `<a class="qf-api-source-link" href="${escapeHtml(l.u!)}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.f ?? 'source')}:${l.l ?? ''} ↗</a>`,
    )
    .join('\n')

  sections.push(
    `<div class="qf-api-breadcrumbs">${crumbs.join(' ')}</div>\n\n` +
      `<div class="qf-api-type-header">\n` +
      `<div class="qf-api-type-title-row">\n` +
      `<span class="qf-kind-pill kind-${escapeHtml(t.kind)}">${escapeHtml(kindLabel)}</span>\n` +
      `<h1 class="qf-api-type-h1" v-pre>${escapeHtml(t.id)}</h1>\n` +
      `</div>\n` +
      (sourceLinks ? `<div class="qf-api-source-links">${sourceLinks}</div>\n` : '') +
      `</div>`,
  )

  // Alias definition
  if (t.alias && t.aliased) {
    sections.push(`<div class="qf-api-alias-box">\n\n\`\`\`crystal\nalias ${t.name} = ${t.aliased}\n\`\`\`\n\n</div>`)
  }

  // Relations
  const relRows: string[] = []
  if (t.super) {
    relRows.push(`<div class="qf-api-rel-row"><strong>Superclass:</strong> ${renderTypeRef(doc.shard, t.super, slugMap)}</div>`)
  }
  if (t.includes?.length) {
    relRows.push(
      `<div class="qf-api-rel-row"><strong>Includes:</strong> ${t.includes.map((m) => renderTypeRef(doc.shard, m, slugMap)).join(' ')}</div>`,
    )
  }
  if (t.extends?.length) {
    relRows.push(
      `<div class="qf-api-rel-row"><strong>Extends:</strong> ${t.extends.map((m) => renderTypeRef(doc.shard, m, slugMap)).join(' ')}</div>`,
    )
  }
  if (t.subclasses?.length) {
    const shown = t.subclasses.slice(0, 16).map((s) => renderTypeRef(doc.shard, s, slugMap)).join(' ')
    const extra = t.subclasses.length > 16 ? ` <span class="qf-api-muted">+${t.subclasses.length - 16} more</span>` : ''
    relRows.push(`<div class="qf-api-rel-row"><strong>Subclasses:</strong> ${shown}${extra}</div>`)
  }
  if (t.included_by?.length) {
    const shown = t.included_by.slice(0, 16).map((s) => renderTypeRef(doc.shard, s, slugMap)).join(' ')
    const extra = t.included_by.length > 16 ? ` <span class="qf-api-muted">+${t.included_by.length - 16} more</span>` : ''
    relRows.push(`<div class="qf-api-rel-row"><strong>Included by:</strong> ${shown}${extra}</div>`)
  }
  if (relRows.length) {
    sections.push(`<div class="qf-api-relations">\n${relRows.join('\n')}\n</div>`)
  }

  // Main docstring (rendered natively by VitePress Markdown + Shiki!)
  if (t.doc) {
    sections.push(sanitizeCrystalMarkdown(t.doc))
  }

  // Nested types
  if (t.children?.length) {
    const chips = t.children
      .map((cid) => {
        const slug = slugMap.get(cid)
        const shortName = cid.split('::').pop() ?? cid
        return slug
          ? `<a class="qf-api-rel-chip" href="/api/${doc.shard}/${slug}">${escapeHtml(shortName)}</a>`
          : `<code>${escapeHtml(shortName)}</code>`
      })
      .join(' ')
    sections.push(`## Nested Types (${t.children.length})\n\n<div class="qf-api-nested-grid">${chips}</div>`)
  }

  // Constants / Enum values
  if (t.consts?.length) {
    const heading = t.enum ? `Enum Values (${t.consts.length})` : `Constants (${t.consts.length})`
    const rows = t.consts
      .map((c) => {
        const cdoc = c.doc ? `\n<div class="qf-api-doc qf-api-doc-sm">\n\n${sanitizeCrystalMarkdown(c.doc)}\n\n</div>\n` : ''
        return `<div class="qf-api-member">\n<div class="qf-api-sig">\n\n\`\`\`crystal\n${c.name} = ${c.value}\n\`\`\`\n\n</div>${cdoc}</div>`
      })
      .join('\n\n')
    sections.push(`## ${heading}\n\n${rows}`)
  }

  // Methods & Macros
  const ctors = renderMethodSection('Constructors', true, 'def', t.ctors)
  if (ctors) sections.push(ctors)
  const cm = renderMethodSection('Class Methods', true, 'def', t.cm)
  if (cm) sections.push(cm)
  const im = renderMethodSection('Instance Methods', false, 'def', t.im)
  if (im) sections.push(im)
  const macros = renderMethodSection('Macros', false, 'macro', t.macros)
  if (macros) sections.push(macros)

  return sections.join('\n\n') + '\n'
}
