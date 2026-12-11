# Android 原生壳

这个目录包含把 Web 主程序打包成 APK 所需的原生层代码。

## 文件

| 文件 | 作用 |
| :--- | :--- |
| `AndroidManifest.xml` | 清单：包名 `com.lensatlas.app`、versionCode 10002、versionName 1.0.02、minSdk 24 / targetSdk 34 |
| `MainActivity.java` | WebView Activity：加载 assets、外链跳浏览器、返回键、文件选择 |
| `build.sh` | 手动构建脚本（aapt2 → javac → d8 → zipalign → apksigner） |

## MainActivity 做了什么

1. **加载本地 HTML**：`file:///android_asset/index.html`，即 `app/Lens-Atlas.html` 的副本。
2. **外链跳浏览器**：覆写 `shouldOverrideUrlLoading`，用 `ACTION_VIEW` 打开非本地 URL。这修掉了一个真 bug——原生壳原来无条件 `return true`，导致所有链接在 WebView 内部打开、返回栈混乱。
3. **返回键**：系统返回键映射为 WebView 后退，没有历史时退出。
4. **文件选择**：`onShowFileChooser` 支持 App 内的 JSON 导入/导出。

## 构建

见 [`docs/BUILD.md`](../docs/BUILD.md)。签名密钥不进仓库，请用自己的 keystore。
