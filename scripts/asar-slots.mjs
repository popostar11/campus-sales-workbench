/**
 * 从 app.asar 里扫客户端槽位名。
 *
 *   node scripts/asar-slots.mjs
 *
 * 只读 asar 头 + 少量 js，避免整包扫。
 */

import { readFileSync } from 'node:fs';

const ASAR = 'C:\\Users\\ASUS\\AppData\\Local\\Programs\\DeepSeek Harness\\resources\\app.asar';

const buf = readFileSync(ASAR);
const pickleSize = buf.readUInt32LE(4);
const headerSize = buf.readUInt32LE(8);
const header = JSON.parse(buf.subarray(16, 16 + headerSize).toString('utf8'));
const dataStart = 8 + pickleSize;

function walk(node, prefix, out) {
	for (const [name, child] of Object.entries(node.files ?? {})) {
		const path = `${prefix}/${name}`;
		if (child.files) walk(child, path, out);
		else out.push({ path, offset: Number(child.offset), size: Number(child.size) });
	}
	return out;
}

const all = walk(header, '', []);
console.log(`entries=${all.length}`);

const pkgs = new Set();
for (const e of all) {
	const m = e.path.match(/\/node_modules\/(@[^/]+\/[^/]+)\//);
	if (m) pkgs.add(m[1]);
}
console.log([...pkgs].filter((p) => p.includes('client') || p.includes('web-app') || p.includes('ui-')).join('\n'));

const targets = all.filter(
	(e) =>
		e.path.startsWith('/dsh/node_modules/@deepseek-ai/') &&
		e.path.endsWith('.js') &&
		e.size > 1000 &&
		e.size < 6_000_000 &&
		/(client|web-app|ui-)/.test(e.path)
);
console.log(`candidates=${targets.length}`);

const slotNames = new Set();
const re = /["'`]([a-z][a-z0-9-]*(?:\.[a-z0-9-]+){1,3})["'`]/g;
for (const e of targets) {
	let text;
	try {
		text = buf.subarray(dataStart + e.offset, dataStart + e.offset + e.size).toString('utf8');
	} catch {
		continue;
	}
	for (const m of text.matchAll(re)) {
		const s = m[1];
		if (s.includes('sidebar.') || s.startsWith('app.') || s.includes('composer.') || s.includes('conversation.')) slotNames.add(s);
	}
}

console.log('\n--- slot-ish strings ---');
console.log([...slotNames].sort().join('\n'));
