import type { Material } from './models.ts'

// Rank short passages even when Chinese words have no spaces between them.
function terms(text: string) {
  const words = text.toLowerCase().match(/[a-z0-9]{2,}|[\u3400-\u9fff]+/g) ?? []
  return new Set(
    words.flatMap((w) =>
      /^[a-z0-9]/.test(w) ? [w] : Array.from({ length: w.length - 1 }, (_, i) => w.slice(i, i + 2)),
    ),
  )
}
export function selectText(files: Material[], query: string, budget = 36000) {
  const ask = terms(query)
  const texts = files.filter((f) => !f.image)
  const selected: string[] = []
  let remaining = budget
  const parts = texts.map((f) =>
    f.pages.flatMap((p, i) =>
      Array.from({ length: Math.ceil(p.length / 1100) }, (_, j) => {
        const text = p.slice(j * 1100, (j + 1) * 1100)
        const hits = [...terms(text)].filter((t) => ask.has(t)).length
        return { i, text, score: hits / Math.sqrt(Math.max(120, text.length)) }
      }),
    ),
  )
  for (const [index, f] of texts.entries()) {
    const blocks = parts[index]
    const rest = parts.slice(index).map((bs) => bs.reduce((s, b) => s + b.text.length, 0))
    const share = Math.floor(remaining / rest.length)
    const allowance =
      share +
      Math.floor(
        rest.reduce((sum, size) => sum + Math.max(0, share - size), 0) / rest.filter((s) => s > share).length,
      )
    let left = Number.isFinite(allowance) ? allowance : remaining
    const ranked = blocks
      .map((b, j) => ({
        j,
        score:
          b.score + 0.32 * ((blocks[j - 1]?.score ?? 0) + (blocks[j + 1]?.score ?? 0)) + (j === 0 ? 0.02 : 0),
      }))
      .sort((a, b) => b.score - a.score)
    const keep = new Set<number>()
    for (const { j } of ranked) {
      if (blocks[j].text.length > left) continue
      left -= blocks[j].text.length
      remaining -= blocks[j].text.length
      keep.add(j)
    }
    const isPdf = /\.pdf$/i.test(f.name)
    selected.push(
      '【' +
        f.name +
        (keep.size < blocks.length ? ' · 相关节选' : '') +
        '】\n' +
        blocks
          .map((b, j) => (keep.has(j) ? (isPdf ? '[PDF 第' + (b.i + 1) + '页] ' : '') + b.text : ''))
          .filter(Boolean)
          .join('\n'),
    )
  }
  return selected.join('\n\n')
}
