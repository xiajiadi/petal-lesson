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
import { design } from './agent.ts'
import { Flower, FrameworkList, KeyForm, Modal, Paper, Source, exportDoc } from './ui.tsx'
import './styles.css'

const db = createStore('dc-designer-v4', 'lessons')
const demoQuestion = '用一只白球和一盏灯，给六年级设计一堂 40 分钟的科学课，让学生弄明白月亮为什么会有圆缺。'
type Popup = 'key' | 'history' | 'model' | 'art' | null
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
  useEffect(() => {
    const el = thread.current
    if (el) el.scrollTop = el.scrollHeight
  }, [p, status, preview, error])
  function reset(next = fresh(p.framework)) {
    if (location.hash === '#sample' && !next.messages.length)
      window.history.replaceState(null, '', location.pathname)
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
  async function send(secret = key) {
    if (busy || (!draft.trim() && !files.length)) return
    if (/sk-(?:or-v1-)?[\w-]{24,}/.test(draft)) {
      warn('请用右上角的钥匙填写密钥，确认正文没有密钥后再发送。')
      return
    }
    if (!secret) {
      keyDialog(true)
      return
    }
    if (draft.includes(secret.key)) {
      warn('请先从文字中删除 API Key。')
      return
    }
    const text = draft.trim() || '根据所附资料完成一份教学系统设计。'
    const next: Project = { ...p, materials: [...p.materials, ...files] }
    const saved = draft,
      controller = new AbortController()
    stop.current = controller
    warn('')
    write('')
    attach([])
    const sent = { role: 'user' as const, text, files: files.map((f) => f.name) }
    update({ ...next, messages: [...p.messages, sent] })
    try {
      const result = await design(next, text, secret, controller.signal, show)
      controller.signal.throwIfAborted()
      const done: Project = {
        ...next,
        updated: Date.now(),
        messages: [...p.messages, sent, { role: 'assistant', ...result }],
      }
      keep(done)
      if (result.report) view(result.report)
    } catch (e) {
      update(p)
      write(saved)
      attach(files)
      if (!controller.signal.aborted) {
        if (e instanceof BadKey) {
          unlock(undefined)
          queue(true)
          open('key')
        }
        warn(e instanceof Error ? e.message : '生成中断，请再试一次。')
      }
    } finally {
      controller.abort()
      stop.current = null
      show('')
    }
  }
  function focus(text: string) {
    if (busy) return
    if (matchMedia('(max-width: 900px)').matches) view(undefined)
    write(text + draft)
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
            aria-label="DC Designer 首页"
            disabled={busy}
            onClick={() => {
              if (!empty) reset()
            }}
          >
            <Flower />
            DC Designer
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
          <div className="thread" ref={thread}>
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
          <div className="composer">
            {files.length > 0 && <div className="files">{files.map((f, i) => fileTag(f, i, true))}</div>}
            <textarea
              rows={1}
              ref={input}
              value={draft}
              onChange={(e) => write(e.target.value)}
              aria-label="教学设计需求"
              disabled={busy}
              placeholder={
                empty
                  ? '说说你的想法，或把教材拖到这里…'
                  : busy
                    ? '正在处理…'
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
                  void send()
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
        <Paper
          r={preview}
          versions={versions}
          choose={view}
          close={() => view(undefined)}
          edit={focus}
          files={p.materials}
          inspect={inspect}
        />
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
