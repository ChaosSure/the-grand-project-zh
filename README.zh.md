# The Grand Project 中文版

这是 [The Grand Project](https://github.com/Grandmask20/the-grand-project) 的独立本地分支，基于上游 `develop` 的 `7bf91078337d0b06b7b6837b49ded9981400d9e1` 快照。它保留上游的 MIT 许可和素材署名。

## 上手

1. 安装 Python 3.11 或更新版本。Windows 首次运行 `Install (run once).bat`，成功后双击 `Start The Grand Project.bat`。macOS 和 Linux 用 `./install.sh` 和 `./start.sh`。
2. 在顶栏切换简体中文、繁體中文或 English。选择会保存在当前浏览器中。
3. 点「文件 → 导入截图」，或拖入 PNG。若要自动导入，在「图鉴 → 自动导入」选择截图文件夹。
4. 在「查找」输入 `殿堂`、`高塔`、`城塞`、`裂隙要塞`，也可继续用 `Hall`、`Tower` 等英文。
5. 在结果中定位或批量收藏。右键当前地图设置位置，再右键目标规划路线。

首次使用请解压到独立文件夹。已有图鉴可通过「打开图鉴」选择对应的 `atlas.json`。识别逻辑沿用上游，殿堂仍以同一个类型识别，不能单靠图标区分主母和长老。部分底层日志、识别诊断和上游发布说明保留英文。

## 从源码构建

在 `frontend/` 中运行 `npm ci`，再运行 `npm run build`。内含已构建网页的 ZIP 无需安装 Node.js。这个本地分支使用上游的开发版更新机制，应用内更新不会替换文件。
