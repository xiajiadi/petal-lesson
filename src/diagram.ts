import type { Diagram } from './models.ts'

const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
export function chart(d: Diagram) {
  const w = 1200,
    h = d.detail ? 1090 : 342
  const items: string[] = []
  function box(
    x: number,
    y: number,
    width: number,
    height: number,
    text: string,
    fill: string,
    color: string,
    size: number,
  ) {
    items.push(
      '<rect x="' +
        x +
        '" y="' +
        y +
        '" width="' +
        width +
        '" height="' +
        height +
        '" rx="6" fill="' +
        fill +
        '" stroke="#465e96" stroke-width="1.5"/>',
    )
    const chars = Array.from(text)
    const perLine = Math.floor((width - 20) / size)
    const lines = Math.ceil(chars.length / perLine)
    for (let i = 0; i < lines; i++) {
      const content = escape(chars.slice(i * perLine, (i + 1) * perLine).join(''))
      items.push(
        '<text text-anchor="middle" x="' +
          (x + width / 2) +
          '" y="' +
          (y + height / 2 + (i - (lines - 1) / 2) * size * 1.18 + size * 0.34) +
          '" fill="' +
          color +
          '" font-weight="500" font-family="Microsoft YaHei, PingFang SC, sans-serif" font-size="' +
          size +
          '">' +
          content +
          '</text>',
      )
    }
  }
  function arrow(path: string) {
    items.push(
      '<path d="' + path + '" stroke="#27394c" stroke-width="3.5" fill="none" marker-end="url(#arrow)"/>',
    )
  }
  box(136, 10, 928, 96, d.goal, '#3d62ab', '#ffffff', 31)
  arrow('M600 106 V139 H150 V174')
  for (const [i, g] of d.groups.entries()) {
    const x = i * 300 + 20
    box(x, 180, 260, 132, i + 1 + '. ' + g.name, '#6655c3', '#ffffff', 26)
    if (i < d.groups.length - 1) arrow('M' + (x + 260) + ' 246 h33')
    if (d.detail)
      g.steps.forEach((s, j) => {
        const y = 356 + j * 148
        arrow('M' + (x + 130) + ' ' + (j === 0 ? 312 : y - 40) + ' V' + (y - 6))
        box(x, y, 260, 108, i + 1 + '.' + (j + 1) + ' ' + s, '#e1ecfc', '#162f51', 24)
      })
  }
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w +
    '" height="' +
    h +
    '" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '"><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#27394c"/></marker></defs>' +
    items.join('') +
    '</svg>'
  return { url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), w, h }
}
export async function forWord(d: Diagram) {
  const { url, w, h } = chart(d)
  const img = new Image()
  img.src = url
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = w * 2
  canvas.height = h * 2
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w * 2, h * 2)
  ctx.drawImage(img, 0, 0, w * 2, h * 2)
  const blob = await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail())))
  return {
    type: 'png' as const,
    data: new Uint8Array(await blob.arrayBuffer()),
    transformation: { width: 630, height: Math.round((h / w) * 630) },
  }
}
