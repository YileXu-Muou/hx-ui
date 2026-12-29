import { escapeQuotes } from './dom.js'

const encoder = new TextEncoder()

export function delimited(records, separator) {
  return records.map(record => record.map(value => {
    const text = String(value ?? '')
    return text.includes(separator) || /[\r\n"]/.test(text) ? '"' + escapeQuotes(text) + '"' : text
  }).join(separator)).join('\r\n')
}

export function sanitizeCsvCell(value) {
  if (typeof value !== 'string') return value
  // 保留格式化后的纯负数（如 -12.50 或 -1,234.50），其余公式前缀仍转义
  if (/^\s*-\d[\d,]*(?:\.\d+)?\s*$/.test(value)) return value
  return /^\s*[=+@-]/.test(value) ? "'" + value : value
}

function xml(text) {
  return String(text).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'
  })[character])
}

const crcTable = Array.from({ length: 256 }, (_, index) => {
  let value = index
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0)
  return value >>> 0
})

function crc32(bytes) {
  let value = 0xffffffff
  for (const byte of bytes) value = (value >>> 8) ^ crcTable[(value ^ byte) & 255]
  return (value ^ 0xffffffff) >>> 0
}

function zipHeader(length, signature, fields16, fields32) {
  const header = new Uint8Array(length)
  const view = new DataView(header.buffer)
  view.setUint32(0, signature, true)
  for (const [offset, value] of fields16) view.setUint16(offset, value, true)
  for (const [offset, value] of fields32) view.setUint32(offset, value, true)
  return header
}

