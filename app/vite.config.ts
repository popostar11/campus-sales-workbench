import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// 两种产物共用一个源码树：
// - 默认（mode=production）→ DSH 插件面板，宿主把 lib/web 挂在 /dsh-workbench/ 下；
// - mode=file            → 单文件 HTML（双击即开、发给朋友），base 走 ./，且停用 AI。
export default defineConfig(({ mode }) => {
  const singleFile = mode === 'file';
  return {
    base: '/dsh-workbench/',
    define: {
      __WB_NO_AI__: JSON.stringify(singleFile),
    },
    plugins: [react(), tailwindcss()],
    build: {
      outDir: '../lib/web',
      emptyOutDir: true,
    },
    server: {
      port: 5180,
      strictPort: true,
      host: '127.0.0.1',
      // 本地起 dev 时也能用宿主提供的 AI 接口。
      // 注意：GUI 端口每次启动可能变（本次 7103），换端口就改这里的 target。
      proxy: {
        '/dsh-workbench/api': {
          target: 'http://127.0.0.1:7103',
          changeOrigin: true,
        },
      },
    },
  };
});
