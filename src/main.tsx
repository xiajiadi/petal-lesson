import { Splitter } from './controls.tsx'
import { cells, type Quote, type Job } from './revisions.ts'

import { CornerDownLeft, ListPlus, ArrowUpToLine } from 'lucide-react'
import { createRoot } from 'react-dom/client'
import { useState, useEffect, useRef } from 'react'
import { createStore, set, del, values } from 'idb-keyval'
import {
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  BookOpenText,
  Check,
  ChevronDown,
  Download,
  FileText,
  History,
  Image as ImageIcon,
  KeyRound,
  Maximize,
  Minimize,
  Paperclip,
  Plus,
  Square,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react'
import { fresh, frameworks, latest, type Material, type Project, type Report } from './models.ts'
import { readFile, accepts } from './files.ts'
import { nameOf, type Connection } from './connection.ts'
import { BadKey } from './provider.ts'
import { smallTalk } from './conversation.ts'
import { design } from './agent.ts'
import { Flower, FrameworkList, KeyForm, Modal, Paper, Source, exportDoc } from './ui.tsx'
import './styles.css'

const db = createStore('dc-designer-v4', 'lessons')
const demoQuestion = '用一只白球和一盏灯，给六年级设计一堂 40 分钟的科学课，让学生弄明白月亮为什么会有圆缺。'
declare const __USER_GUIDE__: string
const manual = __USER_GUIDE__
  .replaceAll('src="./', 'src="./guide/')
  .replaceAll('href="../', 'href="./')
  .replace('href="./index.html"', 'href="./guide/index.html"')
  .replace('href="./PetalLesson.pdf"', 'href="./guide/PetalLesson.pdf"')
type Popup = 'guide' | 'key' | 'history' | 'model' | 'art' | null
function App() {
  const [p, update] = useState<Project>(() => fresh())
  const [draft, write] = useState(''),
    [files, attach] = useState<Material[]>([])
  const [key, unlock] = useState<Connection>(),
    [popup, open] = useState<Popup>(null)
  const [source, inspect] = useState<Material>(),
    [pending, queue] = useState(false)
  const [status, show] = useState(''),
    [error, warn] = useState(''),
    [storage, notice] = useState('')
  const [history, list] = useState<Project[]>([]),
    [remove, confirm] = useState('')
  const [preview, view] = useState<Report>(),
    [drag, hover] = useState(false)
  const [full, zoom] = useState(false)
  const stop = useRef<AbortController | null>(null)
  const [quoted, cite] = useState<Quote>()
  const [waiting, displayQueue] = useState<Job[]>([])
  const jobs = useRef<Job[]>([])
  function setJobs(next: Job[]) {
    jobs.current = next
    displayQueue(next)
  }
  const interrupt = useRef<Job | undefined>(undefined)
  const [paused, pause] = useState(false)
  const writing = !!stop.current
  useEffect(() => {
    const fail = () => {
      warn('Word 导出失败，请检查网络后重试。')
      if (matchMedia('(max-width: 900px)').matches) view(undefined)
    }
    window.addEventListener('export-failed', fail)
    return () => window.removeEventListener('export-failed', fail)
  }, [])
  const input = useRef<HTMLTextAreaElement>(null),
    picker = useRef<HTMLInputElement>(null),
    thread = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (location.hash === '#sample') void sample()
  }, [])
  const empty = !p.messages.length
  const busy = !!status
  const versions = p.messages.flatMap((m) => (m.report ? [m.report] : []))
  useEffect(() => {
    const onChange = () => zoom(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])
  useEffect(() => {
    const el = input.current!
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 135) + 'px'
  }, [draft, preview])
  const pinned = useRef(true)
  useEffect(() => {
    const el = thread.current
    if (el && pinned.current) el.scrollTop = el.scrollHeight
  }, [p, status, preview, error])
  useEffect(() => {
    const el = thread.current
    if (!el) return
    const track = () => {
      pinned.current = el.scrollHeight - el.clientHeight - el.scrollTop < 36
    }
    el.addEventListener('scroll', track, { passive: true })
    return () => el.removeEventListener('scroll', track)
  }, [empty])
  function reset(next = fresh(p.framework)) {
    if (location.hash === '#sample' && !next.messages.length)
      window.history.replaceState(null, '', location.pathname)
    pinned.current = true
    setJobs([])
    cite(undefined)
    pause(false)
    update(next)
    write('')
    attach([])
    view(latest(next))
    warn('')
    open(null)
    confirm('')
  }
  function keep(next: Project) {
    update(next)
    set(next.id, next, db)
      .then(() => notice(''))
      .catch(() => notice('浏览器无法保存记录，离开前请先下载文档。'))
  }
  async function histories() {
    try {
      list((await values<Project>(db)).sort((a, b) => b.updated - a.updated))
      confirm('')
      open('history')
    } catch {
      warn('无法读取此浏览器的本地记录。')
    }
  }
  async function sample() {
    try {
      const { sample } = await import('./sample.ts')
      const next = fresh()
      next.messages = [
        { role: 'user', text: demoQuestion },
        {
          role: 'assistant',
          text: '先请学生猜一猜，月亮缺的那一块去哪儿了？再让他们用白球找证据。这份示例可以直接下载，也可以接着改。',
          report: sample,
        },
      ]
      reset(next)
    } catch {
      warn('示例未加载，请检查网络后重试。')
    }
  }
  async function addFiles(incoming: File[]) {
    if (!incoming.length || busy) return
    if (matchMedia('(max-width: 900px)').matches) view(undefined)
    warn('')
    const added = [...files]
    show('正在读取资料')
    try {
      for (const [i, file] of incoming.entries()) {
        if (added.length + p.materials.length >= 16) throw Error('一份设计最多添加 16 份资料。')
        if ([...p.materials, ...added].some((f) => f.name === file.name))
          throw Error('已有同名资料，请改名后重试。')
        show('读取资料 ' + (i + 1) + ' / ' + incoming.length)
        const item = await readFile(file)
        if (item.image && [...p.materials, ...added].filter((f) => f.image).length >= 6)
          throw Error('每份设计最多添加 6 张图片。')
        added.push(item)
      }
    } catch (e) {
      warn(
        e instanceof Error && /[\u4e00-\u9fa5]/.test(e.message)
          ? e.message
          : '无法读取文件，请检查格式、密码或文件是否损坏。',
      )
    } finally {
      attach(added)
      show('')
    }
  }
  function keyDialog(send: boolean) {
    queue(send)
    open('key')
    warn('')
  }
  function send(secret = key, insert = false) {
    if ((!draft.trim() && !files.length) || (!writing && busy)) return
    if (/sk-(?:or-v1-)?[\w-]{24,}/.test(draft) || (secret && draft.includes(secret.key))) {
      warn('请先从文字中删除 API Key。')
      return
    }
    if (!secret) {
      keyDialog(true)
      return
    }
    const job: Job = { text: draft.trim() || '请先看看这份资料，简要说说主要内容。', quote: quoted }
    if (stop.current) {
      if (insert && !quoted && !smallTalk(job.text)) {
        interrupt.current = job
        stop.current.abort()
      } else
        setJobs([...jobs.current, { ...job, follow: !!quoted && quoted.version === versions.length - 1 }])
    } else {
      void run(p, secret, job, files)
      attach([])
    }
    write('')
    cite(undefined)
  }
  function take(i: number) {
    const job = jobs.current[i]
    setJobs(jobs.current.filter((_, n) => n !== i))
    return job
  }
  async function run(base: Project, secret: Connection, job: Job, uploads: Material[] = []) {
    if (stop.current) return
    pause(false)
    const controller = new AbortController()
    stop.current = controller
    warn('')
    const next = { ...base, materials: [...base.materials, ...uploads] }
    const sent = {
      role: 'user' as const,
      text: (job.quote ? '「' + job.quote.text.slice(0, 100) + '」\n' : '') + job.text,
      files: uploads.map((f) => f.name),
    }
    pinned.current = true
    update({ ...next, messages: [...base.messages, sent] })
    let completed: Project | undefined
    try {
      show('正在思考')
      const editions = base.messages.flatMap((m) => (m.report ? [m.report] : []))
      if (job.follow && job.quote && job.quote.version !== editions.length - 1) {
        const from = editions[job.quote.version],
          to = editions.at(-1)!
        const left = cells(from),
          right = cells(to)
        if (
          from.framework !== to.framework ||
          job.quote.paths.some((p) => !right.has(p) || right.get(p)?.label !== left.get(p)?.label)
        )
          throw Error('队列中的选区已移动，请在最新版本重新选取。')
        job = {
          ...job,
          quote: {
            ...job.quote,
            version: editions.length - 1,
            text: job.quote.paths.map((p) => right.get(p)!.value).join('\n'),
          },
        }
      }
      const selected = job.quote && editions[job.quote.version]
      if (job.quote && selected) sent.text = '「' + job.quote.text.slice(0, 100) + '」\n' + job.text
      if (job.quote && !selected) throw Error('没有找到选区所在的版本。')
      const result = await design(
        next,
        job.text,
        secret,
        controller.signal,
        (s) => {
          if (!controller.signal.aborted) show(s)
        },
        {
          quote: job.quote,
          report: selected ?? (preview && editions.includes(preview) && base === p ? preview : undefined),
        },
        uploads.length,
      )
      controller.signal.throwIfAborted()
      completed = {
        ...next,
        framework: result.report?.framework ?? next.framework,
        updated: Date.now(),
        messages: [...base.messages, sent, { role: 'assistant', ...result }],
      }
      keep(completed)
      if (result.report) view(result.report)
    } catch (e) {
      update(base)
      if (!interrupt.current) {
        write((current) => (current ? job.text + '\n' + current : job.text))
        cite(job.quote)
        attach(uploads)
        pause(true)
        if (!controller.signal.aborted) {
          if (e instanceof BadKey) {
            unlock(undefined)
            queue(true)
            open('key')
          }
          warn(e instanceof Error ? e.message : '生成中断，请再试一次。')
        }
      }
    } finally {
      controller.abort()
      stop.current = null
      show('')
      const urgent = interrupt.current
      interrupt.current = undefined
      if (urgent)
        void run(base, secret, { text: job.text + '\n补充要求：' + urgent.text, quote: job.quote }, uploads)
      else if (completed && jobs.current.length) void run(completed, secret, take(0))
    }
  }
  function focus(text: string, selection?: Quote) {
    if (matchMedia('(max-width: 900px)').matches) view(undefined)
    cite(selection)
    write((current) => text + current)
    setTimeout(() => {
      input.current?.focus()
      input.current?.setSelectionRange(99999, 99999)
    }, 50)
  }
  function fileTag(f: Material, i: number, canRemove = false) {
    return (
      <div key={i} className="tag">
        <button title={f.name} onClick={() => inspect(f)}>
          <FileText />
          <span>{f.name}</span>
        </button>
        {canRemove && (
          <button aria-label={'移除' + f.name} onClick={() => attach(files.filter((x) => x !== f))}>
            <X />
          </button>
        )}
      </div>
    )
  }
  return (
    <main
      className={(empty ? 'home' : 'studio') + (preview ? ' reading' : '')}
      onDragOver={(e) => {
        e.preventDefault()
        if (e.dataTransfer.types.includes('Files')) hover(true)
      }}
      onDragLeave={(e) => {
        if (!e.relatedTarget) hover(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        hover(false)
        void addFiles(Array.from(e.dataTransfer.files))
      }}
    >
      <div className="art" aria-hidden="true">
        <div className="painting" />
        <div className="shade" />
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <i className={'petal petal' + n} key={n} />
        ))}
      </div>
      <div className="workspace">
        <header className="top">
          <button
            className="brand"
            aria-label="杏序 PetalLesson 首页"
            disabled={busy}
            onClick={() => {
              if (!empty) reset()
            }}
          >
            <Flower />
            <span>杏序</span>
            <em>PetalLesson</em>
          </button>
          <div className="actions">
            {!empty && (
              <button
                className="icon"
                aria-label="新建设计"
                title="新建设计"
                disabled={busy}
                onClick={() => reset()}
              >
                <SquarePen />
              </button>
            )}
            <button
              className="icon"
              title="历史记录"
              aria-label="历史记录"
              disabled={busy}
              onClick={histories}
            >
              <History />
            </button>
            <button
              className="connect"
              disabled={busy}
              onClick={() => keyDialog(false)}
              aria-label={key ? '管理密钥' : '填写 API Key'}
              title={key ? nameOf(key) : '填写 API Key'}
            >
              {key ? <Check /> : <KeyRound />}
              {key ? nameOf(key) : '填写 API Key'}
            </button>
          </div>
        </header>
        {!empty && (
          <div className="thread" ref={thread} tabIndex={0} role="region" aria-label="对话记录">
            <div className="transcript">
              {p.messages.map((m, i) => (
                <article key={i} className={m.role}>
                  {m.role === 'assistant' && <Flower />}
                  {!!m.files?.length && (
                    <div className="files">
                      {p.materials.filter((f) => m.files!.includes(f.name)).map((f, i) => fileTag(f, i))}
                    </div>
                  )}
                  <p>{m.text}</p>
                  {m.report && (
                    <div className="artifact">
                      <button className="openDoc" onClick={() => view(m.report)}>
                        <FileText />
                        <span>
                          <strong>{m.report.title}</strong>
                          <small>
                            {frameworks[m.report.framework].name} · {m.report.chapters.length} 个环节
                          </small>
                        </span>
                      </button>
                      <button
                        className="icon"
                        title="下载 Word"
                        aria-label="下载此版 Word"
                        onClick={() => exportDoc(m.report!)}
                      >
                        <Download />
                      </button>
                    </div>
                  )}
                </article>
              ))}
              {status && (
                <div className="progress" role="status">
                  <span className="thinking">
                    <Flower />
                  </span>
                  <span key={status}>{status}</span>
                </div>
              )}
            </div>
          </div>
        )}
        <div className="center">
          {empty && <h1>今天，想设计一堂怎样的课？</h1>}
          {storage && <div className="warning">{storage}</div>}
          {empty && status && (
            <div className="progress homeProgress" role="status">
              <span className="thinking">
                <Flower />
              </span>
              {status}
            </div>
          )}
          {error && popup !== 'key' && (
            <div role="alert" className="warning">
              {error}
              <button aria-label="关闭提示" onClick={() => warn('')}>
                <X />
              </button>
            </div>
          )}
          {waiting.length > 0 && (
            <div className="pendingList">
              <div className="queueHeader">
                {paused ? '队列已暂停' : '接下来'} · {waiting.length}
                {paused && key && <button onClick={() => void run(p, key, take(0))}>继续队列</button>}
              </div>
              {waiting.map((job, i) => (
                <div key={i} className="pendingJob">
                  <span title={job.text}>
                    {job.quote ? '选区 · ' : ''}
                    {job.text}
                  </span>
                  {i > 0 && (
                    <button
                      aria-label="移到队首"
                      title="移到队首"
                      onClick={() => setJobs([job, ...waiting.filter((x) => x !== job)])}
                    >
                      <ArrowUpToLine />
                    </button>
                  )}
                  {writing && !job.quote && !smallTalk(job.text) && (
                    <button
                      aria-label="插入当前任务"
                      title="停止当前调用，合并这条要求重新生成"
                      onClick={() => {
                        interrupt.current = take(i)
                        stop.current?.abort()
                      }}
                    >
                      <CornerDownLeft />
                    </button>
                  )}
                  <button
                    aria-label="编辑排队消息"
                    onClick={() => {
                      take(i)
                      focus(job.text, job.quote)
                    }}
                  >
                    <SquarePen />
                  </button>
                  <button aria-label="移出队列" onClick={() => take(i)}>
                    <X />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="composer">
            {quoted && (
              <div className="quotation">
                <span>
                  第 {quoted.version + 1} 版 · {quoted.text}
                </span>
                <button aria-label="移除引用" onClick={() => cite(undefined)}>
                  <X />
                </button>
              </div>
            )}
            {files.length > 0 && <div className="files">{files.map((f, i) => fileTag(f, i, true))}</div>}
            <textarea
              rows={1}
              ref={input}
              value={draft}
              onChange={(e) => write(e.target.value)}
              aria-label="教学设计需求"
              disabled={busy && !writing}
              placeholder={
                empty
                  ? '说说你的想法，或把教材拖到这里…'
                  : busy
                    ? '继续输入，回车排队，Ctrl + 回车插入…'
                    : '继续提问，或告诉我哪里需要调整…'
              }
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing &&
                  e.keyCode !== 229 &&
                  matchMedia('(pointer:fine)').matches
                ) {
                  e.preventDefault()
                  send(key, e.ctrlKey || e.metaKey)
                }
              }}
              onPaste={(e) => {
                if (e.clipboardData.files.length) {
                  e.preventDefault()
                  void addFiles(Array.from(e.clipboardData.files))
                }
              }}
            />
            <div className="tools">
              <input
                type="file"
                hidden
                multiple
                ref={picker}
                accept={accepts}
                onChange={(e) => {
                  void addFiles(Array.from(e.target.files ?? []))
                  e.target.value = ''
                }}
              />
              <button
                className="upload"
                aria-label="上传资料"
                title="添加 PDF、Word、PPTX、TXT、Markdown 或图片"
                disabled={busy}
                onClick={() => picker.current?.click()}
              >
                <Plus />
                <span>上传资料</span>
              </button>
              <b />
              <button className="model" disabled={busy} onClick={() => open('model')}>
                <BookOpen />
                {frameworks[p.framework].name}
                <ChevronDown />
              </button>
              {writing && draft.trim() && (
                <div className="during">
                  {!quoted && !smallTalk(draft) && (
                    <button
                      onClick={() => send(key, true)}
                      title="停止当前调用，合并补充要求重新生成，已产生的用量可能计费"
                    >
                      插入
                    </button>
                  )}
                  <button onClick={() => send()} title="等当前任务完成后发送">
                    <ListPlus />
                    排队
                  </button>
                </div>
              )}
              {busy ? (
                <button
                  className="send"
                  aria-label="停止生成"
                  disabled={!stop.current}
                  onClick={() => stop.current?.abort()}
                >
                  <Square fill="currentColor" size={15} />
                </button>
              ) : (
                <button
                  className="send"
                  aria-label="发送"
                  disabled={!draft.trim() && !files.length}
                  onClick={() => send()}
                >
                  <ArrowUp />
                </button>
              )}
            </div>
          </div>
          {empty && !busy ? (
            <button className="example" onClick={sample}>
              <BookOpenText />
              翻阅示例《月相变化》
              <ArrowUpRight />
            </button>
          ) : null}
        </div>
        {empty && (
          <footer className="caption">
            <button onClick={() => open('art')}>
              <ImageIcon />
              杏花
              <span />
              文森特·梵高，1890
            </button>
            <a
              className="guideLink"
              href="./guide/index.html"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                e.preventDefault()
                open('guide')
              }}
            >
              使用指南
            </a>
            {document.fullscreenEnabled && (
              <button
                className="icon"
                aria-label={full ? '退出全屏' : '全屏'}
                onClick={() => {
                  if (full) void document.exitFullscreen()
                  else void document.documentElement.requestFullscreen()
                }}
              >
                {full ? <Minimize /> : <Maximize />}
              </button>
            )}
          </footer>
        )}
      </div>
      {preview && (
        <>
          <Splitter thread={thread} />
          <Paper
            quote={(q) => focus('', q)}
            r={preview}
            versions={versions}
            choose={view}
            close={() => view(undefined)}
            edit={focus}
            files={p.materials}
            inspect={inspect}
          />
        </>
      )}
      {drag && (
        <div className="drop">
          <Paperclip />
          松开以添加资料
        </div>
      )}
      {popup === 'key' && (
        <Modal
          title="连接模型"
          close={() => {
            open(null)
            warn('')
          }}
        >
          <KeyForm
            initial={key}
            warning={error}
            send={pending}
            save={(k) => {
              unlock(k)
              open(null)
              warn('')
              if (pending && k) void send(k)
            }}
          />
        </Modal>
      )}
      {popup === 'model' && (
        <Modal title="教学设计模型" close={() => open(null)}>
          <FrameworkList
            value={p.framework}
            select={(f) => {
              update({ ...p, framework: f })
              open(null)
            }}
          />
        </Modal>
      )}
      {popup === 'history' && (
        <Modal title="历史记录" close={() => open(null)}>
          <p className="sub">设计和资料保存在此浏览器，可在这里删除。</p>
          <div className="past">
            {!history.length && <p>还没有保存的设计</p>}
            {history.map((h) => (
              <div className="split" key={h.id}>
                <button className="pastName" onClick={() => reset(h)}>
                  <strong>{latest(h)?.title ?? h.messages[0]?.text}</strong>
                  <small>
                    {new Date(h.updated).toLocaleString('zh-CN')} · {frameworks[h.framework].name}
                  </small>
                </button>
                <button
                  className="quiet"
                  aria-label="删除设计"
                  onClick={async () => {
                    if (remove !== h.id) {
                      confirm(h.id)
                      return
                    }
                    await del(h.id, db)
                    list(history.filter((x) => x !== h))
                    if (p.id === h.id) reset()
                  }}
                >
                  {remove === h.id ? '确认删除' : <Trash2 />}
                </button>
              </div>
            ))}
          </div>
        </Modal>
      )}
      {popup === 'guide' && (
        <Modal wide title="使用指南" close={() => open(null)}>
          <iframe
            className="manual"
            title="杏序图文使用手册"
            srcDoc={manual}
            onLoad={(e) => {
              const doc = e.currentTarget.contentDocument
              if (!doc) return
              doc.addEventListener('keydown', (ev) => {
                if (ev.key === 'Escape') open(null)
              })
              doc.addEventListener('click', (ev) => {
                const id = (ev.target as Element)?.closest('a')?.getAttribute('href')
                if (id?.startsWith('#')) {
                  ev.preventDefault()
                  doc.getElementById(id.slice(1))?.scrollIntoView()
                }
              })
            }}
          />
        </Modal>
      )}
      {popup === 'art' && (
        <Modal wide title="杏花" close={() => open(null)}>
          <img className="sourceImage" src="./almond.webp" alt="梵高油画《杏花》" />
          <p className="sub">文森特·梵高，1890 年，布面油画。阿姆斯特丹梵高博物馆藏。</p>
        </Modal>
      )}
      {source && (
        <Modal wide title={source.name} close={() => inspect(undefined)}>
          <Source file={source} />
        </Modal>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
import './workspace.css'
