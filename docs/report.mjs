// Academic report builder: Markdown -> A4 PDF in the format of the G5 project reports.
//
// Format: cover page, abstract, table of contents with page numbers, numbered sections,
// figures and tables with captions, footer "Page N of M", Times New Roman 12 pt,
// 1.5 line spacing, justified text.
//
// The pages are laid out by this script, not by the browser, so the page numbers in the
// table of contents are exact.
//
// Usage: node docs/report.mjs docs/DBMS_Report.md docs/DBMS_Report.pdf

import fs from 'node:fs'
import os from 'node:os'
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

// ---------------------------------------------------------------- front matter
function splitFrontMatter(md) {
  const text = md.replace(/\r\n/g, '\n')
  if (!text.startsWith('---\n')) return { meta: {}, body: text }
  const end = text.indexOf('\n---\n', 4)
  if (end < 0) return { meta: {}, body: text }
  const meta = {}
  for (const line of text.slice(4, end).split('\n')) {
    const i = line.indexOf(':')
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim()
  }
  return { meta, body: text.slice(end + 5) }
}

// ---------------------------------------------------------------- inline markup
function imageTag(src, alt, baseDir) {
  const file = path.resolve(baseDir, src)
  if (!fs.existsSync(file)) return `<span class="missing">[missing image: ${esc(src)}]</span>`
  const ext = path.extname(file).toLowerCase()
  const mime =
    ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.svg' ? 'image/svg+xml' : 'image/png'
  return `<img src="data:${mime};base64,${fs.readFileSync(file).toString('base64')}" alt="${esc(alt)}">`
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

const CAPTION_RE = /^(?:Caption:|Figure \d+\.|Table \d+\.)\s*(.*)$/i

// ---------------------------------------------------------------- blocks
function parseBlocks(md, baseDir) {
  const lines = md.split('\n')
  const blocks = []
  const toc = []
  let i = 0
  let figNo = 0
  let tabNo = 0

  // A caption sits on the line below a figure, listing or table.
  const takeCaption = (alt) => {
    let j = i
    while (j < lines.length && /^\s*$/.test(lines[j])) j += 1
    if (j < lines.length && CAPTION_RE.test(lines[j].trim())) {
      const m = lines[j].trim().match(CAPTION_RE)
      i = j + 1
      return m[1]
    }
    return alt
  }

  while (i < lines.length) {
    const line = lines[i]

    if (/^```/.test(line)) {
      i += 1
      const code = []
      while (i < lines.length && !/^```/.test(lines[i])) {
        code.push(lines[i])
        i += 1
      }
      i += 1
      figNo += 1
      const text = takeCaption('')
      blocks.push({
        tag: 'DIV',
        html: `<div class="listing"><pre>${esc(code.join('\n'))}</pre><p class="caption">Figure ${figNo}. ${inline(text, baseDir)}</p></div>`,
      })
      continue
    }

    if (/^\s*$/.test(line)) {
      i += 1
      continue
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/)
    if (heading) {
      const level = heading[1].length
      const text = heading[2].trim()
      let id = ''
      if (level <= 2) {
        id = String(toc.length)
        toc.push({ level, text, id })
      }
      blocks.push({
        tag: `H${level}`,
        html: `<h${level} data-toc="${id}">${inline(text, baseDir)}</h${level}>`,
      })
      i += 1
      continue
    }

    if (/^-{3,}$/.test(line.trim())) {
      i += 1
      continue
    }

    if (/^\s*\|.*\|\s*$/.test(line)) {
      const rows = []
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        rows.push(lines[i])
        i += 1
      }
      const cells = (row) =>
        row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
      const head = cells(rows[0])
      const body = rows.slice(2).map(cells)
      tabNo += 1
      let html = '<div class="tablewrap"><table><thead><tr>'
      html += head.map((c) => `<th>${inline(c, baseDir)}</th>`).join('')
      html += '</tr></thead><tbody>'
      for (const row of body) {
        html += '<tr>' + row.map((c) => `<td>${inline(c, baseDir)}</td>`).join('') + '</tr>'
      }
      html += '</tbody></table>'
      html += `<p class="caption">Table ${tabNo}. ${inline(takeCaption(''), baseDir)}</p></div>`
      blocks.push({ tag: 'DIV', html })
      continue
    }

    const imgOnly = line.match(/^\s*!\[([^\]]*)\]\(([^)]+)\)\s*$/)
    if (imgOnly) {
      i += 1
      figNo += 1
      const text = takeCaption(imgOnly[1])
      blocks.push({
        tag: 'DIV',
        html: `<div class="figure">${imageTag(imgOnly[2], imgOnly[1], baseDir)}<p class="caption">Figure ${figNo}. ${inline(text, baseDir)}</p></div>`,
      })
      continue
    }

    const ul = line.match(/^\s*[-*]\s+(.*)$/)
    const ol = line.match(/^\s*\d+\.\s+(.*)$/)
    if (ul || ol) {
      const ordered = !ul
      const items = []
      while (i < lines.length) {
        const m = lines[i].match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/)
        if (m) {
          items.push(m[1].trim())
          i += 1
        } else if (items.length && /^\s{2,}\S/.test(lines[i])) {
          items[items.length - 1] += ' ' + lines[i].trim()
          i += 1
        } else break
      }
      const tag = ordered ? 'ol' : 'ul'
      blocks.push({
        tag: 'DIV',
        html: `<${tag}>${items.map((t) => `<li>${inline(t, baseDir)}</li>`).join('')}</${tag}>`,
      })
      continue
    }

    const para = [line.trim()]
    i += 1
    while (
      i < lines.length &&
      !/^\s*$/.test(lines[i]) &&
      !/^#{1,4}\s/.test(lines[i]) &&
      !/^```/.test(lines[i]) &&
      !/^\s*\|/.test(lines[i]) &&
      !/^\s*!\[/.test(lines[i]) &&
      !CAPTION_RE.test(lines[i]) &&
      !/^\s*(?:[-*]|\d+\.)\s+/.test(lines[i]) &&
      !/^-{3,}$/.test(lines[i].trim())
    ) {
      para.push(lines[i].trim())
      i += 1
    }
    blocks.push({ tag: 'P', html: `<p>${inline(para.join(' '), baseDir)}</p>` })
  }

  return { blocks, toc }
}

// ---------------------------------------------------------------- css
const CSS = `
  html, body { margin: 0; padding: 0; background: #fff; }
  .sheet { position: relative; box-sizing: border-box; width: 210mm; height: 297mm;
           padding: 22mm 20mm 20mm; overflow: hidden; page-break-after: always;
           font-family: "Times New Roman", Times, serif; font-size: 12pt; line-height: 1.5; }
  .sheet:last-child { page-break-after: auto; }
  .folio { position: absolute; left: 0; right: 0; bottom: 9mm; text-align: center;
           font-size: 10pt; color: #333; }
  h1 { font-size: 16pt; margin: 0 0 10pt; text-align: left; }
  h2 { font-size: 14pt; margin: 13pt 0 8pt; text-align: left; }
  h3 { font-size: 12pt; margin: 10pt 0 6pt; text-align: left; font-weight: bold; }
  h4 { font-size: 12pt; margin: 8pt 0 4pt; text-align: left; font-style: italic; }
  p { margin: 0 0 9pt; text-align: justify; }
  ul, ol { margin: 0 0 9pt 18pt; padding: 0; }
  li { margin: 0 0 3pt; text-align: justify; }
  code { font-family: Consolas, "Courier New", monospace; font-size: 10pt; }
  pre { font-family: Consolas, "Courier New", monospace; font-size: 9pt; line-height: 1.3;
        margin: 0; padding: 6pt 8pt; background: #f6f6f6; border: 1px solid #d0d0d0;
        white-space: pre-wrap; }
  .listing, .figure, .tablewrap { margin: 8pt 0 11pt; }
  .figure img { display: block; max-width: 74%; max-height: 112mm; margin: 0 auto 4pt; }
  table { width: 100%; border-collapse: collapse; font-size: 10.5pt; }
  th, td { border: 1px solid #777; padding: 3pt 5pt; text-align: left; vertical-align: top; }
  th { background: #eee; font-weight: bold; }
  .caption { margin: 4pt 0 0; font-size: 10.5pt; text-align: center; }

  .cover { text-align: center; }
  .cover > * { position: absolute; left: 20mm; right: 20mm; }
  .cover .subject { top: 25.2mm; font-size: 27pt; font-weight: bold; }
  .cover .kind { top: 46.5mm; font-size: 21pt; }
  .cover .batch { top: 60.1mm; font-size: 21pt; }
  .cover .bigtitle { top: 87.4mm; font-size: 19.5pt; font-weight: normal; }
  .cover .logo { top: 120.5mm; left: 50%; right: auto; width: 58mm; margin-left: -29mm; }
  .cover .by { top: 163.5mm; left: 23mm; right: 23mm; display: table; text-align: left;
               font-size: 12pt; }
  .cover .col { display: table-cell; vertical-align: top; }
  .cover .col:first-child { width: 96mm; }
  .cover .label { font-weight: bold; }
  .cover .name { margin-top: 1mm; }
  .cover .name.first { margin-top: 7.5mm; }
  .cover .foot { top: 216mm; font-size: 13.5pt; font-weight: bold; line-height: 1.25; }

  .abstracttitle, .toctitle { font-size: 16pt; font-weight: bold; text-align: center;
                              margin: 0 0 14pt; }
  .tocrow { display: flex; align-items: baseline; margin: 0 0 3pt; font-size: 12pt; }
  .tocrow .t { white-space: nowrap; }
  .tocrow .dots { flex: 1; border-bottom: 1px dotted #666; margin: 0 4pt 3pt; }
  .tocrow .pg { min-width: 24pt; text-align: right; }
  .tocrow.l2 { margin-left: 14pt; }
  .tocbox { }
  .missing { color: #b00; font-style: italic; }

  @page { size: A4; margin: 0; }
`

// ---------------------------------------------------------------- page layout script
const PAGINATE = String.raw`
(function () {
  var MM = 96 / 25.4;
  var usable = 297 * MM - 22 * MM - 20 * MM;
  var holder = document.getElementById('sheets');
  var kids = _kids;
  var page = 1, sheet = null, body = null, used = 0, starts = {};

  // ---- the contents can need more than one page
  var tocRows = Array.prototype.slice.call(holder.querySelectorAll('.tocrow'));
  var firstToc = holder.querySelector('.toc-sheet');
  var box = firstToc.querySelector('.tocbox');
  var avail = usable - 46;
  var tocUsed = 0;
  for (var r = 0; r < tocRows.length; r++) {
    var rh = tocRows[r].getBoundingClientRect().height + 4;
    if (tocUsed + rh > avail) {
      var extra = document.createElement('div');
      extra.className = 'sheet toc-sheet';
      var title = document.createElement('div');
      title.className = 'toctitle';
      title.textContent = 'Table of Contents (continued)';
      extra.appendChild(title);
      box = document.createElement('div');
      box.className = 'tocbox';
      extra.appendChild(box);
      var fo = document.createElement('div');
      fo.className = 'folio';
      extra.appendChild(fo);
      holder.appendChild(extra);
      tocUsed = 0;
    }
    box.appendChild(tocRows[r]);
    tocUsed += rh;
  }

  // ---- number the cover, the abstract and the contents pages in order
  var statics = Array.prototype.slice.call(holder.querySelectorAll('.sheet'));
  for (var s = 0; s < statics.length; s++) statics[s].setAttribute('data-page', String(s + 1));
  page = statics.length + 1;

  function newSheet() {
    sheet = document.createElement('div');
    sheet.className = 'sheet';
    sheet.setAttribute('data-page', String(page));
    page += 1;
    body = document.createElement('div');
    sheet.appendChild(body);
    var folio = document.createElement('div');
    folio.className = 'folio';
    sheet.appendChild(folio);
    holder.appendChild(sheet);
    used = 0;
  }

  function outer(el) {
    var st = window.getComputedStyle(el);
    return el.getBoundingClientRect().height +
      (parseFloat(st.marginTop) || 0) + (parseFloat(st.marginBottom) || 0);
  }

  newSheet();
  var i = 0;
  while (i < kids.length) {
    var group = [];
    var total = 0;
    // a heading stays with the block that follows it
    while (i < kids.length) {
      var el = kids[i];
      group.push(el);
      total += outer(el);
      i += 1;
      if (!/^H[1-4]$/.test(el.tagName)) break;
    }
    // A figure that does not fit in the space left is scaled down first, so the
    // page does not end with a large empty area.
    if (used > 0 && used + total > usable) {
      var img = group[0].querySelector && group[0].querySelector('img');
      var left = usable - used;
      if (img && left > 90 * MM) {
        img.style.maxHeight = Math.max(70 * MM, left - 26 * MM / 2.6) + 'px';
        total = 0;
        for (var g2 = 0; g2 < group.length; g2++) total += outer(group[g2]);
      }
    }
    if (used > 0 && used + total > usable) newSheet();

    if (total > usable) {
      for (var k = 0; k < group.length; k++) {
        var hh = outer(group[k]);
        if (used > 0 && used + hh > usable) newSheet();
        body.appendChild(group[k]);
        used += hh;
        var t = group[k].getAttribute('data-toc');
        if (t) starts[t] = Number(sheet.getAttribute('data-page'));
      }
      continue;
    }

    for (var g = 0; g < group.length; g++) {
      body.appendChild(group[g]);
      var id = group[g].getAttribute('data-toc');
      if (id) starts[id] = Number(sheet.getAttribute('data-page'));
    }
    used += total;
  }

  var rows = document.querySelectorAll('.tocrow');
  for (var r = 0; r < rows.length; r++) {
    var key = rows[r].getAttribute('data-toc');
    var cell = rows[r].querySelector('.pg');
    if (starts[key]) cell.textContent = String(starts[key]);
  }

  var all = document.querySelectorAll('.sheet');
  for (var s = 0; s < all.length; s++) {
    var n = Number(all[s].getAttribute('data-page'));
    var f = all[s].querySelector('.folio');
    if (f && n > 1) f.textContent = 'Page ' + n + ' of ' + all.length;
  }
  document.body.setAttribute('data-ready', '1');
})();
`

// ---------------------------------------------------------------- html assembly
function coverHtml(meta, baseDir) {
  const members = (meta.members || '').split(';').map((m) => m.trim()).filter(Boolean)
  const logo = meta.logo || 'assets/chitkara-logo.svg'
  return `<div class="sheet cover" data-page="1">
  <div class="subject">${esc(meta.subject || '')}</div>
  <div class="kind">${esc(meta.kind || 'Project Report')}</div>
  <div class="batch">${esc(meta.batch || 'Semester-III (Batch-2025)')}</div>
  <div class="bigtitle">${esc(meta.title || '')}</div>
  ${imageTag(logo, 'Chitkara University', baseDir).replace('<img ', '<img class="logo" ')}
  <div class="by">
    <div class="col">
      <div class="label">Supervised By:</div>
      ${meta.supervisor ? `<div class="name">${esc(meta.supervisor)}</div>` : ''}
    </div>
    <div class="col">
      <div class="label">Submitted By:&nbsp; ${esc(meta.group || 'Group G5')}</div>
      ${members.map((m, n) => `<div class="name${n === 0 ? ' first' : ''}">${esc(m)}</div>`).join('\n      ')}
    </div>
  </div>
  <div class="foot">
    <div>${esc(meta.department || 'Department of Computer Science and Engineering')}</div>
    <div>Chitkara University Institute of Engineering &amp; Technology,</div>
    <div>Chitkara University, Punjab</div>
  </div>
</div>`
}

function tocHtml(toc) {
  const rows = toc
    .map(
      (t) =>
        `<div class="tocrow${t.level === 2 ? ' l2' : ''}" data-toc="${t.id}"><span class="t">${esc(t.text)}</span><span class="dots"></span><span class="pg"></span></div>`,
    )
    .join('\n')
  return `<div class="sheet toc-sheet" data-page="3">
  <div class="toctitle">Table of Contents</div>
  <div class="tocbox">${rows}</div>
  <div class="folio"></div>
</div>`
}

function buildHtml(mdPath) {
  const md = fs.readFileSync(mdPath, 'utf8')
  const baseDir = path.dirname(mdPath)
  const { meta, body } = splitFrontMatter(md)

  // Everything up to the first ordinary section heading is the abstract.
  const firstSection = body.search(/^#\s+(?!Abstract\b)/m)
  let abstractMd = firstSection > 0 ? body.slice(0, firstSection) : ''
  let restMd = firstSection > 0 ? body.slice(firstSection) : body
  abstractMd = abstractMd.replace(/^#\s+Abstract\s*$/m, '').trim()
  restMd = restMd.replace(/^#\s+Abstract\s*$/m, '')

  const abstract = parseBlocks(abstractMd, baseDir).blocks
  const { blocks, toc } = parseBlocks(restMd, baseDir)

  const abs = `<div class="sheet" data-page="2">
  <div class="abstracttitle">Abstract</div>
  ${abstract.map((b) => b.html).join('\n')}
  <div class="folio"></div>
</div>`

  return `<!doctype html><html><head><meta charset="utf-8">
<title>${esc(meta.title || 'Report')}</title><style>${CSS}</style></head><body>
<div id="sheets">
${coverHtml(meta, baseDir)}
${abs}
${tocHtml(toc)}
</div>
<div id="flow" style="position:absolute; left:-12000px; top:0; width:170mm;
     font-family:'Times New Roman',Times,serif; font-size:12pt; line-height:1.5;">
${blocks.map((b) => b.html).join('\n')}
</div>
<script>
var imagesReady = Array.prototype.slice.call(document.images).map(function (img) {
  if (img.complete) return Promise.resolve();
  return new Promise(function (resolve) {
    img.onload = resolve;
    img.onerror = resolve;
  });
});
Promise.all([document.fonts.ready].concat(imagesReady)).then(function () {
  var holder = document.getElementById('sheets');
  var flow = document.getElementById('flow');
  if (!flow) return;
  var _kids = Array.prototype.slice.call(flow.children);
  try {
    ${PAGINATE}
  } catch (e) {
    var box = document.createElement('p');
    box.textContent = 'LAYOUT ERROR: ' + e.message;
    holder.appendChild(box);
  }
});
</script>
</body></html>`
}

export function buildReport(mdPath, pdfPath) {
  mdPath = path.resolve(mdPath)
  pdfPath = path.resolve(pdfPath)
  const html = buildHtml(mdPath)
  const htmlPath = pdfPath.replace(/\.pdf$/i, '.html')
  fs.writeFileSync(htmlPath, html)

  const chrome = CHROME_CANDIDATES.find((p) => fs.existsSync(p))
  if (!chrome) {
    console.log(`no Chrome or Edge found, wrote ${path.basename(htmlPath)} only`)
    return null
  }
  // A fresh profile per run: a leftover browser can lock a shared one and then
  // Chrome writes no PDF at all.
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'noirbox-pdf-'))
  execFileSync(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${profile}`,
      '--virtual-time-budget=15000',
      '--run-all-compositor-stages-before-draw',
      '--no-pdf-header-footer',
      `--print-to-pdf=${pdfPath}`,
      `file:///${htmlPath.replace(/\\/g, '/')}`,
    ],
    { stdio: 'ignore' },
  )
  fs.rmSync(profile, { recursive: true, force: true })
  if (!fs.existsSync(pdfPath)) return null
  return { size: fs.statSync(pdfPath).size, htmlPath }
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('report.mjs')) {
  const md = process.argv[2]
  const pdf = process.argv[3] || md.replace(/\.md$/, '.pdf')
  const out = buildReport(md, pdf)
  if (out) console.log(`${path.basename(pdf)}  ${(out.size / 1024).toFixed(0)} KB`)
  else console.log('no PDF was written')
}
