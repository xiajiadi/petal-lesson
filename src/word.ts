import {
  ImageRun,
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  VerticalAlign,
  TableLayoutType,
} from 'docx'
import { forWord } from './diagram.ts'
import { frameworks, type Report } from './models.ts'

const teal = '12545A',
  ink = '203338',
  muted = '516D70'
const line = { style: BorderStyle.SINGLE, size: 4, color: 'D3E2DF' }
const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
const sans = { ascii: 'Calibri', hAnsi: 'Calibri', eastAsia: '微软雅黑' }
const body = { ...sans, eastAsia: '宋体' }
const width = 9638
function grid(rows: string[][]) {
  const weights = rows[0].map((_, i) =>
    Math.min(7, Math.max(2, Math.sqrt(Math.max(...rows.map((r) => r[i].length))))),
  )
  const sum = weights.reduce((a, b) => a + b)
  const widths = weights.map((n) => Math.round((width * n) / sum))
  return new Table({
    width: { size: width, type: WidthType.DXA },
    columnWidths: widths,
    layout: TableLayoutType.FIXED,
    borders: {
      insideHorizontal: line,
      insideVertical: line,
      top: none,
      bottom: line,
      left: none,
      right: none,
    },
    margins: { top: 68, bottom: 68, left: 115, right: 115 },
    rows: rows.map(
      (row, r) =>
        new TableRow({
          tableHeader: !r,
          cantSplit: row.join('').length < 430,
          children: row.map(
            (v, i) =>
              new TableCell({
                width: { size: widths[i], type: WidthType.DXA },
                verticalAlign: VerticalAlign.CENTER,
                shading: { fill: !r ? teal : r % 2 ? 'F0F6F5' : 'FFFFFF' },
                children: [
                  new Paragraph({
                    keepNext: !r || (rows.flat().join('').length < 410 && r < rows.length - 1),
                    spacing: { before: 0, after: 0, line: 278 },
                    children: [
                      new TextRun({
                        font: r ? body : sans,
                        text: v,
                        size: 20,
                        bold: !r,
                        color: r ? ink : 'FFFFFF',
                      }),
                    ],
                  }),
                ],
              }),
          ),
        }),
    ),
  })
}
export async function word(r: Report) {
  const model = frameworks[r.framework]
  const section = (text: string) =>
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      keepNext: true,
      spacing: { before: 256, after: 100 },
      children: [new TextRun({ text, font: sans, color: teal, size: 30, bold: true })],
    })
  const content: (Table | Paragraph)[] = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      keepNext: true,
      spacing: { after: 90 },
      children: [new TextRun({ text: r.title, font: sans, bold: true, color: '000000', size: 42 })],
    }),
    new Paragraph({
      keepNext: true,
      spacing: { after: 180 },
      children: [
        new TextRun({
          text: [r.subtitle, model.name, '教学系统设计'].filter(Boolean).join('    /    '),
          color: muted,
          font: sans,
          size: 20,
        }),
      ],
    }),
  ]
  for (const ch of r.chapters) {
    content.push(section(String(ch.id).padStart(2, '0') + '   ' + model.stages[ch.id - 1][0]))
    for (const [i, p] of ch.paragraphs.entries()) {
      content.push(
        new Paragraph({
          widowControl: true,
          keepNext:
            !!ch.table &&
            ((i === ch.paragraphs.length - 1 && p.length < 80) ||
              ch.paragraphs.join('').length + ch.table.flat().join('').length < 360),
          spacing: { line: 352, after: 92 },
          children: p.split('\n').map((text, n) => new TextRun({ text, break: n ? 1 : 0 })),
        }),
      )
    }
    if (ch.table) content.push(grid(ch.table))
    for (const block of ch.blocks ?? []) {
      const heading = new Paragraph({
        heading: HeadingLevel.HEADING_2,
        pageBreakBefore: block.page,
        keepNext: true,
        spacing: { before: block.exam ? 144 : 225, after: 100 },
        children: [
          new TextRun({
            text: block.title,
            font: sans,
            bold: true,
            color: block.exam ? '10171D' : teal,
            size: block.page ? 30 : 24,
          }),
        ],
      })
      content.push(heading)
      for (const [idx, p] of (block.paragraphs ?? []).entries()) {
        content.push(
          new Paragraph({
            widowControl: true,
            keepLines: p.length < 290,
            keepNext: block.exam && idx === 0,
            spacing: { line: block.exam ? 320 : 362, after: block.exam ? 76 : 125 },
            children: p
              .split('\n')
              .map((text, i) => new TextRun({ text, break: i ? 1 : 0, font: body, size: 23 })),
          }),
        )
      }
      if (block.diagram)
        content.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 180 },
            children: [new ImageRun(await forWord(block.diagram))],
          }),
        )
      if (block.table) content.push(grid(block.table))
    }
  }
  if (r.sources.length) {
    content.push(section('备课资料'))
    for (const text of r.sources)
      content.push(new Paragraph({ children: [new TextRun({ text, color: muted, size: 20 })] }))
  }
  const doc = new Document({
    creator: 'DC Designer',
    title: r.title,
    description: r.subtitle,
    styles: { default: { document: { run: { font: body, size: 23, color: ink } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1120, left: 1134, right: 1134, bottom: 1170, footer: 620 },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    font: sans,
                    color: muted,
                    size: 18,
                    children: [
                      'DC Designer     /     ',
                      model.label,
                      '         ',
                      PageNumber.CURRENT,
                      '   /   ',
                      PageNumber.TOTAL_PAGES,
                    ],
                  }),
                ],
              }),
            ],
          }),
        },
        children: content,
      },
    ],
  })
  return Packer.toBlob(doc)
}
export async function download(r: Report) {
  const url = URL.createObjectURL(await word(r))
  const a = document.createElement('a')
  a.download = r.title.replace(/[\\/:*?"<>|]/g, ' ').slice(0, 70) + ' · 教学系统设计.docx'
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
