import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// 这个 app 作为 DSH 插件面板运行：宿主把 lib/web 挂在 /dsh-workbench/ 下，
// 所以 base 必须带前缀，构建产物直接进插件的 lib/web。
export default defineConfig({
  base: '/dsh-workbench/',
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
});
