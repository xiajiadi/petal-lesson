import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sample } from '../src/sample.ts'
import { frameworks, fresh } from '../src/models.ts'
import { chart } from '../src/diagram.ts'
import { combine, design, validate } from '../src/agent.ts'
import { selectText } from '../src/reading.ts'
import { decode, client } from '../src/provider.ts'
import { normalize, pickModel } from '../src/connection.ts'
import { courseOK, validExam } from '../src/dossier.ts'

const sections = sample.chapters.flatMap((ch) => ch.blocks)
const table = (name) => sections.find((b) => b.title === name).table
test('Exam blueprints cover all targets, have distinct student and teacher pages and correct totals', () => {
  assert.equal(sample.chapters.length, 10)
  const post = table('后测双向细目表').slice(1)
  const pre = table('入门技能双向细目表').slice(1)
  assert.equal(pre.length, 6)
  assert.equal(post.length, 10)
  assert.equal(
    pre.reduce((s, row) => s + Number(row[4]), 0),
    20,
  )
  assert.equal(
    post.reduce((s, row) => s + Number(row[4]), 0),
    100,
  )
  const targetIDs = post.flatMap((r) => r[1].split('、'))
  assert.equal(new Set(targetIDs).size, 17)
  for (const t of targetIDs) assert.equal(sections.filter((b) => b.title.startsWith(t + '　')).length, 2)
  assert.equal(sections.filter((b) => b.exam).length, 19)
  assert.equal(table('入门技能参考答案与评分').length, 7)
  assert.equal(table('后测参考答案与评分').length, 11)
  for (const block of sections)
    if (block.table) assert.ok(block.table.every((row) => row.length === block.table[0].length))
})
test('Two diagrams share one map and XML escapes external input', () => {
  const charts = sections.filter((b) => b.diagram).map((b) => b.diagram)
  assert.equal(charts.length, 2)
  assert.deepEqual(charts[0].groups, charts[1].groups)
  assert.equal(charts[1].groups.flatMap((g) => g.steps).length, 17)
  assert.ok(decodeURIComponent(chart({ ...charts[1], goal: '<image&>' }).url).includes('&lt;image&amp;&gt;'))
})
test('Long Chinese textbook selection preserves matched pages and small accompanying files', () => {
  const chosen = selectText(
    [
      { name: '教材.pdf', pages: [...Array(92).fill('天'.repeat(1050)), '茎的向光性与背光侧'] },
      { name: '条件.txt', pages: ['不出教室'] },
    ],
    '向光性',
    2800,
  )
  assert.match(chosen, /PDF 第93页/)
  assert.match(chosen, /不出教室/)
  assert.match(chosen, /相关节选/)
})
test('Preserve previous editions and reject incomplete structures', () => {
  const old = sample.chapters
  const next = combine(old, [{ id: 3, paragraphs: ['更改'] }])
  assert.equal(next[0], old[0])
  assert.notEqual(next[2], old[2])
  assert.equal(next.length, 10)
  assert.throws(() => validate([{ id: 1, paragraphs: ['text'], table: [['a', 'b'], ['x']] }], [1]))
  assert.equal(courseOK({ goal: '任务', groups: [] }), false)
  assert.equal(validExam({ pre: [], post: [] }), false)
  assert.deepEqual(decode('{"x": 2,}'), { x: 2 })
  assert.throws(() => decode(''))
})
test('Model discovery, HTTPS endpoints and no automatic redirection', async (t) => {
  assert.equal(pickModel('DeepSeek', ['deepseek-example-pro', 'deepseek-new-flash']), 'deepseek-new-flash')
  assert.equal(normalize('https://example.com/v1/chat/completions/'), 'https://example.com/v1')
  for (const bad of ['http://example.org', 'https://a:b@example.org', 'https://example.org/?key=value'])
    assert.throws(() => normalize(bad))
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://example.com/v1/chat/completions')
    assert.equal(options.redirect, 'error')
    assert.equal(options.credentials, 'omit')
    assert.ok(!options.body.includes('local-secret'))
    return Response.json({ choices: [{ message: { content: '{"ok":true}' } }] })
  })
  const ask = client(
    { base: 'https://example.com/v1', model: 'model', service: '自定义', key: 'local-secret' },
    new AbortController().signal,
  )
  assert.deepEqual(await ask('test', {}, 100), { ok: true })
})
test('Step-by-step respects each model and preserves prior chapters', async (t) => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    const payload = JSON.parse(JSON.parse(opts.body).messages[1].content)
    assert.equal(payload.framework, frameworks.ubd.label)
    const results = [
      { mode: 'step', title: '课例', ids: [2], reply: '继续评价' },
      { chapters: [{ id: 2, paragraphs: ['评价证据'] }] },
      { chapters: [] },
    ]
    return Response.json({ choices: [{ message: { content: JSON.stringify(results[calls++]) } }] })
  })
  const p = fresh('ubd')
  p.messages.push({
    role: 'assistant',
    text: '起点',
    report: { title: '课例', framework: 'ubd', chapters: [{ id: 1, paragraphs: ['预期结果'] }] },
  })
  const out = await design(
    p,
    '下一步',
    { service: '自定义', model: 'local', base: 'https://example.com', key: 'fixture' },
    new AbortController().signal,
    () => {},
  )
  assert.deepEqual(
    out.report.chapters.map((c) => c.id),
    [1, 2],
  )
  assert.equal(calls, 3)
})
