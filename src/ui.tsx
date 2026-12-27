import { Dialog } from '@base-ui/react/dialog'
import { useState, useEffect, type ReactNode } from 'react'
import { ArrowUpRight, Check, ChevronDown, Download, FileText, LibraryBig, PencilLine, X } from 'lucide-react'
import { frameworks, type Framework, type Material, type Report } from './models.ts'
import { chart } from './diagram.ts'
export { KeyForm } from './KeyForm.tsx'

export function Flower() {
  return (
    <svg viewBox="-27 -27 54 54" width="34" height="34" aria-hidden="true" fill="currentColor">
      {[0, 72, 144, 216, 288].map((d) => (
        <g key={d} transform={'rotate(' + d + ')'}>
          <path
            style={{ animationDelay: d / 720 + 's' }}
            d="M0-4 C-6-6-12-15-8-21 C-5-26 4-27 8-21 C12-15 7-7 0-4"
          />
        </g>
      ))}
      <circle r="2.6" fill="#ffdb93" />
    </svg>
  )
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="veil" />
        <Dialog.Popup className={'modal' + (wide ? ' wide' : '')}>
          <div className="split">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon" aria-label="关闭">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function FrameworkList({ value, select }: { value: Framework; select: (f: Framework) => void }) {
  return (
    <div className="options">
      {(Object.keys(frameworks) as Framework[]).map((k) => (
        <button key={k} onClick={() => select(k)}>
          <div>
            <strong>{frameworks[k].name}</strong>
            <small>{frameworks[k].hint}</small>
          </div>
          {k === value && <Check />}
        </button>
      ))}
    </div>
  )
}
export function Source({ file }: { file: Material }) {
  const [q, search] = useState('')
  const blocks = file.pages.map((p, i) => ({ p, i })).filter((x) => x.p && x.p.includes(q.trim()))
  return (
    <>
      {file.image ? (
        <img alt={file.name} src={file.image} className="sourceImage" />
      ) : (
        <>
          <input
            className="filter"
            placeholder="在资料里查找原文"
            aria-label="查找原文"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          <div className="source">
            {blocks.length === 0 && '没有找到这段文字'}
            {blocks.map(({ p, i }) => (
              <article key={i}>
                {file.pages.length > 1 && <b>第 {i + 1} 页</b>}
                <p>
                  {q.trim()
                    ? p.split(q.trim()).map((part, j) => (
                        <span key={j}>
                          {j > 0 && <mark>{q.trim()}</mark>}
                          {part}
                        </span>
                      ))
                    : p}
                </p>
              </article>
            ))}
          </div>
        </>
      )}
    </>
  )
}
export async function exportDoc(report: Report) {
  try {
    await (await import('./word.ts')).download(report)
  } catch {
    alert('Word 导出失败，请检查网络后重试。')
  }
}
function Rehearsal({ r, table, close }: { r: Report; table: string[][]; close: () => void }) {
  const [step, go] = useState(1)
  const last = table.length - 1
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go((v) => Math.max(1, v - 1))
      if (e.key === 'ArrowRight') go((v) => Math.min(last, v + 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [last])
  const time = table[0].findIndex((x) => /时[间段长]|分钟|用时/.test(x))
  const goalRows = r.framework === 'dc' ? r.chapters.find((c) => c.id === 4)?.table?.slice(1) : undefined
  const codes: string[] = table[step].join(' ').match(/G\d+/gi) ?? []
  const targets = goalRows?.filter((row) =>
    row.some((x) => x.match(/G\d+/gi)?.some((id) => codes.includes(id))),
  )
  return (
    <Modal wide title={r.title} close={close}>
      <div className="stops">
        {table.slice(1).map((row, i) => (
          <button aria-current={step === i + 1 ? 'step' : undefined} key={i} onClick={() => go(i + 1)}>
            {time < 0 ? i + 1 : row[time]}
          </button>
        ))}
      </div>
      <div className="cue" key={step} aria-live="polite">
        {table[step].map(
          (value, j) =>
            j !== time && (
              <div key={j}>
                <small>{table[0][j]}</small>
                <strong>{value}</strong>
              </div>
            ),
        )}
        {targets?.length ? (
          <details>
            <summary>查看对应的绩效目标</summary>
            {targets.map((row, i) => (
              <p key={i}>{row.join('　')}</p>
            ))}
          </details>
        ) : null}
      </div>
      <div className="split">
        <button disabled={step === 1} className="quiet" onClick={() => go(step - 1)}>
          上一环节
        </button>
        <small>
          {step} / {last}
        </small>
        <button className="primary" onClick={() => (step === last ? close() : go(step + 1))}>
          {step === last ? '完成试讲' : '下一环节'}
        </button>
      </div>
    </Modal>
  )
}

export function Paper({
  r,
  versions,
  choose,
  close,
  edit,
  files,
  inspect,
}: {
  r: Report
  versions: Report[]
  choose: (r: Report) => void
  close: () => void
  edit: (text: string) => void
  files: Material[]
  inspect: (file: Material) => void
}) {
  const [rehearse, toggle] = useState(false)
  const lesson = r.chapters.find((c) => c.id === { dc: 6, ubd: 3, addie: 4, four: 1 }[r.framework])?.table
  const model = frameworks[r.framework]
  const index = versions.indexOf(r)
  const prev = versions.slice(0, index).findLast((x) => x.framework === r.framework)
  return (
    <section className="paper">
      <header className="paperTools">
        <button className="icon" onClick={close} aria-label="关闭预览">
          <X />
        </button>
        {versions.length > 1 ? (
          <label className="version">
            第 {index + 1} 版 <ChevronDown />
            <select aria-label="切换版本" value={index} onChange={(e) => choose(versions[+e.target.value])}>
              {versions.map((v, i) => (
                <option value={i} key={i}>
                  第 {i + 1} 版 · {v.title}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span>文档预览</span>
        )}
        {lesson && (
          <button className="trial" onClick={() => toggle(true)}>
            试讲
          </button>
        )}
        <button className="primary" onClick={() => exportDoc(r)}>
          <Download />
          下载 Word
        </button>
      </header>
      {rehearse && lesson && <Rehearsal r={r} table={lesson} close={() => toggle(false)} />}
      <div className="scroll" key={index}>
        <article className="sheet">
          <div className="folio">
            <small>
              <LibraryBig />
              {model.name}　/　教学系统设计
            </small>
            <h1>{r.title}</h1>
            <p className="meta">{r.subtitle}</p>
          </div>
          {r.chapters.some((c) => c.blocks?.some((b) => b.diagram)) && (
            <div className="jump">
              {['从属技能层级图', '学生学习单', '前测试卷', '后测试卷', '后测参考答案与评分']
                .filter((t) => r.chapters.some((c) => c.blocks?.some((b) => b.title === t)))
                .map((t) => (
                  <button
                    key={t}
                    onClick={() =>
                      Array.from(document.querySelectorAll('.sheet h3'))
                        .find((x) => x.textContent === t)
                        ?.scrollIntoView()
                    }
                  >
                    {t}
                  </button>
                ))}
            </div>
          )}
          <nav aria-label="文档目录">
            {r.chapters.map((c) => (
              <button key={c.id} onClick={() => document.getElementById('ch' + c.id)?.scrollIntoView()}>
                <span>{String(c.id).padStart(2, '0')}</span>
                {model.stages[c.id - 1][0]}
              </button>
            ))}
          </nav>
          {r.chapters.map((c) => {
            const title = model.stages[c.id - 1][0]
            const before = prev?.chapters.find((b) => b.id === c.id)
            return (
              <section key={c.id} id={'ch' + c.id}>
                <div className="chapter">
                  <h2>
                    <span>{String(c.id).padStart(2, '0')}</span>
                    {title}
                  </h2>
                  {index === versions.length - 1 && (
                    <button
                      className="icon"
                      aria-label={'修改' + title}
                      title="只改这一节"
                      onClick={() => edit('只修改「' + title + '」，')}
                    >
                      <PencilLine />
                    </button>
                  )}
                </div>
                {c.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
                {c.table && (
                  <div className="grid">
                    <table>
                      <thead>
                        <tr>
                          {c.table[0].map((x, j) => (
                            <th key={j}>{x}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {c.table.slice(1).map((row, i) => (
                          <tr key={i}>
                            {row.map((x, j) => (
                              <td key={j}>{x}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {c.blocks?.map((b, n) => (
                  <section className="supplement" key={n}>
                    <h3>{b.title}</h3>
                    {b.diagram && (
                      <div className="chart">
                        <img src={chart(b.diagram).url} alt={b.title} />
                      </div>
                    )}
                    {b.paragraphs?.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                    {b.table && (
                      <div className="grid">
                        <table>
                          <thead>
                            <tr>
                              {b.table[0].map((x, j) => (
                                <th key={j}>{x}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {b.table.slice(1).map((row, i) => (
                              <tr key={i}>
                                {row.map((v, j) => (
                                  <td key={j}>{v}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                ))}
                {before && JSON.stringify(before) !== JSON.stringify(c) && (
                  <details>
                    <summary>对照上一版</summary>
                    {before.paragraphs.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                    {before.table?.map((row, i) => (
                      <p key={i}>{row.join(' ｜ ')}</p>
                    ))}
                    {before.blocks?.map(
                      (b, i) =>
                        JSON.stringify(b) !== JSON.stringify(c.blocks?.[i]) && (
                          <section key={i}>
                            <h3>{b.title}</h3>
                            {b.paragraphs?.map((p, j) => (
                              <p key={j}>{p}</p>
                            ))}
                            {b.table?.map((row, j) => (
                              <p key={j}>{row.join(' ｜ ')}</p>
                            ))}
                            {b.diagram && (
                              <div className="chart">
                                <img src={chart(b.diagram).url} alt={b.title} />
                              </div>
                            )}
                          </section>
                        ),
                    )}
                  </details>
                )}
              </section>
            )
          })}
          {r.sources.length > 0 && (
            <footer>
              <h2>备课资料</h2>
              {r.sources.map((s, i) => {
                const f = files.find((x) => x.name === s)
                return f ? (
                  <button className="file" key={i} onClick={() => inspect(f)}>
                    <FileText />
                    {s}
                    <ArrowUpRight />
                  </button>
                ) : (
                  <p key={i}>{s}</p>
                )
              })}
            </footer>
          )}
        </article>
      </div>
    </section>
  )
}
