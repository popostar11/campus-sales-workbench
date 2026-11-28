/**
 * 启动前自检：确保这个插件不会把 DSH 启动搞挂。
 *
 *   node scripts/preflight.mjs
 *
 * 三类检查：
 * 1. 两个 profile 的 package.json 能 JSON.parse（不能有 BOM —— 有 BOM 会直接
 *    让 desktop host 启动失败，这是 2026-11-01 真实踩过的坑）；
 * 2. lib/client.js 是 __ModuleLoader__ 工厂形状，能被加载器执行、能注册、能 apply，
 *    且顶层没有 ESM 语法（否则会被判「entry 未激活」，整个 app 打不开）；
 * 3. lib/index.js 语法合法、lib/web 有产物。
 */

import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const problems = [];
const ok = (msg) => console.log(`  ok   ${msg}`);
const bad = (msg) => {
	problems.push(msg);
	console.log(`  FAIL ${msg}`);
};

console.log('1) profile 清单');

for (const profile of ['desktop', 'web']) {
	const file = resolve(process.env.USERPROFILE ?? '', '.dsh', 'profiles', profile, 'package.json');
	if (!existsSync(file)) continue;
	const bytes = readFileSync(file);
	if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
		bad(`${profile}/package.json 带 UTF-8 BOM，desktop host 会启动失败`);
		continue;
	}
	try {
		const json = JSON.parse(bytes.toString('utf8'));
		const inBundles = (json.dsh?.profile?.bundles ?? []).includes('dsh-plugin-workbench');
		const inDeps = Boolean(json.dependencies?.['dsh-plugin-workbench']);
		if (!inBundles) bad(`${profile}: dsh.profile.bundles 里没有 dsh-plugin-workbench`);
		if (!inDeps) bad(`${profile}: dependencies 里没有 dsh-plugin-workbench`);
		if (inBundles && inDeps) ok(`${profile}: 清单正常`);
	} catch (error) {
		bad(`${profile}/package.json 不是合法 JSON：${error.message}`);
	}
}

console.log('2) 客户端半身');

const clientSrc = readFileSync(resolve(root, 'lib/client.js'), 'utf8');

if (/^\s*(import|export)\s/m.test(clientSrc.replace(/\/\*[\s\S]*?\*\//g, ''))) {
	bad('lib/client.js 顶层仍有 import/export —— 会被当普通脚本加载并报错');
}

let registered = null;
globalThis.window = {
	__ModuleLoader__: {
		load(entry) {
			registered = entry;
		}
	},
	location: { origin: 'http://127.0.0.1' },
	addEventListener() {},
	removeEventListener() {}
};
globalThis.document = {
	getElementById: () => null,
	querySelector: () => null,
	querySelectorAll: () => [],
	createElement: () => ({
		setAttribute() {},
		appendChild() {},
		append() {},
		addEventListener() {},
		remove() {},
		style: {},
		classList: { add() {}, remove() {} }
	}),
	head: { appendChild() {} },
	body: { append() {} },
	addEventListener() {},
	removeEventListener() {}
};

try {
	const mod = clientSrc;
	const fn = new Function('window', 'document', 'require', mod);
	const ReactStub = {
		createElement: () => null,
		useState: (v) => [v, () => {}],
		useEffect: () => {},
		useRef: (v) => ({ current: v }),
		useCallback: (f) => f
	};
	fn(globalThis.window, globalThis.document, (id) => (id === 'react' ? ReactStub : require(id)));

	if (registered === null) {
		bad('client.js 没有调用 window.__ModuleLoader__.load');
	} else if (registered.id !== 'dsh-plugin-workbench') {
		bad(`client.js 注册的 id 不对：${registered.id}`);
	} else {
		const exportsObj = registered.factory((id) => (id === 'react' ? ReactStub : require(id)));
		if (typeof exportsObj.apply !== 'function') bad('factory 没有导出 apply');
		else if (!Array.isArray(exportsObj.inject) || !exportsObj.inject.includes('slots')) bad('inject 里没有 slots');
		else {
			// 真跑一次 apply：槽位注册必须不抛异常
			let registeredSlot = false;
			const ctx = {
				slots: {
					inject(name, cb) {
						registeredSlot = name === 'sidebar.footer.action';
						cb();
					},
					register() {
						return () => {};
					}
				}
			};
			exportsObj.apply(ctx);
			if (!registeredSlot) bad('apply 没有往 sidebar.footer.action 注入');
			else ok('client.js 可加载、可 apply、可注入槽位');
		}
	}
} catch (error) {
	bad(`client.js 执行失败：${error.message}`);
}

console.log('3) 宿主半身与产物');
try {
	execFileSync(process.execPath, ['--check', resolve(root, 'lib/index.js')], { stdio: 'pipe' });
	ok('lib/index.js 语法合法');
} catch (error) {
	bad(`lib/index.js 语法错误：${String(error.stderr ?? error.message).slice(0, 300)}`);
}
if (!existsSync(resolve(root, 'lib/web/index.html'))) bad('lib/web/index.html 不存在，面板会是空白');
else ok('lib/web 有构建产物');

console.log('');
if (problems.length > 0) {
	console.log(`✗ 自检发现 ${problems.length} 个问题，先别重启 DSH。`);
	process.exit(1);
}
console.log('✓ 自检通过，可以重启 DSH。');
