import type { Material } from './models.ts'
import { unzipSync, strFromU8 } from 'fflate'

export const accepts = '.docx,.pptx,.txt,.md,.pdf,.jpg,.jpeg,.png,.webp'
export async function readFile(file: File): Promise<Material> {
  const name = file.name
  if (file.size > 100 * 1024 * 1024) throw Error(name + ' 超过 100 MB，请截取需要的章节。')
  const pages: string[] = []
  if (/\.(png|jpe?g|webp)$/i.test(name)) {
    const bitmap = await createImageBitmap(file)
    const s = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width * s
    canvas.height = bitmap.height * s
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    return { name, pages, image: canvas.toDataURL('image/jpeg', 0.88) }
  }
  if (/\.pdf$/i.test(name)) {
    const pdf = await import('pdfjs-dist')
    pdf.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
    const cMapUrl = new URL(
      import.meta.env.DEV ? '/node_modules/pdfjs-dist/cmaps/' : './cmaps/',
      location.href,
    ).href
    const task = pdf.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      cMapUrl,
      cMapPacked: true,
      disableFontFace: true,
    })
    try {
      const doc = await task.promise
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i)
        const content = await page.getTextContent()
        pages.push(
          content.items
            .map((x) => ('str' in x ? x.str + (x.hasEOL ? '\n' : '') : ''))
            .join('')
            .trim(),
        )
        page.cleanup()
      }
    } finally {
      await task.destroy()
    }
  } else if (/\.(docx|pptx)$/i.test(name)) {
    let size = 0
    const xml = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (e) => {
        if (!/^(word\/document|ppt\/slides\/slide\d+)\.xml$/.test(e.name)) return false
        size += e.originalSize
        if (size > 32 * 1024 * 1024) throw Error('文档过大，请按章节上传。')
        return true
      },
    })
    for (const n of Object.keys(xml).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
      const doc = new DOMParser().parseFromString(strFromU8(xml[n]), 'application/xml')
      const lines = Array.from(doc.getElementsByTagNameNS('*', 'p'), (p) =>
        Array.from(p.getElementsByTagNameNS('*', 't'), (x) => x.textContent).join(''),
      )
      pages.push(lines.join('\n'))
    }
  } else if (/\.(txt|md)$/i.test(name)) {
    const data = await file.arrayBuffer()
    try {
      pages.push(new TextDecoder('utf-8', { fatal: true }).decode(data))
    } catch {
      pages.push(new TextDecoder('gb18030').decode(data))
    }
  } else throw Error('请使用 PDF、Word、PPTX、TXT、Markdown 或图片。')
  if (!pages.some((p) => p.trim())) throw Error(name + ' 没有可读取的文字。扫描件可把关键页截图单独上传。')
  return { name, pages }
}
