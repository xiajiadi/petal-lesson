import { useState, useEffect, useRef } from 'react'
import { ArrowUpRight, ChevronDown, Eye, EyeOff, KeyRound } from 'lucide-react'
import {
  type Connection,
  type Service,
  identify,
  listModels,
  normalize,
  pickModel,
  presets,
} from './connection.ts'
export function KeyForm({
  initial,
  save,
  send,
  warning,
}: {
  initial?: Connection
  save: (c?: Connection) => void
  send: boolean
  warning: string
}) {
  const [value, set] = useState(initial?.key ?? ''),
    [show, toggle] = useState(false),
    [error, fail] = useState(warning)
  const [advanced, expand] = useState(initial?.advanced ?? false)
  const [service, select] = useState<Service>(initial?.service ?? 'DeepSeek')
  const [address, edit] = useState(initial?.base ?? presets.DeepSeek)
  const [model, choose] = useState(initial?.model ?? '')
  const [busy, wait] = useState(false),
    [models, options] = useState<string[]>([])
  const active = useRef(true)
  useEffect(
    () => () => {
      active.current = false
    },
    [],
  )
  const auto = identify(value)
  const target = advanced ? service : auto
  const base = advanced ? address : presets[auto]
  function change(next: Service) {
    if (next !== target) set('')
    select(next)
    edit(presets[next])
    choose('')
    options([])
    fail('')
  }
  async function submit(list = false) {
    fail('')
    wait(true)
    try {
      if (!value || /\s/.test(value)) throw Error('请粘贴完整的 API Key。')
      if (advanced && service !== 'OpenRouter' && value.startsWith('sk-or-'))
        throw Error('这看起来是 OpenRouter 密钥，请切换对应服务。')
      if (!advanced && !/^sk-(?:[a-f\d]{32}|or-[\w-]{24,})$/i.test(value))
        throw Error('请检查 DeepSeek 密钥，或打开其他服务配置。')
      const endpoint = normalize(base)
      let id = advanced ? model.trim() : ''
      if (!advanced || list) {
        const ids = await listModels(endpoint, value)
        if (list) {
          options(ids)
          choose(pickModel(target, ids) ?? ids[0] ?? '')
          return
        }
        id = pickModel(target, ids) ?? ''
      }
      if (!id) throw Error('请在其他服务配置中填写可用的对话模型。')
      if (!active.current) return
      save({ service: target, base: endpoint, key: value, model: id, advanced })
    } catch (e) {
      fail(
        e instanceof TypeError || e instanceof DOMException
          ? '连接服务失败。可在其他服务配置中手动填写模型名，请确认服务支持浏览器直连。'
          : String((e as Error).message),
      )
    } finally {
      wait(false)
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!busy) void submit()
      }}
    >
      <fieldset disabled={busy}>
        {advanced && (
          <div className="extra">
            <label>
              模型服务
              <select value={service} onChange={(e) => change(e.target.value as Service)}>
                {Object.keys(presets).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            {service === '自定义' && (
              <label>
                接口地址
                <input
                  type="url"
                  value={address}
                  placeholder="https://example.com/v1"
                  onChange={(e) => {
                    edit(e.target.value.trim())
                    options([])
                    set('')
                  }}
                />
              </label>
            )}
            <label>
              模型名
              <span>
                <input
                  list="ids"
                  value={model}
                  onChange={(e) => choose(e.target.value)}
                  placeholder="输入模型 ID 或读取列表"
                />
                <datalist id="ids">
                  {models.map((x) => (
                    <option key={x} value={x} />
                  ))}
                </datalist>
                <button type="button" onClick={() => submit(true)}>
                  读取列表
                </button>
              </span>
            </label>
          </div>
        )}
        <label className="keyfield">
          <KeyRound />
          <input
            type={show ? 'text' : 'password'}
            autoComplete="off"
            autoFocus
            aria-label="API Key"
            value={value}
            spellCheck="false"
            placeholder="粘贴 API Key"
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              set(e.target.value.trim())
              fail('')
            }}
          />
          <button
            type="button"
            className="icon"
            aria-label={show ? '隐藏密钥' : '查看密钥'}
            onClick={() => toggle(!show)}
          >
            {show ? <EyeOff /> : <Eye />}
          </button>
        </label>
        {error && (
          <p className="bad" role="alert">
            {error}
          </p>
        )}
        <div className="keylinks">
          {!advanced ? (
            <a
              target="_blank"
              rel="noreferrer"
              href={
                auto === 'OpenRouter'
                  ? 'https://openrouter.ai/settings/keys'
                  : 'https://platform.deepseek.com/api_keys'
              }
            >
              获取 {auto} 密钥 <ArrowUpRight />
            </a>
          ) : (
            <span>OpenAI 兼容接口</span>
          )}
          <button
            type="button"
            onClick={() => {
              change(auto)
              expand(!advanced)
            }}
          >
            {advanced ? '返回快捷连接' : '其他服务配置'}
            <ChevronDown />
          </button>
        </div>
        <p className="sub">
          密钥只在当前页面使用。问题和相关资料将发给{' '}
          {service === '自定义' && advanced ? address || '指定服务' : target}
          ，完整设计会分多次调用并计费。请先隐去学生信息。
        </p>
        <div className="split">
          {initial ? (
            <button type="button" className="quiet" onClick={() => save()}>
              移除密钥
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="primary">
            {busy ? '连接中…' : send ? '保存并发送' : '完成'}
          </button>
        </div>
      </fieldset>
    </form>
  )
}
