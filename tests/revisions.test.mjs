import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compare, revise } from '../src/revisions.ts'
import { sample } from '../src/sample.ts'
import { distribute, makePlan, idsFor, schedule } from '../src/alignment.ts'
import { linearEvidence, problemRows, stabilizeCounts } from '../src/checks.ts'
import { courseOK } from '../src/dossier.ts'
import { decode } from '../src/provider.ts'

test('All supported skill-group sizes have an assessment path', () => {
  for (let a = 3; a <= 5; a++)
    for (let b = 3; b <= 5; b++)
      for (let c = 3; c <= 5; c++)
        for (let d = 3; d <= 5; d++) {
          const weights = [a, b, c, d]
          const course = {
            goal: '目标',
            groups: weights.map((n, i) => ({
              name: '步骤' + i,
              tasks: Array.from({ length: n }, (_, j) => ['子技能' + j, '先备1', '先备2', '先备3']),
            })),
          }
          assert.ok(courseOK(course))
          const plan = makePlan(course, ['E1.1.1', 'E1.2.1', 'E2.1.2', 'E3.2.1', 'E3.3.1', 'E4.1.3'])
          assert.equal(plan.post.length, 10)
          assert.deepEqual(
            plan.post.flatMap((x) => x.id.split('、')).sort(),
            idsFor(course)
              .flat()
              .map((x) => x.id)
              .sort(),
          )
          assert.equal(
            plan.post.reduce((a, b) => a + b.points, 0),
            100,
          )
          assert.equal(
            plan.pre.reduce((a, b) => a + b.points, 0),
            20,
          )
          for (const t of [35, 40, 45, 90])
            assert.equal(
              distribute(t, weights).reduce((a, b) => a + b, 0),
              t,
            )
        }
})
test('Substitution distinguishes a correct answer, a mismatch and a degenerate equation', () => {
  assert.equal(linearEvidence('1.2x+2.5(40−x)=68，解得x=20')[0].mismatch, true)
  assert.equal(linearEvidence('6x＋3.5（80−x）＝367.5，x=35')[0].mismatch, false)
  assert.equal(linearEvidence('4x+4(25-x)=100')[0].solution, '无穷多解')
  assert.equal(linearEvidence('4x+4(25-x)=80')[0].solution, '无解')
  const row = [...Array(6).fill(''), '两种商品共20件、收入102元', '4x+7(20-x)=102，得到分数', '反馈']
  stabilizeCounts([{ lessons: [row] }])
  assert.equal(linearEvidence(row[7])[0].mismatch, false)
  assert.doesNotMatch(row[7], /102/)
})
test('Rejects near duplicates, missing choices, dangling references and incorrect marks', () => {
  const q = ['请用两个条件说明单价和数量与金额之间的关系。', '把两个金额加在一起再验算。', '合计10分', '检查']
  const rows = [
    q,
    q,
    ['见上题', '解析', '合计5分', '反馈'],
    ['仅A或B', 'A', '合计10分', '反馈'],
    ['给定材料', '答案', '合计30分', '反馈'],
  ]
  const errors = problemRows(
    rows,
    rows.map((_, i) => ({ type: i === 3 ? '单选' : '应用', points: 10 })),
  )
  assert.deepEqual([...errors.keys()], [1, 2, 3, 4])
})
test('Only selected cells may change and old reports remain immutable', async () => {
  const quote = { version: 0, paths: ['1.0.p.0'], text: '月亮' }
  const next = await revise(async () => ({ changes: [['1.0.p.0', '新问题']] }), sample, quote, '改第一段')
  assert.equal(next.report.basedOn, 0)
  assert.equal(compare(sample, next.report).length, 1)
  assert.notEqual(sample.chapters[0].paragraphs[0], '新问题')
  await assert.rejects(revise(async () => ({ changes: [['2.0.p.0', '越界']] }), sample, quote, '改第一段'))
})
test('Repairs a missing separator before a reply without losing Chinese text', () => {
  assert.equal(decode('{"brief":"设计。"reply":"继续"}').reply, '继续')
})

