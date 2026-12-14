// Shared Markdown -> A4 PDF helper (headless Chrome).
// Used by docs/build_reports_pdf.mjs.
//
// Times New Roman 12 pt, 1.5 line spacing, headings 16 / 14 / 13 pt.
// Images are embedded as base64, so each PDF works on its own.

import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const CHROME_CANDIDATES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
]

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function imageTag(src, alt, baseDir) {
  const file = path.resolve(baseDir, src)
  if (!fs.existsSync(file)) return `<span class="missing">[missing image: ${esc(src)}]</span>`
  const ext = path.extname(file).toLowerCase()
  const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png'
  const b64 = fs.readFileSync(file).toString('base64')
  return `<img src="data:${mime};base64,${b64}" alt="${esc(alt)}">`
}

function inline(text, baseDir) {
  let t = esc(text)
  t = t.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (m, alt, src) => imageTag(src, alt, baseDir))
  t = t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
  t = t.replace(/`([^`]+)`/g, '<code>$1</code>')
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  t = t.replace(/(^|[^*\w])\*([^*\n]+)\*/g, '$1<em>$2</em>')
  return t
}

function renderTable(rows, baseDir) {
  const cells = (line) =>
    line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
  const head = cells(rows[0])
  const body = rows.slice(2).map(cells)
  let html =
    '<table><thead><tr>' +
    head.map((c) => `<th>${inline(c, baseDir)}</th>`).join('') +
    '</tr></thead><tbody>'
  for (const row of body) {
    html += '<tr>' + row.map((c) => `<td>${inline(c, baseDir)}</td>`).join('') + '</tr>'
  }
  return html + '</tbody></table>'
}

export function renderMarkdown(md, baseDir = process.cwd()) {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  let out = ''
  let i = 0
  let inCode = false
  let listType = null
  let lastWasItem = false

  const closeList = () => {
    if (listType) {
      out += `</${listType}>`
      listType = null
    }
    lastWasItem = false
  }

  while (i < lines.length) {
    const line = lines[i]

    if (/^```/.test(line)) {
      closeList()
      if (!inCode) {
        out += '<pre><code>'
        inCode = true
      } else {
        out += '</code></pre>'
        inCode = false
      }
      i++
      continue
    }
    if (inCode) {
      out += esc(line) + '\n'
      i++
      continue
    }
    // Quote block: join the consecutive ">" lines into one paragraph.
    if (/^\s*>/.test(line)) {
      closeList()
      const quote = []
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ''))
        i++
      }
      out += `<blockquote>${inline(quote.join(' '), baseDir)}</blockquote>`
      continue
    }
    // Wrapped line of the list item above it (indented continuation).
    if (lastWasItem && /^\s{2,}\S/.test(line)) {
      out = out.replace(/<\/li>$/, ` ${inline(line.trim(), baseDir)}</li>`)
      i++
      continue
    }
    if (/^\s*$/.test(line)) {
      closeList()
      i++
      continue
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      closeList()
      const level = Math.min(heading[1].length, 4)
      out += `<h${level}>${inline(heading[2], baseDir)}</h${level}>`
      i++
      continue
    }
    if (/^---+\s*$/.test(line)) {
      closeList()
      out += '<hr>'
      i++
      continue
    }
    if (/^\s*\|.*\|\s*$/.test(line)) {
      closeList()
      const rows = []
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        rows.push(lines[i])
        i++
      }
      out += renderTable(rows, baseDir)
      continue
    }
    const imgOnly = line.match(/^\s*!\[([^\]]*)\]\(([^)]+)\)\s*$/)
    if (imgOnly) {
      closeList()
      out += imageTag(imgOnly[2], imgOnly[1], baseDir)
      i++
      continue
    }

    const ul = line.match(/^\s*[-*]\s+(.*)$/)
    const ol = line.match(/^\s*\d+\.\s+(.*)$/)
    if (ul || ol) {
      const type = ul ? 'ul' : 'ol'
      if (listType !== type) {
        closeList()
        out += `<${type}>`
        listType = type
      }
      out += `<li>${inline((ul || ol)[1], baseDir)}</li>`
      lastWasItem = true
      i++
      continue
    }

    closeList()
    out += `<p>${inline(line, baseDir)}</p>`
    i++
  }
  closeList()
  if (inCode) out += '</code></pre>'
  return out
}

const CSS = `
  @page { size: A4; margin: 18mm 16mm; }
  body { font-family: "Times New Roman", Times, serif; font-size: 12pt; line-height: 1.5;
         color: #000; text-align: justify; margin: 0; }
  h1 { font-size: 16pt; text-align: left; margin: 18pt 0 10pt; }
  h2 { font-size: 14pt; text-align: left; margin: 16pt 0 8pt; page-break-after: avoid; }
  h3 { font-size: 13pt; text-align: left; margin: 12pt 0 6pt; page-break-after: avoid; }
  h4 { font-size: 12pt; text-align: left; margin: 10pt 0 4pt; page-break-after: avoid; }
  p { margin: 0 0 8pt; }
  blockquote { margin: 0 0 10pt 12pt; padding-left: 8pt; border-left: 2px solid #999;
               font-style: italic; }
  ul, ol { margin: 0 0 8pt 18pt; }
  code { font-family: Consolas, "Courier New", monospace; font-size: 10pt; }
  pre { font-family: Consolas, "Courier New", monospace; font-size: 9pt; line-height: 1.35;
        background: #f5f5f5; border: 1px solid #ddd; padding: 6pt 8pt; white-space: pre-wrap;
        page-break-inside: avoid; margin: 0 0 10pt; }
  table { width: 100%; border-collapse: collapse; font-size: 10pt; margin: 0 0 10pt;
          page-break-inside: avoid; }
  th, td { border: 1px solid #888; padding: 3pt 5pt; text-align: left; vertical-align: top; }
  th { background: #eee; font-weight: bold; }
  img { display: block; max-width: 100%; margin: 6pt auto 12pt; page-break-inside: avoid; }
  hr { border: 0; border-top: 1px solid #bbb; margin: 10pt 0; }
  a { color: #000; text-decoration: none; }
  .missing { color: #b00; font-style: italic; }
`

const chrome = CHROME_CANDIDATES.find((p) => fs.existsSync(p))

/** Build one PDF. Returns { size, figures, pdf } or null when no browser was found. */
export function buildPdf(mdPath, pdfPath, title) {
  const md = fs.readFileSync(mdPath, 'utf8')
  const baseDir = path.dirname(mdPath)
  const body = renderMarkdown(md, baseDir)
  const html = `<!doctype html><html><head><meta charset="utf-8">
<title>${esc(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`
  const htmlPath = pdfPath.replace(/\.pdf$/i, '.html')
  fs.writeFileSync(htmlPath, html)

  if (!chrome) return null

  const profile = path.join(process.env.TEMP || process.env.TMPDIR || '.', 'noirbox-pdf-profile')
  execFileSync(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${profile}`,
      '--no-pdf-header-footer',
      `--print-to-pdf=${pdfPath}`,
      `file:///${htmlPath.replace(/\\/g, '/')}`,
    ],
    { stdio: 'ignore' },
  )
  return { size: fs.statSync(pdfPath).size, figures: (html.match(/data:image\//g) || []).length }
}

