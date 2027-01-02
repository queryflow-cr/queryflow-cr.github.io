/** Lightweight, XSS-safe Markdown renderer tailored for Crystal API docstrings. */

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function renderInline(text: string): string {
  // Split around inline code spans first so markdown inside backticks stays literal
  const parts = text.split(/(`[^`]+`)/g)
  return parts
    .map((part) => {
      if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
        return `<code>${escapeHtml(part.slice(1, -1))}</code>`
      }
      let s = escapeHtml(part)
      // Links: [label](url) — allow http(s), /, #
      s = s.replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/|#)[^)\s]+)\)/g, (_, label, url) => {
        const ext = url.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : ''
        return `<a href="${url}"${ext}>${label}</a>`
      })
      // Bold & italic
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
      return s
    })
    .join('')
}

export function renderCrystalDoc(md?: string): string {
  if (!md) return ''
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const out: string[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Fenced code block
    const fence = line.match(/^```([a-zA-Z0-9_-]*)\s*$/)
    if (fence) {
      const lang = fence[1] || 'crystal'
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      i++ // consume closing fence
      out.push(
        `<pre class="qf-api-pre"><span class="qf-api-pre-lang">${escapeHtml(lang)}</span><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`,
      )
      continue
    }

    // Blank line
    if (!line.trim()) {
      i++
      continue
    }

    // Heading
    const heading = line.match(/^(#{1,4})\s+(.+)$/)
    if (heading) {
      const level = Math.min(heading[1].length + 2, 6)
      out.push(`<h${level} class="qf-api-doc-h">${renderInline(heading[2].trim())}</h${level}>`)
      i++
      continue
    }

    // Blockquote
    if (line.startsWith('>')) {
      const qLines: string[] = []
      while (i < lines.length && lines[i].startsWith('>')) {
        qLines.push(lines[i].replace(/^>\s?/, ''))
        i++
      }
      out.push(`<blockquote><p>${renderInline(qLines.join(' '))}</p></blockquote>`)
      continue
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const itemLines = [lines[i].replace(/^\s*[-*]\s+/, '')]
        i++
        while (
          i < lines.length &&
          lines[i].trim() &&
          !/^\s*[-*]\s+/.test(lines[i]) &&
          !lines[i].startsWith('```') &&
          !/^#{1,4}\s/.test(lines[i]) &&
          /^\s{2,}/.test(lines[i])
        ) {
          itemLines.push(lines[i].trim())
          i++
        }
        items.push(`<li>${renderInline(itemLines.join(' '))}</li>`)
      }
      out.push(`<ul>${items.join('')}</ul>`)
      continue
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*\d+\.\s+/, ''))}</li>`)
        i++
      }
      out.push(`<ol>${items.join('')}</ol>`)
      continue
    }

    // Paragraph
    const para: string[] = []
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].startsWith('```') &&
      !/^#{1,4}\s/.test(lines[i]) &&
      !lines[i].startsWith('>') &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      para.push(lines[i].trim())
      i++
    }
    if (para.length) {
      out.push(`<p>${renderInline(para.join(' '))}</p>`)
    }
  }

  return out.join('\n')
}
