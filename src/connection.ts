export const presets = {
  DeepSeek: 'https://api.deepseek.com',
  OpenRouter: 'https://openrouter.ai/api/v1',
  OpenAI: 'https://api.openai.com/v1',
  通义千问: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  硅基流动: 'https://api.siliconflow.cn/v1',
  自定义: '',
}
export type Service = keyof typeof presets
export type Connection = { service: Service; base: string; key: string; model: string; advanced: boolean }
export function normalize(url: string) {
  let base: URL
  try {
    base = new URL(url)
  } catch {
    throw Error('请填写完整的 HTTPS 接口地址。')
  }
  if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash)
    throw Error('仅支持不带凭据、参数或锚点的 HTTPS 地址。')
  return base.href.replace(/\/+$/, '').replace(/\/chat\/completions$/, '')
}
export function identify(value: string): Service {
  return value.startsWith('sk-or-') ? 'OpenRouter' : 'DeepSeek'
}
export async function listModels(base: string, key: string) {
  const res = await fetch(normalize(base) + '/models', {
    redirect: 'error',
    credentials: 'omit',
    signal: AbortSignal.timeout(12000),
    headers: { Authorization: 'Bearer ' + key },
  })
  if (!res.ok)
    throw Error(res.status === 401 ? '请检查密钥是否正确。' : '服务未返回模型列表，请手动填写模型名。')
  const items = (await res.json()).data
  if (!Array.isArray(items)) throw Error('无法读取模型列表，请手动填写模型名。')
  return items.map((x) => x?.id).filter((x) => typeof x === 'string') as string[]
}
export function pickModel(service: Service, ids: string[]) {
  if (service === 'DeepSeek')
    return (
      ids.find((x) => x === 'deepseek-flash') ??
      ids.find((x) => /flash/i.test(x)) ??
      ids.find((x) => /chat|pro|deepseek/i.test(x))
    )
  if (service === 'OpenRouter')
    return (
      ids.find((x) => /^deepseek\/deepseek-v3(\.\d+)?$/.test(x)) ??
      ids.find((x) => /^deepseek\/deepseek-/.test(x))
    )
  return undefined
}
export function nameOf(c: Connection) {
  return c.model === 'deepseek-flash' ? 'DeepSeek Flash' : c.model.replace(/^deepseek\//, '')
}
