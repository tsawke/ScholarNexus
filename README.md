[English](README.en.md)

# ScholarNexus Prototype

ScholarNexus 是一个面向论文探索、证据追踪和阅读决策的交互式研究知识地图 Prototype。当前演示以 Transformer / Attention 研究脉络为种子，重点验证“可解释的论文关系图谱”是否比线性检索更适合研究调研。

当前版本采用零第三方运行时依赖：原生 ES Modules、SVG 和 CSS 即可启动。这样可以先低成本验证数据策略、交互和视觉语言，再决定是否迁移到 React + Sigma.js 的正式架构。

![ScholarNexus 主界面](artifacts/prototype-home.png)

## 演示数据

[示例数据](src/demo-data.js) 随项目在本地加载，无需账号或访问密钥。图中既有引用关系，也有用于演示的相似度分数。撰写调研报告时，请回到论文原文核对引用和研究结论。

## 快速开始

需要 Node.js 18 或更高版本。在仓库根目录打开 PowerShell，启动本地开发服务。

```powershell
npm.cmd run dev
```

浏览器打开 `http://127.0.0.1:4173`。

## 三种可切换的数据方案

| Settings 模式 | 适用场景 | 当前能力 |
| --- | --- | --- |
| Curated demo | 零配置演示与产品评审 | 30 篇策展论文、78 条引用/语义关系、摘要与证据标签 |
| Prompt / Paste | 人机协作或离线数据流 | 校验并渲染 Graph Package JSON，可再导出 |
| OpenAlex BYOK | 真实论文元数据探索 | DOI、标题或 Work ID 解析；按深度、预算和策略执行多层引用 BFS |

OpenAlex 遍历支持：

- `Complete`：逐层尽量完整收集，直到预算耗尽；
- `Balanced`：在当前层的父论文之间 round-robin，避免单一分支占满预算；
- `Focused`：优先高影响父节点，每个分支限制候选数量；
- 深度 `1–5`、节点预算 `50–1000`；
- 每批最多 100 个 Work ID，并对 429 / 5xx 做指数退避；
- API Key 只发往 OpenAlex，不写入 ScholarNexus 的 localStorage。

接口实现按照当前 OpenAlex 的 [`api_key` 与配额规则](https://developers.openalex.org/api-reference/authentication)、[单条 DOI / Work ID 解析](https://developers.openalex.org/guides/get)及 [`per_page` / OR filter 约定](https://developers.openalex.org/guides/llm-quick-reference)编写。

## 已实现的产品交互

- Radial、Timeline、Clusters 三种布局；
- 缩放、自动适配、拖拽平移、搜索、边与节点高亮；
- 节点悬停摘要、点击详情、双击局部聚焦；
- Overview、Evidence、Relations、Notes 四类论文信息；
- 本地阅读队列与私人笔记；
- 引用关系与语义关系独立开关；
- 节点大小可切换为影响力、相关度、中心性或阅读优先级；
- Evidence badge、稳定布局、深浅主题；
- Graph Package JSON 导入与导出；
- 桌面、紧凑桌面和窄屏适配；
- 快捷键：`Ctrl/Cmd + K` 搜索、`N` 新地图、`R` 适配图谱、`Esc` 关闭浮层。

## 验证

静态检查：

```powershell
npm.cmd run check
```

真实 Chrome / Edge 无头浏览器 smoke test：

```powershell
npm.cmd run test:browser
```

测试会在需要时自动启动本地服务，并验证：30 个演示节点、78 条关系、三种数据模式、无效及有效 JSON 导入、布局切换、BERT 搜索、节点详情、主题切换、1024px 紧凑视图和浏览器运行时零异常。截图输出到 `artifacts/`。

## Graph Package 最小格式

```json
{
  "manifest": {
    "id": "my-map",
    "title": "My research map",
    "seedIds": ["paper-a"]
  },
  "nodes": [
    { "id": "paper-a", "title": "Seed paper", "depth": 0 },
    { "id": "paper-b", "title": "Referenced paper", "depth": -1 }
  ],
  "edges": [
    { "source": "paper-a", "target": "paper-b", "type": "citation" }
  ]
}
```

引用边固定为 `source cites target`。导出的完整演示包可作为更丰富的字段模板。

## 可信度与 Prototype 边界

- AI 不能作为引用边的事实来源；Citation 和 Semantic 必须分层保存；
- 内置演示数据用于产品验证，引用关系进入生产前仍需重新核验；
- OpenAlex 的 `referenced_works` 只代表其成功解析的参考文献，不等于原论文参考文献的完整集合；
- Live 模式当前展示 OpenAlex abstract preview，并未调用 LLM 生成全文级摘要；
- 标题搜索在 Prototype 中采用第一个 OpenAlex 匹配，正式版应加入候选消歧；
- 当前影响力是透明的原型评分，不包含受许可限制的 Journal Impact Factor；
- OpenAlex Key 不持久化，但会作为 API 请求参数出现在浏览器 Network 面板；
- 多次构建的任务取消、断点续爬、缓存、成本预估和服务端密钥代理留到正式版。

## 目录

```text
ScholarNexus/
├─ index.html
├─ styles.css
├─ server.mjs
├─ package.json
├─ README.md
├─ PROJECT_RESEARCH.md
├─ src/
│  ├─ app.js
│  └─ demo-data.js
├─ scripts/
│  └─ browser-smoke.mjs
└─ artifacts/
   ├─ prototype-home.png
   ├─ prototype-settings.png
   └─ prototype-compact.png
```

## 下一阶段建议

当产品方向稳定后，迁移为 React + TypeScript + Vite、Sigma.js + Graphology、Zod Graph Package 校验、IndexedDB 项目快照，以及带任务队列、缓存、全文获取和模型路由的正式后端。完整决策与调研见 [PROJECT_RESEARCH.md](PROJECT_RESEARCH.md)。