import { purpose, acceptable, otherStages } from '../src/contract.ts'
import { overlaps } from '../src/review.ts'
import { readFileSync } from 'node:fs'
test('Real performance and observable criteria precede goal prose', () => {
  const f = {
    learner: '七年级学生',
    setting: '班级结算',
    tool: '价目表',
    performance: '列方程核对销量',
    domain: '智慧技能',
    gap: '待前测',
    boundary: '课堂边界',
    minutes: 45,
    terminal: ['给定记录', '列方程', '件数与收入均吻合'],
  }
  assert.ok(acceptable(f))
  assert.equal(purpose(f), '七年级学生在班级结算中，使用价目表列方程核对销量。')
  assert.ok(!acceptable({ ...f, performance: '通过本课掌握方程' }))
  assert.ok(!acceptable({ ...f, tool: '' }))
  assert.ok(overlaps('7元和11元，共35件，卖325元', '限时10分钟，7元和11元，共35件，卖325元'))
})
test('UbD, ADDIE and 4C/ID pass each prior stage into the next call', async () => {
  for (const [mode, total] of Object.entries({ ubd: 3, addie: 5, four: 4 })) {
    const chain = await otherStages(
      async (sys, payload) => {
        assert.equal(payload.prior.length, payload.stage - 1)
        if (payload.stage > 1) assert.equal(payload.prior.at(-1).id, payload.stage - 1)
        return {
          paragraphs: ['任务'],
          table: [
            ['条件', '行为'],
            ['记录', '核对'],
          ],
        }
      },
      mode,
      {},
      () => {},
    )
    assert.equal(chain.length, total)
  }
})
test('Do not lead students through the independent task before collecting it', () => {
  const groups = Array.from({ length: 4 }, () => ({ name: '任务', tasks: [['判断']] }))
  const lessons = groups.map(() => ['提示步骤', '作品', '提醒检查'])
  const rows = schedule({ groups }, { lessons }, 45)
  assert.equal(rows[0][2], '提示步骤')
  assert.doesNotMatch(rows[3][2], /提示步骤/)
  assert.equal(rows[3][3], '作品')
  assert.match(rows[3][4], /^收回后再反馈。提醒检查/)
})

test('Readiness and performance are not the same test', () => {
  const blocks = sample.chapters.flatMap((ch) => ch.blocks)
  for (const title of ['入门技能测试', '前测试卷', '后测试卷', '前测参考答案与判读'])
    assert.equal(blocks.filter((b) => b.title === title && b.page).length, 1)
})
test('Export uses six black table borders and no tint', () => {
  const src = readFileSync(new URL('../src/word.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(src, /shading\s*:/)
  assert.equal((src.match(/:\s*line,/g) || []).length, 6)
  assert.doesNotMatch(src, /'(?!000000)[a-f0-9]{6}'/i)
})

import { independentTask } from '../src/review.ts'
test('The final performance must not supply the equation or reuse a prior task', async () => {
  const plan = {
    post: [
      { id: 'T1.3、T2.3', skill: '建模', points: 20 },
      { id: 'T3.3、T4.3', skill: '验算', points: 20 },
    ],
  }
  const exam = {
    post: [
      ['原题', '旧解', '评分', '反馈'],
      ['旧题', '', '', ''],
    ],
  }
  const questions = ['已列方程，求解。', '前测题干', '新问题，列式并验算。']
  await independentTask(
    async () => ({
      question: questions.shift(),
      answer: '独立解答',
      criteria: ['设元', '列式', '求解', '验算'],
      feedback: '重试',
    }),
    [],
    plan,
    exam,
    '前测题干',
    [],
    [],
  )
  assert.equal(exam.post[1][0], '新问题，列式并验算。')
  assert.equal(exam.post[1][2].match(/（5分）/g).length, 4)
  assert.equal(plan.post[1].id, 'T1.3、T2.3、T3.3、T4.3')
})
