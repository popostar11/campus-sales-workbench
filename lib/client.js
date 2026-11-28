window.__ModuleLoader__.load({
	id: "dsh-plugin-workbench",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		/**
		 * 校园集成销售工作台 —— 浏览器半边。
		 *
		 * 桌面端把这份文件当普通脚本加载，顶层不能出现 import / export，
		 * 否则会报 "Cannot use import statement outside a module"，并被算作
		 * 「entry 未激活」——那会让整个 DSH 启动失败。所以固定用
		 * window.__ModuleLoader__.load 注册工厂，react 从 require 取。
		 *
		 * 做两件事：
		 * 1. 在侧栏「新会话」与「插件」之间插一个「工作台」入口
		 *    （克隆「插件」按钮的 DOM 与样式，所以主题/折叠态跟原生一致）；
		 * 2. 点开整屏浮层，里面是同源 iframe /dsh-workbench/，样式完全隔离。
		 */
		const React = require("react");

		const ENTRY_URL = "/dsh-workbench/";
		const STYLE_ID = "dsh-workbench-style";
		const ENTRY_FLAG = "data-dshwb-entry";

		/** 四宫格图标。 */
		const ICON_GRID = "M4 4h7v7H4V4zM13 4h7v7h-7V4zM4 13h7v7H4v-7zM13 13h7v7h-7v-7z";

		const CSS = `
.dshwb-mask {
  position: fixed; inset: 0; z-index: 4000;
  display: flex; align-items: center; justify-content: center;
  background: rgba(60, 40, 15, 0.42);
  /* 上方留出桌面端标题栏（最小化/最大化/关闭）的高度，否则面板右上角的
     AI / 导出 / 导入 会被窗口按钮压住。 */
  padding: 56px 18px 18px;
}
.dshwb-panel {
  position: relative; width: 100%; height: 100%;
  max-width: 1680px; max-height: 1040px;
  border-radius: 14px; overflow: hidden;
  background: #d2b183;
  box-shadow: 0 24px 70px rgba(60, 40, 15, 0.35);
  border: 1px solid rgba(35, 22, 7, 0.18);
}
.dshwb-frame { display: block; width: 100%; height: 100%; border: 0; background: #d2b183; }
.dshwb-close {
  position: absolute; top: 8px; right: 10px; z-index: 2;
  width: 26px; height: 26px; border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
  border: 0; cursor: pointer; font-size: 17px; line-height: 1;
  color: #3a2a17; background: rgba(240, 222, 190, 0.85);
}
.dshwb-close:hover { background: rgba(236, 214, 178, 0.95); color: #231607; }
`;

		function ensureStyle() {
			if (typeof document === "undefined") return;
			if (document.getElementById(STYLE_ID) !== null) return;
			const tag = document.createElement("style");
			tag.id = STYLE_ID;
			tag.textContent = CSS;
			document.head.appendChild(tag);
		}

		/** 打开整屏浮层；重复调用只保留一个。 */
		function openWorkbench() {
			try {
				if (document.querySelector(".dshwb-mask") !== null) return;
				ensureStyle();

				const mask = document.createElement("div");
				mask.className = "dshwb-mask";

				const panel = document.createElement("div");
				panel.className = "dshwb-panel";

				const frame = document.createElement("iframe");
				frame.className = "dshwb-frame";
				frame.src = ENTRY_URL;
				frame.title = "校园集成销售工作台";
				frame.setAttribute("allow", "clipboard-write");

				const close = document.createElement("button");
				close.className = "dshwb-close";
				close.type = "button";
				close.title = "关闭（Esc）";
				close.textContent = "×";

				panel.append(frame, close);
				mask.append(panel);
				document.body.append(mask);

				const shut = () => {
					mask.remove();
					document.removeEventListener("keydown", onKey, true);
				};
				const onKey = (event) => {
					if (event.key === "Escape") shut();
				};
				document.addEventListener("keydown", onKey, true);
				close.addEventListener("click", shut);
				mask.addEventListener("click", (event) => {
					if (event.target === mask) shut();
				});
			} catch (error) {
				console.warn("[workbench] 打开面板失败", error);
			}
		}

		/** 按可见文字找按钮。 */
		function findButtonByText(text) {
			const buttons = document.querySelectorAll("button");
			for (const button of buttons) {
				if (button.textContent !== null && button.textContent.trim() === text) return button;
			}
			return undefined;
		}

		/**
		 * 把入口插到「插件」按钮前面 —— 也就是「新会话」和「插件」之间。
		 * 克隆原生按钮：样式、hover、折叠态、主题变量全都跟着走，只换图标和文字。
		 */
		function mountEntry() {
			try {
				return mountEntryUnsafe();
			} catch (error) {
				console.warn("[workbench] 挂载入口失败", error);
				return false;
			}
		}

		function mountEntryUnsafe() {
			if (document.querySelector("[" + ENTRY_FLAG + "]") !== null) return true;

			const anchor = findButtonByText("插件");
			const parent = anchor === undefined || anchor === null ? null : anchor.parentElement;

			if (parent === null) {
				// 兜底：挂到侧栏底部槽位，保证入口不消失
				const slot = document.querySelector('[data-slot="sidebar.footer.action"]');
				if (slot === null) return false;
				if (slot.querySelector("[" + ENTRY_FLAG + "]") !== null) return true;
				const fallback = document.createElement("button");
				fallback.type = "button";
				fallback.setAttribute(ENTRY_FLAG, "1");
				fallback.textContent = "工作台";
				fallback.title = "校园集成销售工作台";
				fallback.style.cssText =
					"margin:4px 8px;padding:6px 10px;border-radius:8px;border:0;cursor:pointer;" +
					"font:inherit;color:var(--dsw-alias-label-primary);background:transparent;text-align:left";
				fallback.addEventListener("click", openWorkbench);
				slot.appendChild(fallback);
				return true;
			}

			const button = anchor.cloneNode(true);
			button.setAttribute(ENTRY_FLAG, "1");
			button.type = "button";
			button.title = "校园集成销售工作台";
			button.setAttribute("aria-label", "校园集成销售工作台");

			// 文案：把最内层写着「插件」的那个元素换成「工作台」
			let renamed = false;
			for (const node of button.querySelectorAll("*")) {
				if (node.children.length === 0 && node.textContent !== null && node.textContent.trim() === "插件") {
					node.textContent = "工作台";
					renamed = true;
				}
			}
			if (!renamed) {
				// 结构变了也要能改：退一步把最后一个空元素当文字节点
				const leaves = [...button.querySelectorAll("*")].filter((node) => node.children.length === 0);
				const span = leaves.reverse().find((node) => (node.tagName ?? "").toLowerCase() === "span");
				if (span !== undefined) {
					span.textContent = "工作台";
					renamed = true;
				}
			}
			if (!renamed && button.textContent !== null && button.textContent.trim() === "插件") {
				button.textContent = "工作台";
			}

			// 图标：换成四宫格
			const path = button.querySelector("svg path");
			if (path !== null) path.setAttribute("d", ICON_GRID);

			button.addEventListener("click", openWorkbench);
			parent.insertBefore(button, anchor);
			return true;
		}

		/**
		 * 槽位组件本身不渲染任何东西，只把入口「搬」到侧栏顶部。
		 * 侧栏折叠 / 主题切换时原生按钮可能被 React 重建，所以低频自愈。
		 */
		function WorkbenchEntry() {
			React.useEffect(() => {
				let tries = 0;
				const tick = () => {
					if (mountEntry()) {
						tries = 0;
						return;
					}
					tries += 1;
					if (tries < 40) setTimeout(tick, 300);
				};
				tick();

				const timer = setInterval(() => {
					if (document.querySelector("[" + ENTRY_FLAG + "]") === null) tick();
				}, 2000);

				return () => {
					clearInterval(timer);
					const mine = document.querySelector("[" + ENTRY_FLAG + "]");
					if (mine !== null) mine.remove();
				};
			}, []);
			return null;
		}

		/**
		 * 插件入口。
		 * @param ctx - 客户端插件上下文。
		 */
		function apply(ctx) {
			try {
				ensureStyle();
				ctx.slots.inject("sidebar.footer.action", () =>
					ctx.slots.register(
						{
							name: "sidebar.footer.action",
							id: "workbench-entry",
							order: 90,
							label: () => "工作台"
						},
						WorkbenchEntry
					)
				);
			} catch (error) {
				// 任何异常都不能把 DSH 的启动拖下水
				console.warn("[workbench] 注册失败", error);
			}
		}

		const inject = ["slots"];

		exports.WorkbenchEntry = WorkbenchEntry;
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});
