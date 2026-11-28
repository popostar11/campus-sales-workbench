/**
 * 一键启用 / 停用工作台插件（改 profile 清单 + 目录联接）。
 *
 *   node scripts/toggle.mjs off     # 停用（DSH 打不开时用这个救命）
 *   node scripts/toggle.mjs on      # 启用
 *
 * 所有改动都在本机、可逆；写文件时显式去掉 BOM —— 带 BOM 的 package.json
 * 会让 desktop host 直接启动失败。
 */

import { existsSync, readFileSync, writeFileSync, rmdirSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const PLUGIN = 'dsh-plugin-workbench';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const home = process.env.USERPROFILE ?? '';
const profiles = ['desktop', 'web'];
const action = (process.argv[2] ?? '').toLowerCase();

if (action !== 'on' && action !== 'off') {
	console.log('用法：node scripts/toggle.mjs on|off');
	process.exit(1);
}

for (const profile of profiles) {
	const dir = join(home, '.dsh', 'profiles', profile);
	const manifest = join(dir, 'package.json');
	if (!existsSync(manifest)) continue;

	const json = JSON.parse(readFileSync(manifest, 'utf8').replace(/^\uFEFF/u, ''));

	if (action === 'on') {
		json.dependencies ??= {};
		json.dependencies[PLUGIN] = `link:${root}`;
		json.dsh ??= {};
		json.dsh.profile ??= {};
		json.dsh.profile.bundles ??= [];
		if (!json.dsh.profile.bundles.includes(PLUGIN)) json.dsh.profile.bundles.push(PLUGIN);

		const link = join(dir, 'node_modules', PLUGIN);
		if (!existsSync(link)) {
			try {
				execFileSync('cmd', ['/c', 'mklink', '/J', link, root], { stdio: 'pipe' });
			} catch (error) {
				console.log(`  联接失败 ${profile}: ${String(error.stdout ?? error.message).trim()}`);
			}
		}
	} else {
		if (json.dependencies !== undefined) delete json.dependencies[PLUGIN];
		if (Array.isArray(json.dsh?.profile?.bundles)) {
			json.dsh.profile.bundles = json.dsh.profile.bundles.filter((name) => name !== PLUGIN);
		}
		const link = join(dir, 'node_modules', PLUGIN);
		if (existsSync(link)) {
			try {
				// 目录联接用 rmdir 摘掉；不要用递归删除，免得跟到真实目录
				rmdirSync(link);
			} catch {
				try {
					unlinkSync(link);
				} catch {
					/* 摘不掉也无所谓：清单已经干净，应用不会加载它 */
				}
			}
		}
	}

	// 显式写无 BOM 的 UTF-8
	writeFileSync(manifest, `${JSON.stringify(json, null, 2)}\n`, { encoding: 'utf8' });
	console.log(`  ${profile}: ${action === 'on' ? '已启用' : '已停用'}`);
}

console.log(action === 'on' ? '✓ 启用完成。重启 DSH 后生效。' : '✓ 已停用。现在可以正常打开 DSH。');
