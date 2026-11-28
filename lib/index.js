/**
 * 校园集成销售工作台 —— DSH 插件的宿主（Node）半边。
 *
 * 干三件事：
 * 1. 把 `lib/web`（由 app/ 构建出来的前端）挂在 `/dsh-workbench/` 下；
 * 2. 提供 `/dsh-workbench/api/chat`，用本机凭据转发到 DeepSeek，Key 不出本机；
 * 3. 提供 `/dsh-workbench/api/health`，给前端探测「AI 能不能用」。
 *
 * 前端是同源 iframe，所以只需要相对路径，不需要 CORS。
 */

import { createReadStream, promises as fs } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const WEB_ROOT = join(HERE, 'web');

const PREFIX = '/dsh-workbench';
const API_PREFIX = `${PREFIX}/api`;

const DEFAULT_MODEL = 'deepseek-chat';
const DEFAULT_API_KEY_ENV = 'DEEPSEEK_API_KEY';
const DEFAULT_BASE_URL = 'https://api.deepseek.com';
const BASE_URL_ENV = 'DEEPSEEK_BASE_URL';
const UPSTREAM_TIMEOUT_MS = 120_000;

const MIME = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.mjs': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.webp': 'image/webp',
	'.ico': 'image/x-icon',
	'.woff': 'font/woff',
	'.woff2': 'font/woff2',
	'.txt': 'text/plain; charset=utf-8',
	'.map': 'application/json; charset=utf-8'
};

const SYSTEM_PROMPT = [
	'你是「校园集成销售工作台」的内置助手。',
	'用户在做新建高校校区的智能化硬件与信息化硬件集成销售（安防、一卡通、网络、机房、智慧教室、广播等）。',
	'你会拿到一份当前工作台的数据快照：商机（阶段/金额/胜率/竞品/下一步）、待办、报价汇总、即将到期的资料。',
	'回答要求：',
	'1) 中文，先给结论，再给依据，最后给 1-3 个具体可执行的下一步动作；',
	'2) 金额一律换算成「万元」（例：1004 万），折扣用百分比；',
	'3) 只使用快照里的数据，不要编造客户名、金额、人名；数据不足就直说缺什么；',
	'4) 涉及报价时给出算式（设备 → 折后 → 施工/服务 → 税前 → 税 → 含税 → 毛利），便于用户核对；',
	'5) 不要输出代码块和 Markdown 表格，用短句和数字列表，方便贴在微信里。'
].join('\n');

/** 当前生效配置，由 cordis.patch.yml 注入。 */
let settings = {
	model: DEFAULT_MODEL,
	apiKeyEnv: DEFAULT_API_KEY_ENV,
	baseURL: ''
};

function joinUrl(base, path) {
	return `${base.replace(/\/+$/u, '')}${path}`;
}

function resolveBaseUrl() {
	if (settings.baseURL.length > 0) return settings.baseURL;
	const ambient = process.env[BASE_URL_ENV];
	if (ambient !== undefined && ambient.length > 0) return ambient;
	return DEFAULT_BASE_URL;
}

/**
 * 取 DeepSeek API Key：优先 credentials 服务，其次进程环境变量。
 * @returns {Promise<string | undefined>}
 */
async function resolveApiKey(ctx) {
	const ref = settings.apiKeyEnv;
	try {
		const credentials = ctx.get?.('credentials');
		if (credentials !== undefined) {
			const hit = await credentials.resolve(ref);
			if (hit !== undefined && typeof hit.value === 'string' && hit.value.length > 0) return hit.value;
		}
	} catch {
		/* 凭据服务缺席就退回环境变量 */
	}
	const ambient = process.env[ref];
	return ambient !== undefined && ambient.length > 0 ? ambient : undefined;
}

function sendJson(res, status, payload) {
	if (res.headersSent) {
		res.end();
		return;
	}
	res.writeHead(status, {
		'content-type': 'application/json; charset=utf-8',
		'cache-control': 'no-store'
	});
	res.end(JSON.stringify(payload));
}

/** 读请求体，限制 2MB，防止误传大文件。 */
async function readBody(req) {
	const chunks = [];
	let size = 0;
	for await (const chunk of req) {
		size += chunk.length;
		if (size > 2 * 1024 * 1024) throw new Error('请求体过大');
		chunks.push(chunk);
	}
	return Buffer.concat(chunks).toString('utf8');
}

async function serveStatic(req, res) {
	const url = new URL(req.url ?? '/', 'http://127.0.0.1');
	let rel = decodeURIComponent(url.pathname.slice(PREFIX.length));
	if (rel.length === 0 || rel === '/') rel = '/index.html';
	if (rel.endsWith('/')) rel = `${rel}index.html`;

	const abs = resolve(WEB_ROOT, `.${rel}`);
	if (abs !== WEB_ROOT && !abs.startsWith(WEB_ROOT + sep)) {
		sendJson(res, 403, { ok: false, message: '路径非法' });
		return;
	}

	let target = abs;
	try {
		const info = await fs.stat(abs);
		if (info.isDirectory()) target = join(abs, 'index.html');
	} catch {
		/* 找不到：SPA 回退到 index.html（带扩展名的按 404 处理） */
		if (extname(rel).length > 0) {
			sendJson(res, 404, { ok: false, message: '文件不存在' });
			return;
		}
		target = join(WEB_ROOT, 'index.html');
	}

	const type = MIME[extname(target).toLowerCase()] ?? 'application/octet-stream';
	res.writeHead(200, {
		'content-type': type,
		// 前端静态资源名带 hash，可以直接长缓存；index.html 不缓存
		'cache-control': target.endsWith('index.html') ? 'no-store' : 'public, max-age=31536000, immutable'
	});
	createReadStream(target)
		.on('error', () => res.end())
		.pipe(res);
}

