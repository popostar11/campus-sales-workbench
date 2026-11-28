# dsh-plugin-workbench

校园集成销售工作台。入口在 DSH 左侧栏**「新会话」和「插件」之间**，点开是一个整屏面板：
商机看板 / 报价器 / 合作公司与产品 / 招投标资料 / 待办，右上角有 AI 助手（读当前工作台数据回答）。

数据存在浏览器 localStorage（`campus-sales-v1`），可导出 / 导入 JSON，不联网同步。

## 配色

**土黄底 + 深墨字**（亮底、深字，优先保证看得清）：画布 `#d2b183`、侧栏 `#ddbf94`、
卡片 `#e8cfa8`、抽屉 `#f0dcbc`；文字 `#1a1005`（卡片上 12.4:1）、次级 `#3a2714`（9.4:1）、
说明 `#52381a`（7.2:1）。主色槽位 `--color-cyan` 装的是深赭 `#64380d`（主按钮＝深赭底 + 奶油字）。

色板集中在 `app/src/index.css` 的 `@theme`：`--color-ink / ink2 / panel / panel2 /
line / line2 / fg / dim / faint` 是「画布 < 侧栏 < 卡片 < 抽屉」的层次。
阶段色、立场色在 `app/src/types.ts` 的 `STAGE_COLOR / STANCE_COLOR`；
系统分类色在 `features/quote/QuotePage.tsx` 的 `SYSTEM_COLOR`；浮层（外框、遮罩、关闭键）在 `lib/client.js`。
改完 `npm --prefix app run build`，面板刷新即生效。

两条容易踩的排版约定：

- 遮罩 `padding-top: 56px` 是给桌面端标题栏（最小化 / 最大化 / 关闭）让位，删了面板右上角的 AI / 导出 / 导入 会被窗口按钮压住；
- 页头用 `pr-12` 给浮层自带的右上角关闭键留位置，别再改回 `px-5`。

**浅底主题的硬约定**：所有「提亮一层」的叠加必须写 `bg-fg/x`，不能写 `bg-white/x`
（白叠在米黄上等于没画）。字数号 12–14.5px（`text-[12px]` 起）。

> 历史：这套 UI 先在深棕底上做过一版奶油白字，小字在棕底上总显糊；2026-11-25 改成亮土黄底 + 深墨字，
> 对比度从 9:1 提到 12:1，配色方案以本节为准。

## 目录

```
dsh-plugin-workbench/
├─ lib/
│  ├─ index.js        宿主：静态托管 + /dsh-workbench/api/{health,chat}
│  ├─ client.js       浏览器：侧栏入口 + 整屏 iframe 浮层
│  └─ web/            前端构建产物（npm --prefix app run build 生成）
├─ app/               前端源码（Vite + React + TS + Tailwind）
├─ scripts/preflight.mjs   启动前自检（改了代码先跑它）
├─ scripts/toggle.mjs      启用 / 停用（改 profile 清单，救命用）
├─ scripts/dev-host.mjs    不开 DSH 也能跑宿主，验静态与 SSE
├─ 停用工作台插件（打不开时双击）.cmd
├─ 启用工作台插件.cmd
└─ cordis.patch.yml   把插件挂进 profile
```

宿主把 `lib/web` 挂在 `/dsh-workbench/`，所以前端 `base` 是 `/dsh-workbench/`，
构建产物直接落进 `lib/web`（见 `app/vite.config.ts`）。

## 打开

重启 DSH Desktop → 左侧栏「新会话」下面、「插件」上面出现「工作台」→ 点开即用。
（插件在启动时读 profile 清单，新增插件必须重启一次，热挂载只对已加载的插件有效。）

入口不是槽位里的一块 UI，而是**克隆「插件」按钮的 DOM** 后插到它前面 ——
这样深色/浅色、侧栏折叠、hover 都跟原生按钮一模一样；找不到锚点时退回侧栏底部。
侧栏重建后每 2 秒自愈一次。

## 改坏了怎么救

**改 lib/client.js 之后必须跑自检**（它会把三种能让 DSH 打不开的原因都卡住）：

```bash
node scripts/preflight.mjs
```

**如果 DSH 已经打不开了**：双击 `停用工作台插件（打不开时双击）.cmd`，
它会从两个 profile 的清单里摘掉插件并删掉目录联接，然后 DSH 就能正常启动。
修好后再双击 `启用工作台插件.cmd`。

### 踩过的两个坑（都是真实的启动崩溃）

1. **profile 的 package.json 带 UTF-8 BOM** → `JSON.parse` 抛错 →
   `DesktopHostFatalError`，应用直接起不来。写清单一定要用无 BOM 的 UTF-8
   （`scripts/toggle.mjs` 已处理，`preflight.mjs` 会检查）。
2. **`lib/client.js` 里出现 `import` / `export`** → 这条是普通脚本，会报
   `Cannot use import statement outside a module`，被判「entry 未激活」，
   整个 web 启动失败。必须写成 `window.__ModuleLoader__.load({ id, factory })`
   工厂形状，react 用 `require("react")` 取。

## AI

`POST /dsh-workbench/api/chat`：宿主拿本机凭据（`DEEPSEEK_API_KEY`，走 dsh credentials 服务）
转发到 DeepSeek，流式回传 SSE。Key 不出本机，前端只碰同源路径。

可在 profile 的 `cordis.patch.yml` 里覆盖：

```yaml
- id: workbench
  config:
    model: deepseek-chat              # 默认
    apiKeyEnv: DEEPSEEK_API_KEY       # 凭据引用名
    baseURL: https://api.deepseek.com # 空则读 $DEEPSEEK_BASE_URL，再退回官方
```

前端每次提问都会带一份工作台快照（商机 / 待办 / 报价汇总 / 临近到期资料）给模型，
所以它答的是你屏幕上的数，不是编的。

请求里写死 `model: deepseek-chat`（`app/src/features/assistant/AssistantPanel.tsx` 的
`DEFAULT_MODEL`）。实测本机网关会把它映射成 `deepseek-flash`，所以面板底部显示的是
**上游实际返回的模型名**，与请求不一致时变黄——避免「以为在用 A 其实在跑 B」。

端口说明：GUI 端口每次启动可能不同（本次是 7103），dev 代理默认指 8278，
换了端口就改 `app/vite.config.ts` 的 proxy target。

## 开发

```bash
npm --prefix app run dev      # 5179→5180 端口，前端热更新；AI 接口代理到 127.0.0.1:8278
node scripts/dev-host.mjs     # 单独验宿主：http://127.0.0.1:5199/dsh-workbench/
node scripts/dev-host.mjs --mock-ai   # 用假流验 SSE 转发
npm --prefix app run build    # 产出 lib/web
npm --prefix app test         # 报价/漏斗纯函数用例
```

改了 `lib/web` 之后刷新面板即可（iframe 重新加载），不用重启 DSH。

## 安装 / 卸载

安装（desktop profile 为例）：

```powershell
$link = "$env:USERPROFILE\.dsh\profiles\desktop\node_modules\dsh-plugin-workbench"
cmd /c mklink /J "$link" "$env:USERPROFILE\.dsh\plugins\dsh-plugin-workbench"
# 然后在 profiles/desktop/package.json 里加：
#   dependencies.dsh-plugin-workbench = "link:C:\\Users\\ASUS\\.dsh\\plugins\\dsh-plugin-workbench"
#   dsh.profile.bundles += "dsh-plugin-workbench"
```

卸载：删掉上面两处清单项 + junction + 插件目录，重启。

> 不要放进 `.dsh-desktop-plugins\`：那是安装包每次启动覆盖的副本目录。
