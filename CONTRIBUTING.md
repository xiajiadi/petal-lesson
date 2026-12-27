# 开发与验证

应用使用 React、Base UI、TypeScript 和 Vite。生产环境是 GitHub Pages，浏览器直接调用模型服务，无服务端密钥。使用 Node.js 24 与 npm。

```sh
npm ci
npm test
npm run build
npm run preview
```

开发时运行 `npm run dev`。PR 会运行测试和构建。master 的 Pages 工作流只发布验证后的 dist 目录。

## 阅读代码

- `src/main.tsx` 与 `src/ui.tsx` 管理对话、试讲、版本和本地历史。密钥单独存在内存中。
- `src/files.ts` 与 `src/reading.ts` 在浏览器提取文字，按主题词、相邻段落与文件预算选择片段。PDF 阅读器的字符映射随构建复制。
- `src/models.ts` 定义教学框架。`src/agent.ts` 先判断本轮意图，再生成与复核选定的环节。局部改稿保留先前版本。
- `src/dossier.ts` 组织完整设计的扩展材料。当前详案采用四组共 12 至 20 个子技能、6 道入门能力题、1 项综合前测与 10 道后测的统一结构。编号、图、细目表、题目分值与资料页由程序组合，教学内容和评分解释由模型撰写。
- `src/diagram.ts` 将同一组步骤画成 SVG，Word 内嵌高清 PNG。`src/word.ts` 在浏览器生成原生段落和表格。示例数据独立于生成流程。

详见[教学设计规则](docs/methods.md)。正式报告的教学目的与终点目标分别生成。对照修改、选区限制和对话分隔条见 `src/revisions.ts` 和 `src/controls.tsx`。

## 改动检查

无需密钥即可访问 `/#sample`。检查目录、图、试讲、手机窄屏、减少动态效果和下载后的 Word 分页。涉及模型的修改应另外使用合成资料验证完整生成、只做下一步、单章修订、中断和服务错误。测试数据不得包含真实学生或密钥。

界面参考 [Base UI](https://base-ui.com/react/components/dialog)、[Astryx](https://github.com/meta/astryx) 和 [assistant-ui](https://github.com/assistant-ui/assistant-ui) 的组件与对话交互。资料选择参考 [Open WebUI](https://github.com/open-webui/docs/blob/main/docs/getting-started/essentials.mdx) 的长文分段思路。文档预览参考 [Canvas](https://openai.com/index/introducing-canvas/) 的局部修订方式。
