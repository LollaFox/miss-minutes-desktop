# Miss Minutes Desktop

An animated desktop clock that reads case files while Codex works. Made for macOS and Windows, with a Chinese interface and an optional local task monitor.

一只会翻档案、喝茶，偶尔忘记自己是谁的桌面时钟。

[下载桌宠](https://github.com/kOsLiiN/miss-minutes-desktop/releases/latest) · [构建与测试](BUILD.md) · [任务检测](bridge/README.md) · [许可范围](NOTICE.md)

<p align="center"><img src="assets/demo.gif" width="520" alt="掩笑、翻页、批注与黑白像素故障的同步预览"></p>

## 选择版本

| 平台 | v1.0.0 下载 | 启动方式 |
| --- | --- | --- |
| macOS 13+，Apple 芯片与 Intel | [Universal](https://github.com/kOsLiiN/miss-minutes-desktop/releases/download/v1.0.0/Miss-Minutes-1.0.0-macOS-Universal.zip) | 解压后打开 Miss Minutes.app |
| Windows 10 / 11，64 位 | [x64](https://github.com/kOsLiiN/miss-minutes-desktop/releases/download/v1.0.0/Miss-Minutes-1.0.0-Windows-x64.zip) | 完整解压后运行 Miss Minutes.exe |
| Windows 10，32 位 | [x86 / IA-32](https://github.com/kOsLiiN/miss-minutes-desktop/releases/download/v1.0.0/Miss-Minutes-1.0.0-Windows-x86.zip) | 完整解压，保留旁边的文件与目录 |
| 只想试试动作 | [离线放映室](https://github.com/kOsLiiN/miss-minutes-desktop/releases/download/v1.0.0/Miss-Minutes-Studio.html) | 下载后用浏览器打开，可点播 25 个动作 |

macOS 包使用本地签名，未经 Apple 公证。Windows 为便携包，项目未使用发布者证书签名。系统可能提示来源未知。请核对 Release 上的 SHA256SUMS.txt，也可从代码构建。32 位包使用保留 IA-32 支持的 [Electron 43](https://www.electronjs.org/blog/electron-43-0)，64 位电脑建议选 x64。

### 在 Apple 芯片 Mac 上从终端启动

先将下载的 ZIP 的 SHA-256 与同一 [GitHub Release](https://github.com/kOsLiiN/miss-minutes-desktop/releases) 上的 `SHA256SUMS.txt` 核对。解压后，在 `Miss Minutes.app` 所在目录运行以下命令。

```sh
bash start-mac.sh --allow-unnotarized
```

该选项会验证应用包的本地签名，并移除该应用包的下载隔离属性。应用在终端前台运行，按 `Ctrl+C` 可退出。之后可直接运行 `bash start-mac.sh`。

如果你下载的是未附带脚本的 v1.0.0，可使用本仓库的 `scripts/start-mac.sh`，并在 `--allow-unnotarized` 后传入解压得到的 `.app` 路径。也可按 [Apple 的说明](https://support.apple.com/en-hk/102445) 在「隐私与安全性」中批准该应用。

## 如何互动

- 单击触发随机表情，拖动换位置。慢慢单击三次，每次相隔约一秒，第四次会重启。
- 右键或双击打开菜单。开启鼠标穿透后，从 Mac 菜单栏小钟或 Windows 通知区域图标恢复操作。
- 「全部动作巡演」依次播放 25 个动作。「此刻时间」让角色变成一只真正走时的星空钟。
- 「闲时故障」默认约一半时间出现半脸或全脸故障。可选关闭、偶尔、约一半、频繁。重启时会短暂只剩指针，再逐步恢复像素轮廓和琥珀表盘。
- 「跟随 Codex」在工作时轮换翻页、查看照片、批注、盖印。想独立使用时，可以关闭「检测本机 Codex 任务」。

## 数据和兼容性

桌宠独立运行，无需登录或配置 API 密钥。自动联动默认开启。应用只读本机 Codex 索引中的任务元数据，绘制的档案全部是虚构图案。程序不会读取聊天正文、命令参数、工具输出、项目文件或账号凭据。应用不会上传任务记录。鼠标坐标只用于本地视线跟随、拖动和点击判断。退出即停止检测。

联动使用非公开索引结构。升级客户端、远程执行、长时间无更新或未明确记录的等待状态可能影响判断。多个本地任务可以共同影响桌宠。无法读取状态时仍可使用随机待机和手动动作。详见[实现说明](bridge/README.md)。

## Quick start

Download the ZIP for your platform from [Releases](https://github.com/kOsLiiN/miss-minutes-desktop/releases). Extract the whole archive, then run the app or EXE. Drag to move, click to interact, and right-click for controls. Recover a hidden or click-through companion from the menu bar or system tray. The optional Codex integration reads local activity metadata and can be turned off with 检测本机 Codex 任务.

## License

The software is released under the [MIT License](LICENSE). Third-party character and trademark rights are excluded. This is an unofficial fan project. See [NOTICE.md](NOTICE.md).
