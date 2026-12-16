# InstallAPK · 安装APK

将本地 APK 拖进窗口，直接安装到连接中的安卓手机、平板或模拟器。自带 ADB，使用过程无需上传 APK。

[下载与使用指南](https://remixjc.github.io/InstallAPK/) · [GitHub Releases](https://github.com/remixjc/InstallAPK/releases/latest)

## 使用

1. 下载对应平台的版本。macOS 提供 Apple Silicon、Intel 两种 DMG，Windows 10/11 提供 x64 安装程序，Linux 桌面提供 x86_64 AppImage 和 Debian / Ubuntu 的 deb 包。AppImage 需赋予执行权限，部分发行版还需要 FUSE 2。
2. 在安卓设备开发者选项开启 USB 调试，用数据线连接电脑，在设备上确认调试授权。请只授权信任的电脑、安装来源可信的 APK。Windows 可能需要设备厂商驱动，Linux 可能需要配置 USB 访问权限。
3. 拖入一个完整的 .apk 文件，或点击「选择 APK 文件」。仅一台已授权设备时立即安装，多个目标时选定后点击「开始安装」。也可以先选文件再连接设备。请留意手机端确认提示。

覆盖安装使用 adb install -r，不主动卸载应用、清除数据或强制降级。不支持 XAPK、APKS 及拆分包组合。首版没有 Apple 开发者公证或 Windows 发布者签名，系统可能提示来源未验证。可在发布页对照 SHA256SUMS.txt 验证文件。

## 开发

使用 Node.js 24、npm 和 Python 3。在目标平台依次运行以下命令。

```sh
npm ci
npm run prepare:adb
npm test
npm start
```

- npm run smoke 运行 Electron 窗口测试。npm run build 生成当前平台的安装包到 dist 目录。
- 构建脚本从 Google 下载 [Platform-Tools](https://developer.android.com/tools/releases/platform-tools) 37.0.3，校验 SHA-256 后只打包 ADB、其 Windows 依赖和原始 NOTICE.txt。第三方组件的许可证随安装包分发。
- 更新 package.json 和锁文件中的版本并推送对应的 vX.Y.Z 标签，GitHub Actions 会在各原生平台构建，全部成功后统一发布安装包和校验文件。main 分支的站点更新自动部署至 GitHub Pages。
- [设计规范](docs/design-spec.md)
