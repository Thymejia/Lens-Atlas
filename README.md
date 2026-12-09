<div align="center">

# Lens Atlas · 器材图鉴与选镜助手

**一句话：把「我该买什么器材」这件事，从刷一百篇测评，变成回答几个问题。**

一个完全离线、不联网、不收集隐私的 Android 应用。内置 **2852 台机身 / 1388 支镜头 / 4856 件配件** 的真实图鉴，本地硬筛 + AI 精排给出可解释的推荐，还能查六维评分、镜头清单、二手参考价与逐项对比。

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Android%206.0%2B-green.svg)](https://www.android.com)
[![Version](https://img.shields.io/badge/version-1.0.01-orange.svg)](https://github.com/Thymejia/Lens-Atlas/releases/latest)

[**下载 APK**](https://github.com/Thymejia/Lens-Atlas/releases/latest) · [**项目主页**](https://thymejia.github.io/Lens-Atlas/) · [**技术解析**](docs/TECHNICAL.md) · [**构建指南**](docs/BUILD.md)

</div>

---

## 它解决什么问题

买器材最容易卡在三件事上：

1. **信息散**——参数在官网，口碑在论坛，价格在二手平台，卡口兼容要翻说明书。
2. **推荐不可信**——很多「排行榜」不告诉你为什么适合你，只告诉你它排第一。
3. **选择困难**——预算、题材、画幅、重量、视频需求互相打架，越查越纠结。

Lens Atlas 的做法是：把这些约束变成**几个可回答的问题**，然后在本地图鉴上做硬筛，再让模型在剩下的候选里排序并写出理由。所有计算在本机完成，**飞行模式下也能用**。

---

## 核心能力

| 能力 | 说明 |
| :--- | :--- |
| **智能配器材** | 快速 6 题 / 详细 10 题，按预算、机身、题材、镜头逐步收敛，每题可回退重选 |
| **可解释排序** | 先本地规则硬筛（卡口/预算/画幅/重量），再用 AI 精排并给出每项的推荐理由；AI 失败自动回退本地排序 |
| **真实图鉴** | 2852 台机身、1388 支镜头、4856 件配件，含发布年份、六维评分、规格与优缺点 |
| **六维评分** | 画质 / 高感 / 对焦 / 连拍 / 视频 / 便携，各项 0–10；无人机、运动相机等用各自评分维度，不硬套 |
| **镜头清单** | 点开任意机身，直接看到「可直接安装的镜头」完整清单，不用另查卡口 |
| **别名搜索** | 3047 条别名——国行 600D、美规 Rebel T3i、日版 Kiss X5 都能找到同一台 |
| **逐项对比** | 最多 8 台并排，每行自动标出该项最优（蓝字） |
| **二手参考价** | Beta 功能，按成色折算的参考区间，明确标注「不是成交价」 |
| **远程推送** | 通过 MQTT 推送公告与数据更新，无需重装 APK（详见 [MQTT 说明](tools/mqtt-push/使用说明.md)） |

---

## 快速开始

### 下载安装

前往 [Releases 页面](https://github.com/Thymejia/Lens-Atlas/releases/latest) 下载 `LensAtlas-1.0.01.apk`，安装到 Android 6.0+ 设备。

> 应用不申请网络权限也能完整使用核心功能；MQTT 公告与 AI 精排为可选联网能力，关闭网络时自动走本地逻辑。

### 直接用浏览器打开源码

源码是一个单文件 HTML，双击即可在现代浏览器里运行：

```bash
git clone https://github.com/Thymejia/Lens-Atlas.git
cd Lens-Atlas
# 直接用浏览器打开 app/Lens-Atlas.html
```

数据全部内嵌在 HTML 的 `<script type="application/json">` 块里，无需构建、无需服务器。

---

## 项目结构

```
Lens-Atlas/
├── README.md                    # 本文件：项目介绍
├── LICENSE                      # MIT 许可证
├── index.html                   # GitHub Pages 项目主页（官网）
├── app/
│   └── Lens-Atlas.html          # 主程序源码：单文件 HTML（7.6 MB，数据内嵌）
├── android/
│   ├── tools/
│   │   ├── AndroidManifest.xml  # 原生壳清单
│   │   └── MainActivity.java    # 原生壳 Activity（外链跳浏览器）
│   └── README.md                # APK 原生壳说明
├── tools/
│   ├── mqtt-push/               # 远程推送发布端（公告/数据库/二手行情）
│   └── media/                   # 演示稿录制与截图脚本
├── docs/
│   ├── TECHNICAL.md             # 技术详细解析（架构/算法/录制）
│   ├── BUILD.md                 # 从源码构建 APK
│   └── guide/                   # 使用指南
├── site-assets/                 # 官网与文档用图（shots / strips / zoom）
└── tasks/                       # 开发任务与缺陷复盘记录
```

---

## 技术栈

- **前端**：原生 HTML / CSS / JavaScript，零框架、零依赖
- **数据层**：JSON 内嵌 + 独立二手价包，运行时通过 `DB` 查询接口统一访问
- **推荐引擎**：本地规则硬筛 + 可选 AI 精排（含失败回退）
- **原生壳**：Android WebView，`minSdk 24` / `targetSdk 34`
- **远程推送**：EMQX 公共 MQTT Broker，retained 消息 + 随机命名空间
- **演示稿**：单文件放映式 HTML + CDP 逐帧确定性录屏

详细设计见 **[docs/TECHNICAL.md](docs/TECHNICAL.md)**。

---

## 数据说明

- 器材参数来自公开渠道整理，仅供选购参考。
- 二手价为**推算参考值**（版本见应用内「我的 → 设置 → 检查数据更新」），**不是实时成交价**，更新慢且存在滞后。
- 六维评分是同类横评的相对分数，不代表绝对画质。
- 品牌/型号名称归原作者所有，本项目仅作信息整理与工具用途。

---

## 致谢与反馈

由 **酷安 @jia_thyme** 开发与维护。欢迎反馈具体场景：哪一步、哪台机器、什么价位——比「不好用」更有用的是一个可复现的例子。

- 项目主页：<https://thymejia.github.io/Lens-Atlas/>
- 问题反馈：<https://github.com/Thymejia/Lens-Atlas/issues>
- 酷安作者页：<https://www.coolapk.com/u/37033433>

---

## License

[MIT](LICENSE) © 2026 Thymejia
