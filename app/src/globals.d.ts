/**
 * 构建期注入的常量（由 vite.config.ts 的 `define` 替换）。
 * `__WB_NO_AI__` 为 true 时产物里不含 AI 助手入口 —— 单文件 HTML 版就是这条路径，
 * 因为它没有宿主、也不该逼使用者填 Key。
 */
declare const __WB_NO_AI__: boolean;
