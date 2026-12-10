# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary user**: 个人 VPS 玩家与独立开发者，在日常电脑或手机上快速巡检多台自托管 Linux VPS 的主机健康状态与三网线路质量。
- **Secondary audience**: 访问 GitHub 在线演示页（静态虚构数据、无需登录）的开源社区用户，通过浏览首页总览、节点详情图表与主题切换来评估是否自行部署 Lume。

## Product Purpose

在一个轻量、自托管的 Web 面板中，让用户一屏看清所有 Linux VPS 的核心主机资源（CPU、内存、磁盘、周期流量、在线状态与运行时间）、TCP 网络线路质量（三网参考、节点间链路与公网网址延迟/丢包）、只读 systemd 服务状态与历史趋势。成功标准是：巡检时一眼分辨异常节点与链路波动，同时开源演示页本身能传递可靠、克制的工程品质。

## Positioning

相比哪吒（Nezha）、Komari 等功能较重的服务器探针，Lume 主打**极致轻量与零运维**：Go Agent 只做只读采集并通过 HTTPS 主动上报，VPS 无需新增监听端口、无需 Docker/Node.js/数据库；服务端直接托管在 Cloudflare Worker + D1，免费且安全边界清晰，同时将「主机资源 + 三网线路质量」收敛在一个清晰面板中。

## Operating Context

- 真实部署环境为自托管 Cloudflare Worker + D1，受密码认证保护（`AuthView`），并配套 Telegram `/status` 与 `/panel` 按需查询。
- 开源公开演示环境（`DEMO_MODE`）运行在 GitHub Pages，使用 `worker/frontend/src/demo/` 中的虚构数据，顶部带演示提示栏。
- 支持桌面端、平板与移动端访问；需同时兼容深色与浅色两套主题。

## Capabilities and Constraints

- **前端技术栈**：Vue 3.5 + TypeScript + Vite 8 + Tailwind CSS v3（位于 `worker/frontend/`），依赖精简（无重型图表库或重型 UI 框架）。
- **严格 CSP（硬约束）**：`worker/src/index.ts` 与 `worker/public/_headers` 强制 `style-src 'self'`、`script-src 'self'`，禁止内联 `<style>`、内联脚本或静态 HTML `style="..."` 属性（动态样式须走 CSS 变量 / CSSOM）。
- **语言与核心功能**：简体中文为主界面语言；保留总览搜索过滤、拖拽排序（SortableJS）、节点详情多时间段历史图表（6h/24h/7d/30d/90d）、TCP 探针延迟/丢包展示、systemd 服务状态、事件与 IP 变更记录。
- **测试约束调整权限**：保留功能与响应式验证，允许在重构时同步更新 `worker/test/browser/dashboard.visual.spec.mjs` 中原有的卡片内部 DOM 结构契约（如单卡片高度、卡片内图形/分隔线数量限制），以换取更合理的排版与信息呈现自由度。
- **只读安全边界**：不提供远程终端、服务重启、主动告警或线路切换等控制类入口，界面不得暗示具备运维操控能力。

## Brand Commitments

- **名称与标识**：保留品牌名 `Lume` 与现有 SVG 图标资产 `worker/frontend/src/assets/lume-mark.svg`。
- **双主题**：必须同时完整支持深色与浅色两套主题。
- **用户已明确的硬性视觉禁区**：
  - 不接受卡片/容器外圈出现一圈明显的白色描边；
  - 不接受杂乱花哨的彩色装饰背景；
  - 不接受浅色模式下卡片发白发闷、缺乏层次的“白板感”。

## Evidence on Hand

- 真实前端源码与交互组件：`worker/frontend/src/`（`DashboardHeader.vue`、`FleetView.vue`、`NodeCard.vue`、`NodeDetail.vue`、`NetworkQuality.vue`、`ProbeRow.vue`、`ResourceGauge.vue`、`HistoryChart.vue`、`AuthView.vue` 等）。
- 本地预览服务：`npm --prefix worker run preview:dashboard`（加载 `worker/frontend/src/demo/` 中的多节点真实结构虚构数据）。
- 品牌图标：`worker/frontend/src/assets/lume-mark.svg`。
- 自动化校验：`npm run check`（构建、类型检查、格式检查、单元测试）与 Playwright 浏览器测试。
- **未提供的素材**：无真实用户评价、无外部媒体背书、无商业定价数据，界面中不得编造。

## Product Principles

1. **一屏扫清异常**：巡检场景下，节点在线状态、资源压力与三网延迟/丢包必须在第一眼可扫描、可对比，装饰不得干扰数据辨识。
2. **轻量与克制同构**：视觉与交互的复杂度应匹配产品“零运维、少依赖、只读安全”的工程气质，不为炫技堆砌特效。
3. **自用与展示兼得**：既满足高频日常巡检的效率与信息密度，也具备开源项目演示页应有的完成度与辨识度。
4. **深浅主题同等用心**：浅色与深色模式各自拥有清晰对比与表面层次，而非简单反色。
