# 构建与测试

在仓库根目录操作。发布包内已包含运行时所需文件。检出源码后可以直接使用已提交的 web/index.html 和图标。修改 art 目录后，请使用 Node.js 24 重新生成页面。

```sh
node assemble.cjs
node showcase/gallery.cjs
```

第一个命令写入 web/index.html。第二个命令生成可单独运行的 dist/Miss-Minutes-Studio.html。

## macOS

安装 Xcode 命令行工具后执行以下命令。Swift、AppKit 和 WebKit 来自系统工具链。

```sh
bash scripts/macos.sh
bash scripts/package-mac.sh
bash bridge/Tests/check.sh
```

可执行应用位于 build/Miss Minutes.app，压缩包在 dist。构建脚本分别编译 arm64 和 x86_64，合并后执行本地签名。可在图形会话中测试真实窗口。

在 Apple 芯片 Mac 上，可从仓库根目录构建并启动应用。本地构建使用临时签名，无需 Apple Developer ID。

```sh
bash scripts/macos.sh && bash scripts/start-mac.sh "build/Miss Minutes.app"
```

已有应用时，只需运行启动脚本，并传入应用路径。

```sh
bash scripts/start-mac.sh "build/Miss Minutes.app"
```

对于从 GitHub Release 下载的应用，核对 ZIP 的 SHA-256 后，可用 `--allow-unnotarized` 处理首次启动。参见 [Apple 芯片启动说明](README.md#在-apple-芯片-mac-上从终端启动)。

```sh
"build/Miss Minutes.app/Contents/MacOS/MissMinutes" --self-test "$PWD/build/frame.png" --mode auto --status work --delay 1.8
```

## Windows

Python 3.10+ 标准库即可在 macOS、Linux 或 Windows 上打包。脚本从 Electron 官方 GitHub Releases 下载指定运行时并验证 SHA-256，再检查可执行文件的 PE 架构、许可证和归档完整性。离线打包可用 --cache 指向存放官方 ZIP 的目录。

```sh
python3 scripts/windows.py x86
python3 scripts/windows.py x64
```

在 Windows 上可以把 python3 换成 py -3。解压 dist 中的 ZIP 后，在含 EXE 的文件夹执行以下 PowerShell 命令。正常结束时退出码为 0。

```powershell
$p = Start-Process '.\Miss Minutes.exe' -ArgumentList '--self-test' -Wait -PassThru
$p.ExitCode
```

## 动画与任务状态

```sh
npm install --no-audit --no-fund
npm test
```

开发依赖 @napi-rs/canvas 用于无界面渲染测试。任务检测测试创建临时模拟库。macOS 仅在明确给测试脚本传递 --live 时才会额外读取本机任务状态。

| 文件 | 职责 |
| --- | --- |
| art/clock.js、art/body.js | 表盘、眉眼、口型和手套 |
| art/effects.js、art/tea.js、art/folio.js | 故障、星盘、茶具和档案 |
| art/motion.js、art/runtime.js、art/composite.js | 动作曲线、状态切换和绘制顺序 |
| native/main.swift、windows/main.cjs | 透明窗、菜单、指针交互和偏好设置 |
| bridge/StudioMonitor.swift、windows/monitor.cjs | 本地任务状态映射 |

重做图标可执行 node test/icon.cjs 和 python3 test/icns.py，再将 MissMinutes.iconset/icon_256x256.png 复制为 assets/icon.png。发布前请分别检查真实桌面的托盘、鼠标穿透、多屏拖放、缩放和自动联动。
