# 星穹对决 · 安卓标准版

应用 ID 为 `app.starduel.classroom`，应用版本取自根目录 `package.json`。安装下限为 Android 8.0，目标 API 36。设备需要可用的系统 WebView，支持 `HTMLDialogElement`、`structuredClone` 和 CSS 容器查询单位。若应用提示组件过旧，先更新系统 WebView。

## 从源码构建

准备 Node.js 20+、Python 3.11+、JDK 17、Android SDK Platform 36 和 Build Tools 36.0.0。设置 `JAVA_HOME` 与 `ANDROID_HOME`。工具就绪后可离线构建，无需 Gradle。请从仓库根目录执行。

1. 在仓库外保管发行签名。通用构建读取 `STAR_ANDROID_KEYSTORE`、`STAR_ANDROID_STORE_PASS`，密钥别名由 `STAR_ANDROID_ALIAS` 指定，默认 `starduel`。签名库和密钥使用相同口令。不要把签名文件、口令或学生资料放到项目或成品中。
2. 运行 `npm run android`。已配置 Windows 当前用户签名的电脑也可以运行 `./scripts/android-local.ps1`，从本机用户目录下的 `.android/star-duel-constellation` 读取既有 `star-duel.p12` 和用户保护的 `store-pass.dpapi`。脚本不会生成或替换签名。两种方式都可用 `--out` 指定 APK 路径，默认写入 `release/`。
3. 运行 `npm test`。需要检查 WebView 时单独构建 `python scripts/android.py --inspect`，应用 ID 带 `.preview`，本机数据与正式版分开。请只发正常构建的 APK。后续覆盖升级沿用原签名和应用 ID，并递增版本号。

## 运行与数据

- 单一 Activity 内加载游戏、班级管理、题库和备课室。原生层只读取 APK 中的 `index.html` 及清单匹配的图片和音频。正式包不声明联网、相机、麦克风或读写整个存储设备的权限。
- 游戏沿用本机存储和 IndexedDB。系统选择器为每次导入或导出指定文件。学生个人衣橱另做逐班私人备份。应用启动密码不会写入导出的网页。
- 首次使用时，WebView 报告内存不超过 2 GB 或逻辑处理器不超过 4 个的设备默认轻量动效。老师可在游戏内修改，后续启动读取已保存的选择。系统标记为低内存或可用物理内存总量不超过 3 GiB 的设备，WebView 采用软件绘制，以减少首屏等待时间。
- 构建时生成站点资源和标准单文件预览。图片和音频只存一份。`lesson.json` 描述如何把这些资源写回标准 HTML，构建会对照离线预览校验哈希。导出 HTML 时只传输本次选定的课件内容，安卓后台线程从安装包流式写入其余素材。
- 签名前核对素材哈希和标准版入口。签名后检查文件对齐、签名、应用 ID、版本、权限、调试状态、ZIP 完整性和资源列表。正式设备验收请另测横屏触控、声音、系统文件选择器、后台暂停和覆盖升级。
