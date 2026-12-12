@echo off
chcp 65001 >nul
echo ========================================================================
echo   CHS-DRG 支付管理与 AI 智能监管运营协同一体化平台 V2.0
echo ========================================================================
cd /d "%~dp0..\frontend"
if not exist node_modules (
  echo [1/4] 正在安装前端依赖...
  call npm install
)
echo [2/4] 正在构建前端生产包...
call npm run build

cd /d "%~dp0..\backend"
if not exist node_modules (
  echo [3/4] 正在安装后端依赖...
  call npm install
)
echo [4/4] 正在编译并启动一体化平台（http://127.0.0.1:9019/index）...
call npm run build
node dist/index.js
pause
