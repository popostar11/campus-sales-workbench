# dsh-plugin-workbench

校园集成销售工作台。入口在 DSH 左侧栏**「新会话」和「插件」之间**，点开是一个整屏面板：
今日工作台 / 商机看板 / 报价器 / 合作公司与产品 / 招投标资料 / 待办，右上角有 AI 助手（读当前工作台数据回答）。

数据存在浏览器 localStorage（`campus-sales-v1`），可导出 / 导入 JSON，不联网同步。

**全流程可录入**：商机（含客户现建）、客户与关键人、合作公司与产品、招投标资料、待办都支持增删改；
报价器支持同一商机多版本（另存 / 切换 / 重命名 / 删除 / 并排对比）。

**导入校验**：导入 JSON 时会检查 8 类数据的 id 与相互引用（商机→客户、产品→厂商、报价→商机、联系人→客户、待办→商机），
引用断裂会拒绝导入并提示，不会把坏数据灌进工作台。

## 配色

**深绿底 + 白字**（用户指定：文字用深绿色和白色）：画布 `#0b3b2c`、侧栏 / 顶栏 `#0f4735`、
卡片 `#14523d`、抽屉 / 输入框 `#186049`；文字纯白 `#ffffff`（卡片上 9.6:1）、次级 `#d6e9df`、
说明 `#b6d2c4`（5.2:1）。主色槽位 `--color-cyan` 装的是**白**，所以 `bg-cyan` 就是白块，
主按钮写成 `bg-cyan text-ink`＝白底深绿字，这就是「深绿字」出现的地方。
状态色（琥珀 / 薄荷 / 珊瑚 / 藕紫）都做提亮处理，保证在深绿底上看得清。

色板集中在 `app/src/index.css` 的 `@theme`：`--color-ink / ink2 / panel / panel2 /
line / line2 / fg / dim / faint` 是「画布 < 侧栏 < 卡片 < 抽屉」的层次。
阶段色、立场色在 `app/src/types.ts` 的 `STAGE_COLOR / STANCE_COLOR`；
系统分类色在 `features/quote/QuotePage.tsx` 的 `SYSTEM_COLOR`；浮层（外框、遮罩、关闭键）在 `lib/client.js`。
改完 `npm --prefix app run build`，面板刷新即生效。

两条容易踩的排版约定：

- 遮罩 `padding-top: 56px` 是给桌面端标题栏（最小化 / 最大化 / 关闭）让位，删了面板右上角的 AI / 导出 / 导入 会被窗口按钮压住；
- 页头用 `pr-12` 给浮层自带的右上角关闭键留位置，别再改回 `px-5`。

**深底主题的硬约定**：所有「提亮一层」的叠加必须写 `bg-fg/x`（白在深绿上就是提亮），
不要写死 `bg-white/x` 之外的米色系；字数号 12–14.5px（`text-[12px]` 起）。
新增颜色一律先进 `@theme` 或 `types.ts` 的色板，不要散落在组件里写 hex。

> 历史：先在深棕底上做过奶油白字（小字糊）→ 2026-11-25 改亮土黄底 + 深墨字（12:1）→
> 2026-11-28 按用户要求改为深绿底 + 白字（9.6:1），配色方案以本节为准。

## 单文件 HTML 版（双击即开 / 直接发给别人）

一份 HTML 里内联了全部 CSS 和 JS，不依赖服务器、不依赖 DSH，双击就能用：

```bash
npm --prefix app run build:html
# 产物：上一级目录的 校园销售工作台.html（约 360 KB）
```

- **分享方式**：把那个 `.html` 文件直接发给对方（微信 / 邮件 / 网盘都行），对方双击用浏览器打开即可。
- **数据各自独立**：数据存在各人自己的浏览器 localStorage 里，互不可见；要搬数据用面板里的「导出 JSON / 导入」。
- **不含 AI 助手**（按用户要求暂停）：`--mode file` 会把 `__WB_NO_AI__` 注入成 true，
  `App.tsx` 依据它不渲染 AI 按钮，连面板代码都会被 tree-shake 掉。
  恢复 AI：去掉 `build:html` 里的 `--mode file` 重新构建即可（那块代码没删，直连 Key 的模式也已就绪）。
- **手机微信打不开 `.html` 附件**：要让朋友在手机上看，得部署成在线链接，别发文件。

实现：`scripts/inline-html.mjs` 把 `dist-html/index.html` 里的 `<link>` / `<script src>` 换成内联块，
并对 `</script>`、`</style>` 做转义，避免 HTML 提前截断。

## 目录

```
dsh-plugin-workbench/
├─ lib/
│  ├─ index.js        宿主：静态托管 + /dsh-workbench/api/{health,chat}
│  ├─ client.js       浏览器：侧栏入口 + 整屏 iframe 浮层
│  └─ web/            前端构建产物（npm --prefix app run build 生成）
├─ app/               前端源码（Vite + React + TS + Tailwind）
├─ dist-html/         单文件版构建中间产物（build:html 生成，已 gitignore）
├─ scripts/inline-html.mjs 把 dist-html 压成一个 HTML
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

## 改完怎么看效果

**前端改动重新构建后，刷新面板就生效，不用重启 DSH** —— 面板关掉时 iframe 即销毁，
重开时重建并重新加载 `lib/web`，等于一次强制刷新。

| 场景 | 怎么做 |
|---|---|
| 刚跑完 `npm --prefix app run build` | 按 `Esc` 关掉面板 → 再点左侧栏「工作台」（或直接刷新面板） |
| 想边改边看 | `npm --prefix app run dev`，保存即热更新，不用手动构建 |
| 没装 DSH / 只想验宿主 | `node scripts/dev-host.mjs` → 开 `http://127.0.0.1:5199/dsh-workbench/` |
| 看到的还是旧样式 | `Ctrl+Shift+R` 强刷；仍不生效再退出重开 DSH（iframe 缓存咬住才需要） |

> **改了 `lib/client.js` 或 `lib/index.js`，光刷新不够**：这两个跑在宿主 / 渲染进程里，
> 早已加载进内存，必须**重启 DSH Desktop** 才会重新加载。改完先跑 `node scripts/preflight.mjs`。
> 只有 `lib/web`（iframe 里的前端）可以靠刷新生效。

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

端口说明：GUI 端口每次启动可能不同，dev 代理的 target **以 `app/vite.config.ts`
里的 `proxy.target` 为准**（当前写的是 `127.0.0.1:7103`），换了端口就改那一处，
不要在别处记端口号。

## 开发

```bash
npm --prefix app run dev      # 5179→5180 端口，前端热更新；AI 接口按 vite.config.ts 的 proxy 转发
node scripts/dev-host.mjs     # 单独验宿主：http://127.0.0.1:5199/dsh-workbench/
node scripts/dev-host.mjs --mock-ai   # 用假流验 SSE 转发
npm --prefix app run build    # 产出 lib/web
npm --prefix app test         # 报价/漏斗纯函数用例
```

改完怎么让它生效，见上面《改完怎么看效果》：`lib/web` 刷新面板即可，`lib/client.js` / `lib/index.js` 要重启 DSH。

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
