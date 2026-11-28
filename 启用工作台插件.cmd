@echo off
chcp 65001 >nul
setlocal
set "HERE=%~dp0"
echo ============================================
echo   启用「校园集成销售工作台」插件
echo ============================================
echo.

node "%HERE%scripts\toggle.mjs" on
if errorlevel 1 (
  echo 自带 node 不可用，改用 DSH 运行时里的 node...
  "C:\Users\ASUS\AppData\Local\Programs\DeepSeek Harness\resources\runtime\bin\node.exe" "%HERE%scripts\toggle.mjs" on
)

echo.
echo 自检：
node "%HERE%scripts\preflight.mjs"
echo.
echo 重启 DSH 后，左侧栏「新会话」和「插件」之间会出现「工作台」。
echo.
pause