async function handleHealth(ctx, res) {
	const apiKey = await resolveApiKey(ctx);
	sendJson(res, 200, {
		ok: true,
		hasKey: apiKey !== undefined,
		model: settings.model,
		baseURL: resolveBaseUrl()
	});
}

async function handleChat(ctx, req, res) {
	let payload;
	try {
		payload = JSON.parse(await readBody(req));
	} catch (error) {
		sendJson(res, 400, { ok: false, message: error instanceof Error ? error.message : '请求体不是合法 JSON' });
		return;
	}

	const messages = Array.isArray(payload.messages) ? payload.messages : [];
	if (messages.length === 0) {
		sendJson(res, 400, { ok: false, message: '缺少 messages' });
		return;
	}

	const apiKey = await resolveApiKey(ctx);
	if (apiKey === undefined) {
		sendJson(res, 503, {
			ok: false,
			code: 'no-credential',
			message: `没找到 API Key（凭据 ${settings.apiKeyEnv} 未配置），AI 暂不可用`
		});
		return;
	}

	const context = typeof payload.context === 'string' ? payload.context.slice(0, 60_000) : '';
	const system = context.length > 0 ? `${SYSTEM_PROMPT}\n\n# 当前工作台数据快照\n${context}` : SYSTEM_PROMPT;

	const clean = messages
		.filter((m) => m && typeof m.content === 'string' && (m.role === 'user' || m.role === 'assistant'))
		.slice(-12)
		.map((m) => ({ role: m.role, content: m.content.slice(0, 8000) }));

	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
	res.on('close', () => controller.abort());

	let upstream;
	try {
		upstream = await fetch(joinUrl(resolveBaseUrl(), '/chat/completions'), {
			method: 'POST',
			headers: {
				authorization: `Bearer ${apiKey}`,
				'content-type': 'application/json',
				accept: 'text/event-stream'
			},
			body: JSON.stringify({
				model: typeof payload.model === 'string' && payload.model.length > 0 ? payload.model : settings.model,
				messages: [{ role: 'system', content: system }, ...clean],
				stream: true,
				temperature: 0.3
			}),
			signal: controller.signal
		});
	} catch (error) {
		clearTimeout(timer);
		sendJson(res, 502, {
			ok: false,
			code: 'network',
			message: error instanceof Error && error.name === 'AbortError' ? '请求 DeepSeek 超时' : '连不上 DeepSeek 接口'
		});
		return;
	}

	if (!upstream.ok) {
		clearTimeout(timer);
		const text = await upstream.text().catch(() => '');
		sendJson(res, upstream.status, {
			ok: false,
			code: upstream.status === 401 ? 'unauthorized' : upstream.status === 402 ? 'insufficient' : 'http',
			message: `DeepSeek 返回 ${String(upstream.status)}：${text.slice(0, 300)}`
		});
		return;
	}

	res.writeHead(200, {
		'content-type': 'text/event-stream; charset=utf-8',
		'cache-control': 'no-store',
		connection: 'keep-alive',
		'x-accel-buffering': 'no'
	});

	try {
		for await (const chunk of upstream.body) {
			if (res.writableEnded) break;
			res.write(chunk);
		}
	} catch {
		/* 上游中断：直接收尾，前端按已收到的内容渲染 */
	} finally {
		clearTimeout(timer);
		res.end();
	}
}

async function handle(ctx, req, res) {
	const url = new URL(req.url ?? '/', 'http://127.0.0.1');
	const path = url.pathname;

	try {
		if (path === `${API_PREFIX}/health`) {
			await handleHealth(ctx, res);
			return;
		}
		if (path === `${API_PREFIX}/chat` && req.method === 'POST') {
			await handleChat(ctx, req, res);
			return;
		}
		if (path === PREFIX || path.startsWith(`${PREFIX}/`)) {
			await serveStatic(req, res);
			return;
		}
		sendJson(res, 404, { ok: false, message: '未知路径' });
	} catch (error) {
		ctx.logger?.warn?.(error);
		sendJson(res, 500, { ok: false, message: error instanceof Error ? error.message : String(error) });
	}
}

export const inject = ['webServer'];

export function apply(ctx, config) {
	settings = {
		model: typeof config?.model === 'string' && config.model.length > 0 ? config.model : DEFAULT_MODEL,
		apiKeyEnv:
			typeof config?.apiKeyEnv === 'string' && config.apiKeyEnv.length > 0 ? config.apiKeyEnv : DEFAULT_API_KEY_ENV,
		baseURL: typeof config?.baseURL === 'string' ? config.baseURL : ''
	};

	ctx.effect(
		() =>
			ctx.webServer.register({
				kind: 'prefix',
				path: PREFIX,
				handler: (req, res) => {
					void handle(ctx, req, res);
				}
			}),
		'workbench: 工作台页面与 AI 接口'
	);
}
