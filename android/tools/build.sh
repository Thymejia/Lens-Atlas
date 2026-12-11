#!/bin/bash
set -e
# ⚠️ 兼容性警示（见 docs/APK兼容性修复说明.md）：
# targetSdk>=30 时 resources.arsc 必须「未压缩(Stored) + 4字节对齐」，否则小米 -124 / 全厂商拒装。
# 下方 from-scratch 流程的 [5] zip 追加 dex 步骤可能重压缩 arsc；发布前务必用 unzip -lv 确认
# resources.arsc 的 Method 为 Stored，并用 zipalign -c -v 4 验证对齐。
# 已验证可靠的重建流程：apktool b（apktool.yml 的 doNotCompress 含 resources.arsc）
#   -> zipalign -f -p 4 -> apksigner v1+v2+v3（原 keystore，证书指纹不变）。
export ANDROID_HOME=/opt/android-sdk
export ANDROID_SDK_ROOT=/opt/android-sdk
BT=$ANDROID_HOME/build-tools/34.0.0
AJAR=$ANDROID_HOME/platforms/android-34/android.jar
BASE=$(pwd)
cd "$BASE"

echo "[1] aapt2 compile resources"
rm -rf build && mkdir -p build/res build/classes build/dex
$BT/aapt2 compile --dir res -o build/res.zip

echo "[2] aapt2 link (assets + manifest)"
$BT/aapt2 link -o build/base.apk \
  -I "$AJAR" \
  --manifest AndroidManifest.xml \
  -R build/res.zip --auto-add-overlay \
  --java build/gen \
  --min-sdk-version 24 \
  --target-sdk-version 34 \
  -A assets \
  --version-code 10003 --version-name 1.0.03

echo "[3] javac"
mkdir -p build/classes
javac -source 8 -target 8 -bootclasspath "$AJAR" \
  -d build/classes \
  build/gen/com/lensatlas/app/R.java \
  src/com/lensatlas/app/MainActivity.java 2>&1 | grep -v "bootstrap class path" || true

echo "[4] d8 -> classes.dex"
$BT/d8 --lib "$AJAR" --output build/dex build/classes/com/lensatlas/app/*.class

echo "[5] 塞 dex 进 APK"
cd build
cp base.apk unsigned.apk
zip -q -j unsigned.apk dex/classes.dex
cd "$BASE"

echo "[6] zipalign"
$BT/zipalign -f 4 build/unsigned.apk build/aligned.apk

echo "[7] apksigner 签名"
$BT/apksigner sign --ks lensatlas.jks --ks-pass pass:lensatlas123 \
  --key-pass pass:lensatlas123 --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --min-sdk-version 24 --out "$BASE/LensAtlas-1.0.03.apk" build/aligned.apk

echo "[8] 验证签名"
$BT/apksigner verify --verbose "$BASE/LensAtlas-1.0.03.apk" | head -20

echo "=== DONE ==="
ls -la "$BASE/LensAtlas-1.0.03.apk"
