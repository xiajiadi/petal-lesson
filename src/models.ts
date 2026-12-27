export const frameworks = {
  dc: {
    name: '迪克与凯瑞',
    label: 'Dick & Carey',
    hint: '从教学目标到评价与修订，逐项对照',
    stages: [
      [
        '教学需求与目的',
        '界定真实表现、期望表现与差距，判断哪些问题教学能解决。写清谁在什么环境用什么工具完成何事。',
      ],
      [
        '教学分析',
        '给出带分支的操作流程（→、若…则…），拆分从属技能与先后依赖，划定入门技能，给出诊断题和分流。',
      ],
      [
        '学习者与情境',
        '分别写出学习场景与实际运用场景。分析已有经验、易错概念、动机、资源限制与可验证的假设。',
      ],
      ['绩效目标', '表格按编号 G1 等列清条件、学生可观察行为、可量化达标标准，包含迁移。'],
      [
        '评价工具',
        '逐条对应目标编号，给出完整题干、参考作答和分级评分锚点，说明达标线；包括前测与迁移任务。',
      ],
      [
        '教学策略',
        '用时间表写清各段时长、目标编号、教师提问与示范、学生操作、作品、即时反馈和分层支架。合计符合课时。',
      ],
      [
        '教学材料',
        '给出可直接复制发放的学生任务单、具体数据或情境、作答位置、自查项。另列教师准备、参考答案及无设备替代。',
      ],
      ['形成性评价', '设计个别试用、小组试用、现场试用，明确各自观察项、采集工具、判断阈值与记录方式。'],
      ['教学修订', '用如果…就…给出错因、证据阈值、回到哪一环、具体替换内容及复测办法。'],
      ['总结性评价', '独立评价者如何检验延迟迁移、成本和推广价值。写出新任务、时间、评分标准、决策与局限。'],
    ],
  },
  ubd: {
    name: 'UbD 逆向设计',
    label: 'Understanding by Design',
    hint: '先确定迁移表现，再安排学习活动',
    stages: [
      ['预期结果', '列迁移目标、持久理解、基本问题与所需知识技能，给出易误解处和可观察的学习目标。'],
      [
        '评价证据',
        '设计真实表现任务，写清目标、角色、受众、情境、产品、标准，给出分级量规、作答范例、其他证据与自评。',
      ],
      [
        '学习计划',
        '依据 WHERETO 安排引入、探究、反思、修订、自评与差异化学习，列时间表、提问、材料和课后新情境检验。',
      ],
    ],
  },
  addie: {
    name: 'ADDIE',
    label: 'ADDIE',
    hint: '适合课程开发、实施与持续评估',
    stages: [
      ['分析', '拆解需求、受众、任务、资源与实施约束，分析差距原因。'],
      ['设计', '设计可测目标、评价蓝图、内容顺序、活动时长和反馈。'],
      ['开发', '交付可用样例、讲义、练习题、答案和评分量规，说明原型试用。'],
      ['实施', '列排期、师生准备、逐段时长与动作、资源替代和支持措施。'],
      ['评价', '给出过程与结果指标、采集时点、达标阈值、修订与复测机制。'],
    ],
  },
  four: {
    name: '4C/ID',
    label: 'Four Components',
    hint: '让复杂技能在真实任务中逐步形成',
    stages: [
      ['完整学习任务', '设计由简到繁的任务群、真实变式、组内支架渐隐、独立迁移与整体评分量规。'],
      ['支持性信息', '针对非例行决策给出心智模型、策略、正反案例与认知反馈。'],
      ['程序性信息', '针对例行动作列明即时提示、演示、纠错与逐渐撤去提示的条件。'],
      ['专项练习', '对需自动化的动作设计短练、题目与答案、熟练阈值、回到完整任务的检验和课时安排。'],
    ],
  },
} as const

export type Framework = keyof typeof frameworks
export type Diagram = { goal: string; groups: { name: string; steps: string[] }[]; detail: boolean }
export type Block = {
  title: string
  paragraphs?: string[]
  table?: string[][]
  diagram?: Diagram
  page?: boolean
  exam?: boolean
}
export type Chapter = { id: number; paragraphs: string[]; table?: string[][]; blocks?: Block[] }
export type Report = {
  basedOn?: number
  title: string
  subtitle: string
  framework: Framework
  chapters: Chapter[]
  sources: string[]
}
export type Material = { name: string; pages: string[]; image?: string }
export type Message = { role: 'user' | 'assistant'; text: string; files?: string[]; report?: Report }
export type Project = {
  id: string
  updated: number
  framework: Framework
  messages: Message[]
  materials: Material[]
}
export const latest = (p: Project) => p.messages.findLast((m) => m.report)?.report
export const fresh = (framework: Framework = 'dc'): Project => ({
  id: crypto.randomUUID(),
  updated: Date.now(),
  framework,
  messages: [],
  materials: [],
})
