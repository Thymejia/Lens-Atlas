# Lens Atlas APK 兼容性修复说明（v1.0.02）

## 问题现象
全设备安装失败：小米报 `安装失败(-124) 该安装包与您的系统不兼容`，vivo/华为/鸿蒙报 `无效安装包 / 与系统不兼容`，小米还触发"病毒"提示。

## 根因（已用官方文档 + 实机错误码定位）
错误码 -124 的精确含义（Android 官方 PackageManager）：
> `Failed parse during installPackageLI: Targeting R+ (version 30 and above) requires the resources.arsc of installed APKs to be stored uncompressed and aligned on a 4-byte boundary`

即：**targetSdk ≥ 30 时，resources.arsc 必须「未压缩(Stored)」且「4 字节对齐」**。
- 旧版 v1.0.01 的 resources.arsc 是 `Defl:N`（压缩状态）→ Android 11+ 全部拒绝安装。
- 之前 zipalign 显示 "succesful" 是假象：它只校验对齐、不校验压缩方式。
- "病毒"提示是 MIUI 对安装失败包的安全误报，根因同上。

## 官方标准依据
- Android 15（API 35）：`INSTALL_FAILED_DEPRECATED_SDK_VERSION`，拒绝 targetSdk < 24 的包。
- Google Play 2026-08-31 起要求 targetSdk ≥ 35/36。
- 本项目锁定：minSdk 24（Android 7.0）、targetSdk 34（远超官方 24 下限）。

## 修复内容
1. 用 apktool 2.11.1 反编译的 apkpatch 目录重建，`apktool.yml` 的 `doNotCompress` 加入 `resources.arsc`。
2. `zipalign -f -p 4` 对齐。
3. `apksigner` 用原 keystore 重新签名（v2+v3），证书指纹与原版完全一致（避免"签名不同"覆盖失败）。
4. 版本号提升 1.0.01 → 1.0.02（versionCode 10001 → 10002），规避残留旧包冲突。

## 验证证据（全部通过）
| 检查项 | 要求 | 结果 |
| :--- | :--- | :--- |
| resources.arsc | Stored 未压缩 | ✅ Stored |
| 4 字节对齐 | OK | ✅ Verification succesful |
| targetSdk | ≥24 | ✅ 34 |
| minSdk | ≥24 | ✅ 24 |
| 签名 | v2+ | ✅ v2 + v3 |
| 证书指纹 | 与原版一致 | ✅ SHA-256 完全相同 |
| 内容 | assets 26 个 / 主程序 7667714 字节 | ✅ 完整 |

## 交付物
- `/workspace/LensAtlas-1.0.02.apk` —— 修复版（请用它替换所有旧链接）
- `/workspace/LensAtlas-1.0.01-旧版-不兼容.apk` —— 旧版留档对照

## 待办：更新 GitHub Release
需要提供有 repo 权限的 PAT（上次的已删除），执行：
  1. 用新 APK 更新 v1.0.02 Release（或新建）
  2. 删除/标记旧的 v1.0.01 资产为不兼容
  3. 更新项目页下载链接为 v1.0.02

## 补充：v1.0.02 二次校验发现的版本号遗漏（2026-12-11）
- 现象：首版交付的 `LensAtlas-1.0.02.apk` 文件名是 1.0.02，但包内二进制 manifest 仍是 `versionCode=10001 / versionName=1.0.01`。
- 根因：改 `apktool.yml` 的 versionInfo 后重建出 `final-aligned.apk`（10002）却**忘记重新签名**；交付的仍是改版本号之前签的包（源于 rebuild2-aligned，10001）。
- 风险：版本号未升会导致覆盖安装被系统当成降级而失败，正是用户反复遇到的"版本问题"之一。
- 修复：用 `final-aligned.apk`（10002/1.0.02）重新签名，替换工作区与 GitHub Release 资产。
- 验证：包内版本 10002/1.0.02 ✓、arsc compress_type=0(STORED) ✓、zipalign succesful ✓、v2+v3 ✓、证书 SHA-256 与旧版一致(dc57a74a...) ✓、下载件 MD5=ffc35c00... 与本地一致 ✓。
- 经验：**文件名版本号 ≠ 包内版本号**。重打包后必须用 `aapt2 dump badging` 读二进制 manifest 权威值，不能只看文件名或 apktool.yml。