function archive(files) {
  const parts = []
  const directory = []
  let offset = 0
  let directorySize = 0
  for (const [path, source] of Object.entries(files)) {
    const name = encoder.encode(path)
    const bytes = encoder.encode(source)
    const crc = crc32(bytes)
    const local = zipHeader(30, 0x04034b50, [[4, 20], [12, 33], [26, name.length]],
      [[14, crc], [18, bytes.length], [22, bytes.length]])
    const central = zipHeader(46, 0x02014b50, [[4, 20], [6, 20], [14, 33], [28, name.length]],
      [[16, crc], [20, bytes.length], [24, bytes.length], [42, offset]])
    parts.push(local, name, bytes)
    directory.push(central, name)
    offset += local.length + name.length + bytes.length
    directorySize += central.length + name.length
  }
  const count = directory.length / 2
  const end = zipHeader(22, 0x06054b50, [[8, count], [10, count]], [[12, directorySize], [16, offset]])
  return new Blob([...parts, ...directory, end], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
}

const spreadsheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const relations = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const packageRelations = 'http://schemas.openxmlformats.org/package/2006/relationships'
const prefix = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'

const thinBorder = ['left', 'right', 'top', 'bottom'].map(edge =>
  '<' + edge + ' style="thin"><color rgb="FFD0D7DE"/></' + edge + '>').join('')
const fills = '<fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
  ['3DABB3', 'E8F6F7'].map(color => '<fill><patternFill patternType="solid"><fgColor rgb="FF' +
    color + '"/><bgColor indexed="64"/></patternFill></fill>').join('')
const styles = prefix + '<styleSheet xmlns="' + spreadsheet + '">' +
  '<fonts count="2"><font><sz val="10"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>' +
  '<fills count="4">' + fills + '</fills><borders count="2"><border/><border>' + thinBorder + '</border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyAlignment="1">' +
  '<alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
  [0, 3].map(fill => ['left', 'right'].map(side =>
    '<xf numFmtId="0" fontId="0" fillId="' + fill + '" borderId="1" xfId="0" applyAlignment="1">' +
    '<alignment horizontal="' + side + '" vertical="center"/></xf>').join('')).join('') +
  '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'

function spreadsheetColumn(index) {
  let column = ''
  for (let remaining = index + 1; remaining > 0; remaining = Math.floor((remaining - 1) / 26)) {
    column = String.fromCharCode(65 + (remaining - 1) % 26) + column
  }
  return column
}

export function sanitizeSheetName(title) {
  const cleaned = String(title ?? '')
    .replace(/[\[\]:*?/\\]/g, ' ')
    .trim()
    .slice(0, 31)
    .replace(/^'+|'+$/g, '')
    .trim()
  return cleaned || '明细'
}

export function workbook(records, title = '明细', widths = [], groups = []) {
  const sheet = records.map((record, index) => {
    const rowNumber = index + 1
    const header = index <= groups.length
    const cells = record.map((value, colIndex) => {
      const numeric = typeof value === 'number' && Number.isFinite(value)
      const style = header ? 1 : ((index - groups.length) % 2 === 0 ? 4 : 2) + Number(numeric)
      const ref = spreadsheetColumn(colIndex) + rowNumber
      const cell = '<c r="' + ref + '" s="' + style + '" t="'
      return numeric ? cell + 'n"><v>' + value + '</v></c>'
        : cell + 'inlineStr"><is><t xml:space="preserve">' + xml(value ?? '') + '</t></is></c>'
    })
    return '<row r="' + rowNumber + '" ht="' + (header ? 28 : 22) +
      '" customHeight="1">' + cells.join('') + '</row>'
  }).join('')
  const cols = widths.map((width, index) => {
    const position = index + 1
    return '<col min="' + position + '" max="' + position + '" width="' +
      Math.max(8, Math.min(255, (Number(width) || 0) / 7)) + '" customWidth="1"/>'
  })
  const name = xml(sanitizeSheetName(title))
  const mergedHeaders = groups.flatMap((row, index) => row.filter(({ span, title: groupTitle }) => span > 1 && groupTitle)
    .map(({ start, span }) => {
      const rowNumber = index + 1
      return '<mergeCell ref="' + spreadsheetColumn(start) + rowNumber + ':' +
        spreadsheetColumn(start + span - 1) + rowNumber + '"/>'
    }))
  return archive({
    '[Content_Types].xml': prefix + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      '</Types>',
    '_rels/.rels': prefix + '<Relationships xmlns="' + packageRelations + '">' +
      '<Relationship Id="rId1" Type="' + relations + '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': prefix + '<workbook xmlns="' + spreadsheet + '" xmlns:r="' + relations + '">' +
      '<sheets><sheet name="' + name + '" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': prefix + '<Relationships xmlns="' + packageRelations + '">' +
      '<Relationship Id="rId1" Type="' + relations + '/worksheet" Target="worksheets/sheet1.xml"/>' +
      '<Relationship Id="rId2" Type="' + relations + '/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml': styles,
    'xl/worksheets/sheet1.xml': prefix + '<worksheet xmlns="' + spreadsheet + '">' +
      (cols.length ? '<cols>' + cols.join('') + '</cols>' : '') +
      '<sheetData>' + sheet + '</sheetData>' +
      (mergedHeaders.length ? '<mergeCells count="' + mergedHeaders.length + '">' + mergedHeaders.join('') + '</mergeCells>' : '') +
      '</worksheet>'
  })
}

export function downloadGrid(records, title, format, widths, groups) {
  const date = new Date()
  const stamp = [date.getFullYear(), date.getMonth() + 1, date.getDate(),
    date.getHours(), date.getMinutes(), date.getSeconds()].map(n => String(n).padStart(2, '0')).join('')
  const name = String(title ?? '').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 120).replace(/[. ]+$/g, '') || '导出'
  const csvRecords = format === 'csv' ? records.map(record => record.map(sanitizeCsvCell)) : null
  const blob = format === 'csv'
    ? new Blob(['\ufeff', delimited(csvRecords, ',')], { type: 'text/csv;charset=utf-8' })
    : workbook(records, title, widths, groups)
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = name + '-' + stamp + '.' + format
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 30000)
}
