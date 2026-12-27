import { jsonrepair } from 'jsonrepair'
export class Incomplete extends Error {}
export function decode(text: string) {
  try {
    return JSON.parse(text)
  } catch {
    try {
      if (text.trim())
        return JSON.parse(
          jsonrepair(
            text
              .replace(/([。！？])"(reply|blueprint|brief|title|paragraphs|chapters)":/g, '$1","$2":')
              .replace(/([^\\])"\s*"(\w+)"\s*:/g, '$1","$2":'),
          ),
        )
    } catch {
      /* Ask for a shorter section instead. */
    }
    throw new Incomplete('模型返回的内容不完整，请重试。')
  }
}
export class BadKey extends Error {}
import type { Connection } from './connection.ts'
export function client(connection: Connection, signal: AbortSignal) {
  const { service, base, model, key } = connection
  const provider = {
    host: service,
    url: base + '/chat/completions',
    model,
    vision: service === 'DeepSeek' || service === 'OpenAI' || service === '自定义',
  }
  return async function ask(
    system: string,
    data: unknown,
    limit: number,
    images: string[] = [],
    retry = true,
  ): Promise<any> {
    if (images.length && !provider.vision)
      throw Error('此连接仅接收文字，请换用 DeepSeek 官方 Key 读图，或上传文字版资料')
    const text = JSON.stringify(data)
    const content = images.length
      ? [{ type: 'text', text }, ...images.map((url) => ({ type: 'image_url', image_url: { url } }))]
      : text
    const body = {
      model: provider.model,
      stream: false,
      ...(service === 'OpenAI' ? { max_completion_tokens: limit } : { max_tokens: limit }),
      ...(service === 'DeepSeek' ? { thinking: { type: 'disabled' } } : {}),
      ...(service === '自定义' ? {} : { response_format: { type: 'json_object' } }),
      messages: [
        { role: 'system', content: system + '\n只返回一个合法 JSON 对象，注意转义，不要代码围栏。' },
        { role: 'user', content },
      ],
    }
    const timeout = AbortSignal.timeout(240000)
    let res: Response
    try {
      res = await fetch(provider.url, {
        method: 'POST',
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        signal: AbortSignal.any([signal, timeout]),
        body: JSON.stringify(body),
      })
    } catch {
      if (signal.aborted) throw signal.reason
      throw Error(
        timeout.aborted
          ? '等待模型超时，请重新发送或分段设计。'
          : '连接不上 ' + provider.host + '，请检查网络后重新发送。',
      )
    }
    if (res.status === 401 || res.status === 403)
      throw new BadKey('密钥无效或没有访问权限，请检查后重新填写。')
    if (!res.ok)
      throw Error(
        (
          {
            402: '余额不足，请充值后重试。',
            429: '请求太频繁，请稍等片刻再发送。',
            400: '模型无法读取请求，请减少资料或缩短内容后重试。',
            413: '资料过多，请分批发送。',
          } as Record<number, string>
        )[res.status] ?? provider.host + ' 暂时无法响应（' + res.status + '），请稍后重试。',
      )
    const answer = (await res.json()).choices?.[0]
    if (answer?.finish_reason === 'length') throw new Incomplete('内容过长，模型没写完。请指定先做哪一部分。')
    try {
      return decode(answer?.message?.content ?? '')
    } catch (error) {
      if (!retry || !(error instanceof Incomplete)) throw error
      return ask(
        system + ' 上次返回的 JSON 无法解析，请检查分隔逗号、引号和换行。',
        data,
        limit,
        images,
        false,
      )
    }
  }
}
