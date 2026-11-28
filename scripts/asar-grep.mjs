/**
 * 从 app.asar 里按路径过滤、提取文本，用来查 DSH 客户端插件的槽位名。
 *
 *   node scripts/asar-grep.mjs "ui-slots" "sidebar." [maxFiles]
 */

import { readFileSync } from 'node:fs';

const ASAR = 'C:\\Users\\ASUS\\AppData\\Local\\Programs\\DeepSeek Harness\\resources\\app.asar';
const [, , pathFilter = '', contentFilter = '', maxArg = '5'] = process.argv;
const MAX = Number(maxArg);

const buf = readFileSync(ASAR);
const pickleSize = buf.readUInt32LE(4);
const headerSize = buf.readUInt32LE(8);
const headerJson = buf.subarray(16, 16 + headerSize).toString('utf8');
const header = JSON.parse(headerJson);
const dataStart = 8 + pickleSize;

/** 深度优先收集文件条目。 */
function walk(node, prefix, out) {
	for (const [name, child] of Object.entries(node.files ?? {})) {
		const path = `${prefix}/${name}`;
		if (child.files !== undefined) {
			walk(child, path, out);
		} else {
			out.push({ path, offset: child.offset, size: child.size });
		}
	}
	return out;
}

const all = walk(header, '', []);
console.log(`asar entries: ${all.length}, dataStart=${dataStart}`);

const candidates = all.filter(
	(e) => e.path.includes(pathFilter) && /\.(js|mjs|ts|cjs|json)$/.test(e.path) && e.size > 0
);
console.log(`matched path filter "${pathFilter}": ${candidates.length}`);

let printed = 0;
for (const entry of candidates) {
	const start = dataStart + Number(entry.offset);
	const text = buf.subarray(start, start + entry.size).toString('utf8');
	if (!text.includes(contentFilter)) continue;
	console.log(`\n===== ${entry.path} (${entry.size}B) =====`);
	const idx = text.indexOf(contentFilter);
	console.log(text.slice(Math.max(0, idx - 400), idx + 700));
	printed += 1;
	if (printed >= MAX) break;
}
console.log(`\nhits printed: ${printed}`);
