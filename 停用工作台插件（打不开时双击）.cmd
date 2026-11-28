@echo off
chcp 65001 >nul
setlocal
set "HERE=%~dp0"
echo ============================================
echo   停用「校园集成销售工作台」插件
echo   用途：DSH 打不开 / 启动白屏时，双击这个文件
echo ============================================
echo.

node "%HERE%scripts\toggle.mjs" off
if errorlevel 1 (
  echo 自带 node 不可用，改用 DSH 运行时里的 node...
  "C:\Users\ASUS\AppData\Local\Programs\DeepSeek Harness\resources\runtime\bin\node.exe" "%HERE%scripts\toggle.mjs" off
)

echo.
echo 现在可以正常打开 DSH 了。
echo 想再启用：双击同目录的「启用工作台插件.cmd」
echo.
pause
