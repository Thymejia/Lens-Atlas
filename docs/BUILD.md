# 从源码构建

Lens Atlas 的构建分两层：**Web 源码**（单文件 HTML，零构建）和 **Android APK**（原生壳 + WebView）。

---

## 一、Web 源码：直接用

主程序 `app/Lens-Atlas.html` 是完整单文件，无需任何构建：

```bash
# 方式 1：浏览器直接打开
open app/Lens-Atlas.html        # macOS
xdg-open app/Lens-Atlas.html    # Linux

# 方式 2：本地起服务（如需测试 fetch 更新）
cd app && python3 -m http.server 8080
# 浏览器访问 http://localhost:8080/Lens-Atlas.html
```

所有数据内嵌，无网络也能跑。

---

## 二、Android APK 构建

### 2.1 前置依赖

- Android SDK（build-tools 34.0.0、platform android-34）
- JDK 8+（`javac` / `d8`）
- `aapt2` / `zipalign` / `apksigner`
- 一个 Android 签名密钥（`.jks`）

设置环境变量：

```bash
export ANDROID_HOME=/opt/android-sdk
export ANDROID_SDK_ROOT=$ANDROID_HOME
```

### 2.2 准备 assets

把主程序塞进原生壳的资源目录：

```bash
cp app/Lens-Atlas.html android/tools/assets/index.html
```

### 2.3 构建步骤

进入 `android/tools/` 执行（或参考项目里的 `build.sh`）：

```bash
cd android/tools
BT=$ANDROID_HOME/build-tools/34.0.0
AJAR=$ANDROID_HOME/platforms/android-34/android.jar

# 1. 编译资源
$BT/aapt2 compile --dir res -o build/res.zip

# 2. 链接资源 + manifest + assets
$BT/aapt2 link -o build/base.apk -I "$AJAR" \
  --manifest AndroidManifest.xml -R build/res.zip --auto-add-overlay \
  --java build/gen --min-sdk-version 24 --target-sdk-version 34 \
  -A assets --version-code 10003 --version-name 1.0.03

# 3. 编译 Java
javac -source 8 -target 8 -bootclasspath "$AJAR" \
  -d build/classes build/gen/com/lensatlas/app/R.java \
  src/com/lensatlas/app/MainActivity.java

# 4. d8 生成 dex
$BT/d8 --lib "$AJAR" --output build/dex build/classes/com/lensatlas/app/*.class

# 5. 塞 dex 进 apk
cd build && cp base.apk unsigned.apk && zip -q -j unsigned.apk dex/classes.dex && cd ..

# 6. 对齐 + 签名
$BT/zipalign -f 4 build/unsigned.apk build/aligned.apk
$BT/apksigner sign --ks your-key.jks --ks-pass pass:YOUR_PASS \
  --key-pass pass:YOUR_PASS --v1-signing-enabled true --v2-signing-enabled true \
  --out LensAtlas-1.0.03.apk build/aligned.apk

# 7. 验证
$BT/apksigner verify --verbose LensAtlas-1.0.03.apk
```

> **签名密钥不进仓库**。请用你自己的密钥替换 `your-key.jks`；发布版请妥善保管 keystore。

### 2.4 验证要点

构建完成后建议核对：

- `aapt dump badging` 确认包名、版本、minSdk
- `apksigner verify` 确认 v1/v2 签名有效
- 校验 APK 内 `assets/index.html` 的 MD5 与 `app/Lens-Atlas.html` 一致
- 安装到设备跑一遍 OOBE 与核心流程

---

## 三、演示稿与素材再生成

`tools/media/` 下保留了录制与截图脚本：

- `record_deck.js`：CDP 逐帧录制演示稿视频
- `verify_scroll.py`：滚动曲线离线校验
- `shoot*.js`：App 真实界面截图

这些脚本依赖 Playwright（`NODE_PATH=$(npm root -g)` 运行），仅用于再生成素材，不影响 App 本体。

---

## 四、远程推送端

`tools/mqtt-push/` 是发布端工具：

```bash
pip3 install paho-mqtt
cd tools/mqtt-push
python3 push.py status              # 查看通道状态
python3 push.py publish announcement # 发布公告
```

详见 [MQTT 使用说明](../tools/mqtt-push/使用说明.md)。
