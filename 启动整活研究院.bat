@echo off
chcp 65001 >nul
echo.
echo  ╔══════════════════════════════════════════╗
echo  ║    整活研究院 - 启动脚本              ║
echo  ╚══════════════════════════════════════════╝
echo.
echo 正在配置环境变量...
set NODE_PATH=C:\Program Files\Adobe\Adobe Creative Cloud Experience\libs

echo.
echo 启动后端服务（端口 3002）...
cd /d "d:\小周\创业文件夹\自动化工作流\网站2-知识问答网站\fun-qa-backend"
start "整活研究院-后端服务" "%NODE_PATH%\node.exe" src/index.js

timeout /t 2 /nobreak >nul

echo.
echo 启动前端服务（端口 5174）...
cd /d "d:\小周\创业文件夹\自动化工作流\网站2-知识问答网站\fun-qa-frontend"
start "整活研究院-前端服务" "%NODE_PATH%\node.exe" "node_modules\vite\bin\vite.js"

echo.
echo ════════════════════════════════════════
echo.
echo  ✅ 服务启动完成！
echo.
echo  📍 后端地址: http://localhost:3002
echo  📍 前端地址: http://localhost:5174
echo.
echo  💡 提示：两个服务已在后台运行
echo  💡 按任意键关闭此窗口...
echo.
echo ════════════════════════════════════════

pause >nul
