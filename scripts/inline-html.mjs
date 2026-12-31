/**
 * 把 Vite 打出来的 dist-html/ 压成**一个** HTML 文件：
 * CSS 内联进 <style>，JS 内联进 <script type="module">，外部引用清零。
 * 产物双击就能开（file://），也能直接发给别人，不依赖任何服务器。
 *
 * 用法：node scripts/inline-html.mjs [输出路径]
 * 默认输出到仓库上一级目录的「校园销售工作台.html」。
 */
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..');
const distDir = join(repoRoot, 'dist-html');
const indexPath = join(distDir, 'index.html');
const outPath = process.argv[2] ? resolve(process.argv[2]) : resolve(repoRoot, '..', '校园销售工作台.html');

if (!existsSync(indexPath)) {
  console.error(`找不到 ${indexPath}，先跑 vite build --base=./ --outDir=../dist-html`);
  process.exit(1);
}

let html = readFileSync(indexPath, 'utf8');
const readAsset = (href) => {
  const rel = href.replace(/^\.?\//, '');
  const file = join(distDir, rel);
  if (!existsSync(file)) throw new Error(`引用了不存在的产物：${href}`);
  return readFileSync(file, 'utf8');
};

// 1) 样式表内联
let cssCount = 0;
html = html.replace(/<link[^>]*rel="stylesheet"[^>]*>/g, (tag) => {
  const href = /href="([^"]+)"/.exec(tag)?.[1];
  if (!href) return tag;
  cssCount += 1;
  const css = readAsset(href).replace(/<\/style/gi, '<\\/style');
  return `<style>\n${css}\n</style>`;
});

// 2) 脚本内联（Vite 只有一个 chunk，直接整段塞进去）
let jsCount = 0;
html = html.replace(/<script[^>]*src="([^"]+)"[^>]*><\/script>/g, (_tag, src) => {
  jsCount += 1;
  // 内容里的 </script> 必须转义，否则 HTML 解析会提前截断
  const js = readAsset(src).replace(/<\/script/gi, '<\\/script');
  return `<script type="module">\n${js}\n</script>`;
});

// 3) modulepreload 之类的预加载提示全部去掉（文件已经内联，留着只会 404）
html = html.replace(/<link[^>]*rel="modulepreload"[^>]*>/g, '');

if (jsCount === 0) {
  console.error('没内联到任何脚本，构建产物结构和预期不符，停止输出');
  process.exit(1);
}

writeFileSync(outPath, html, 'utf8');
const kb = (statSync(outPath).size / 1024).toFixed(0);
console.log(`✓ 单文件已生成：${outPath}`);
console.log(`  内联 CSS ${cssCount} 个、JS ${jsCount} 个，共 ${kb} KB`);
