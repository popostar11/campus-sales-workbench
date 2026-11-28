/**
 * 本地跑宿主半边，不启动 DSH。
 *
 *   node scripts/dev-host.mjs             # 端口 5199，AI 用真实凭据（本机没有就返回 503）
 *   node scripts/dev-host.mjs --mock-ai   # 用假的 DeepSeek 流，专门验 SSE 转发
 *
 * 只用于开发自检：把 ctx 里用到的 webServer / credentials / logger 用最小实现补上。
 */

import http from 'node:http';
import { apply } from '../lib/index.js';

const PORT = Number(process.env.WORKBENCH_DEV_PORT ?? 5199);
const MOCK = process.argv.includes('--mock-ai');

if (MOCK) {
	globalThis.fetch = async () => {
		const body = new ReadableStream({
			start(controller) {
				const enc = new TextEncoder();
				const parts = ['这', '周', '先', '盯', '江州理工'];
				for (const p of parts) {
					controller.enqueue(
						enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`)
					);
				}
				controller.enqueue(enc.encode('data: [DONE]\n\n'));
				controller.close();
			}
		});
		return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
	};
}

/** 收集 apply() 注册的路由。 */
const routes = [];

const ctx = {
	effect(fn) {
		fn();
	},
	get(name) {
		if (name !== 'credentials') return undefined;
		return {
			async resolve() {
				return MOCK ? { value: 'sk-mock' } : undefined;
			}
		};
	},
	logger: {
		warn: (...args) => console.error('[warn]', ...args)
	},
	webServer: {
		register(route) {
			routes.push(route);
		}
	}
};

apply(ctx, {});

const server = http.createServer((req, res) => {
	const route = routes.find((r) => (req.url ?? '').startsWith(r.path));
	if (route === undefined) {
		res.writeHead(404, { 'content-type': 'text/plain' });
		res.end('no route');
		return;
	}
	route.handler(req, res);
});

server.listen(PORT, '127.0.0.1', () => {
	console.log(`workbench dev host: http://127.0.0.1:${PORT}/dsh-workbench/ (mock-ai=${MOCK})`);
});
