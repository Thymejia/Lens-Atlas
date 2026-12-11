# Lens Atlas 任务跟踪

## 2026-12-05

- [x] bug1 素材库双动画：go() 中 _origin 存在时跳过方向动画，card-expand 独占
- [x] bug2 选项误触发动画：方向动画改白名单，就地重绘不播
- [x] APK 1.0.01 首次打包（错误版：图片/沉浸/震动全丢）——已废弃
- [x] 拆 DeepSeek 包分析正确壳：VIBRATE 权限 + window.LA JsBridge + WindowInsetsController 沉浸 + 25 个 webp
- [x] 以 DeepSeek 包为基底重打 1.0.01：仅替换 index.html + 等长改版本号，保留全部壳配置
- [x] 设置页重排：5+ 组平铺 → 4 组（外观/AI/数据/关于），调试收进折叠「高级」
- [x] 后四题点 A 无响应：迁移不再按值清空合法答案，切档重置改空值；Playwright 实测 10 题点击全生效
- [x] 六题接 AI：renderMatch/mt-next/mtTop 三处统一，六题与十题结果页完全一致，AI 失败各自兜底
- [x] 提示词训练：子代理查 DPReview/Camera Decision 权威逻辑 + GLM 三场景实测，重写 rankPrompt（预算硬上限/题材优先/引用参数/禁词表），GLM 实跑守规矩
- [x] 文案去 AI 味：档位页/问卷/结果页/OBE 6 屏黑话改短句，不动视觉
- [x] APK 重打：以 DeepSeek 正确壳替换最新 HTML，v2/v3 签名，7 项修改全部核验进包
- [x] 去小字（用户二次反馈）：OBE 6 屏 + 问卷页 + 档位页 + 结果页的说明性小字基本全删，只留标题+纯选项名+必要信息（进度/预算/条款）；Playwright 截图确认，APK 重签
- [x] 配镜头接 AI：复用机身页 camAiHtml/camAiRun/camPrompt 接到 lens 步，AI 挑镜头并逐支给 why+tradeoff 理由，失败本地兜底；camAiRun 按 state.body 取机身、加 aiCamId 防串台
- [x] 转接环跳转 bug：pick-lens 原硬编码 pm==='lens'→sum，改为按 kitRingNeed() 先跳 ring；Playwright 实测点需转接镜头直接落 ring、往返再选仍落 ring
- [x] 去小字后画面充盈：给问卷/档位每个选项加左侧图标块（渐变底线性图标+选中高亮），零新增文字；截图确认题材/色彩页充实无裁切
- [x] 标题放大：`renderPick()` 的 h1 加 `.pick-title`，26px→38px/字重800；Playwright 实测 computed fontSize=38px
- [x] 品牌偏斜 bug（真 bug）：根因=数据源按品牌聚集（CANON 全在前）+ 硬筛大量同分 + JS 稳定排序 → 佳能/富士霸榜、索尼绝迹；432 组合实测前10名佳能 2376 vs 索尼 45。修复=`hardPick()` 返回前加 `_brandBalance()`（分数差≤4 同档内按品牌轮转，仅 brand=any 时启用）。复测 144 组合：佳能 780/索尼 455/松下 549，分布均匀
- [x] 推荐理由去套话：AI 限流时本地兜底全是「符合你的筛选条件」，用户反馈没灵魂；新增 localRankWhy() 按题材+真实参数（画幅/像素/重量/对焦/防抖/卡口/直出）多选角度、id 哈希打散，30 台不重样；结果页首选/备选均做套话检测兜底。实测首选「整机 387g，塞进小包就能走…」、备选「换一种画幅思路（中画幅）」，套话残留 false
- [x] 结果 3→30 台：prompt 8-12→30 条、maxTokens 1200→4096、本地补位 24→30、localPick 10→30、结果页 `slice(1,4)`→`slice(1,31)`+序号；AI 回调加「本地补足到30台」去重逻辑（AI 只给10条时补20条）。实测 30 台=1 首选+29 备选(编号2-30)，30 唯一 id 零溢出

- [x] 2026-12-07 修复：详情镜头清单打不开（fitBox 元素缺失）、预算策略 80%（弱机→强机）、机型新旧加权（M50→R100）、AI 详细 verdict（150-250字）、结果页六维速览

- [x] 2026-12-07 修复：配镜AI结果页统一配机身卡片样式、问卷点选自动跳题（多选延时）、品牌标白块（hsl→hex真机兼容）、对比弹窗品牌标对齐

- [ ] 待用户真机确认：AI 精排/配镜头 AI 是否正常返回（内置 GLM Key 此前实测 200，本次共享额度遇 429 限流，真机重试即可）；沉浸/震动/图片；六题十题结果一致性；转接环跳转；品牌分布是否改善；30 台是否够

验证证据：JS node --check 通过；Playwright 390×844 标题 38px/结果页 30 台/补足去重 30 唯一 id/零 pageerror 零横向溢出；432→144 组合品牌统计对比；截图 验证-30台结果页.png；APK badging=1.0.01/10001、25 webp、v2/v3 签名、包内 HTML 核验含 8 项修改
交付：/workspace/LensAtlas-1.0.01.apk（标题放大+品牌平衡+30台+真实理由+清单修复+80%预算+新机加权+AI详细理由+六维速览+配镜结果页统一+自动跳题+品牌标修复）
备份：/workspace/Lens-Atlas-标题放大与30台前备份.html
经验/缺陷：tasks/defects.md D-2026-12-05-03/04/05/06/07、D-2026-12-07-01/02

## 2026-12-07 MQTT 远程推送系统（远程更新数据库/二手库/公告，无需重打包）
- [x] 生成署名 Beta 公告文章（使用方法 + 二手行情说明：更新慢/推算参考价/不能当标准/Beta 需大量测试），署名「Lens Atlas 开发团队」
- [x] 搭 MQTT 发布端 push.py（公共 EMQX broker，三通道 retained，读回校验+重试，publish/clear/status/listen）
- [x] 三个工作通道：按用户选择「只清空公告通道」——公告通道重置为仅 1 条新版说明；数据库/二手库通道建好但保留本地数据不动
- [x] App 端接入精简 MQTT 客户端（约 5KB 零依赖，wss 订阅三通道，retained 落地 localStorage，公告走 NEWS/openNews + 设置页入口 + 内嵌兜底）
- [x] 修复 decLen 起点偏移 bug（decLen(a,2)→decLen(a,1)）+ 发布端 retained 竞态（读回校验重试）
- [x] 端到端验证：MQTT 连接/retained 公告落地/公告全文与署名/零 pageerror；5 路由回归零溢出
- [x] APK 重打包：以原包 work 基底只换 index.html，1.0.01/10001、25 webp、包名 com.jiathyme.lensfinder、v2+v3 签名、包内 HTML 与结业版源码 MD5 一致（30844f3c）
- [x] 对话式更新工作流文档 mqtt-push/使用说明.md（说人话即可下指令更新公告/数据库/二手库）

验证证据：Playwright 真 Chromium e2e 全绿（mqtt_connected=true、mqtt_announcement_received=true、settings_has_announcement=true、ann_body_visible=true、pageerror=0）；协议层编解码单测；5 路由零溢出；APK aapt badging=1.0.01/10001、25 webp、apksigner v2+v3 通过、包内 HTML MD5=30844f3cd7f0fef97277dbf4306f3c8e。
交付：/workspace/LensAtlas-1.0.01.apk（含 MQTT 远程推送）；/workspace/Lens-Atlas-结业版-源码.html（含 MQTT 客户端）；/workspace/mqtt-push/（push.py + config.json + payloads/ + 使用说明.md）。
发布端指令入口：cd /workspace/mqtt-push && python3 push.py <publish|clear|status|listen> ...
经验/缺陷：tasks/defects.md D-2026-12-07-04。

## 2026-12-07 第二轮：公告可见性 + 600D 搜索 + OOBE 公告同步
- [x] 删旧资讯 n1-n5，NEWS 只留官方公告 1 条；缓存恢复加 notice- 过滤防带回
- [x] 修复 600D/750D 搜不到：根因=数据源用美规名（Rebel T3i/T6i），别名表缺国际型号名；补 31 条别名 + 优化展开/评分，实测 600D→T3i 排第一、Canon 600D 也能命中
- [x] 官方公告更明显：首页条目加金色「官方」徽章 + 橙色标题
- [x] OOBE 完成页同步展示公告卡片（标签/日期/标题/摘要/署名，从 NEWS 动态读）；修复推送公告署名注入 bug
- [x] 公告重新推送一次（retained 校验通过）
- [x] APK 重打包 1.0.01/10001、25 webp、包名 com.jiathyme.lensfinder、v2+v3 签名、包内 HTML 与源码 MD5 一致（da2a3421...）；全路由零溢出零 pageerror
验证证据：Playwright 600D/750D/Canon600D 搜索全命中且 T3i 排第一；NEWS=1；MQTT 公告落地 author 正确；OOBE step5 截图 验证-OOBE公告.png；5 路由零溢出零报错；APK 全指标通过。
备份：Lens-Atlas-本轮修改前备份2.html。缺陷：D-2026-12-07-05。

## 2026-12-07 第三轮：OOBE 进入关卡 + 机型中国区型号
- [x] OOBE 完成页改为公告阅读关卡：去掉常驻进入按钮，加提示语，点公告展开全文，滑到底才解锁进入；back/系统返回/重开重置处理
- [x] 21 个 Canon Rebel 美规名改中国区型号（600D/750D/200D...），id 不变；别名表 value 更新 + 补 22 条美规简称；全文 Rebel 残留 0
- [x] 修 qScore 纯型号精确匹配 bug（HS600D 霸榜），600D 等搜索 Canon EOS xxxD 排第一
- [x] APK 重打包 1.0.01/10001、25 webp、包名 com.jiathyme.lensfinder、v2+v3 签名、包内 HTML MD5=fd0fcbc6...；5 路由零溢出零报错
验证证据：Playwright OOBE 关卡 4 阶段全绿（完成页→全文页→滑到底解锁→进入应用）；搜索 600D/750D/200D 等 Canon EOS xxxD 排第一、T3i/Rebel 老名命中；node --check 通过；APK 全指标通过；截图 验证-OOBE关卡1/2/3.png。
备份：Lens-Atlas-本轮修改前备份3.html。缺陷：D-2026-12-07-06。

## 2026-12-08 第四轮：酷安署名 + Bug 反馈入口 + 外链跳浏览器
- [x] 作者署名全部改「酷安 @加载Zimi」：内置公告 1 处、OOBE 兜底 2 处、推送 payload（json/md）、公告正文反馈句
- [x] 解码用户酷安二维码得作者链接 https://www.coolapk.com/u/37033433?from=qr（UID 37033433）
- [x] 桌面（主页首屏）加「Bug 反馈」白卡行；设置「关于」组加「Bug 反馈 / 通过酷安反馈给作者」
- [x] 点击统一打开作者链接：原生壳 location.href → ACTION_VIEW 浏览器/酷安关联启动；纯浏览器 window.open 兜底
- [x] 修原生壳 shouldOverrideUrlLoading 无条件 return true 的根因（apktool 只改一个 smali 方法，保留包名/25 webp/原签名/v2+v3）
- [x] MQTT 公告重新 publish（版本 2026.12.08-01），status 读回校验 author 正确
- [x] APK 重打包部署：1.0.01/10001、com.jiathyme.lensfinder、25 webp、v2+v3 签名指纹不变、包内 HTML MD5=0d277215... 与源码一致
验证证据：node --check 通过；Playwright 桌面入口可见/设置入口存在/两条跳转路径 URL 均正确/390×844 零溢出/零 pageerror；截图 verify-home-feedback.png、verify-settings-feedback-bottom.png；dex 反编译确认 Intent.setData+startActivity+ActivityNotFoundException；APK badging/apksigner/MD5 全通过。
备份：Lens-Atlas-本轮修改前备份4.html。缺陷：D-2026-12-08-01。


## 2026-12-08 署名校正
- [x] 署名统一为「酷安@jia_thyme」（源码 7 处 + MQTT payload json/md），公告重推并读回校验
- [x] APK 重打包部署，包内 HTML MD5=d7ce3497... 与源码一致，1.0.01/25 webp/v2+v3 全通过
验证证据：Playwright AUTHOR=酷安@jia_thyme、桌面/设置入口与跳转正常、零报错；MQTT status author 正确；APK 校验证全过。
备份：Lens-Atlas-本轮修改前备份5.html。缺陷：D-2026-12-08-02。


## 2026-12-08 官网落地页（大量光影动画）
- [x] 单文件 Lens-Atlas-官网.html：极光 + 网格 + 光标聚光 + 400 光点粒子（20 的平方）+ 噪点
- [x] 首屏镜头光圈装置、渐变标题揭示、滚动揭示、3D 倾斜光斑卡、计数滚动、时间轴光束、磁吸按钮
- [x] 修 3 个真 bug：品牌条正则报错、装饰层撑宽文档（移动端溢出）、中文孤行
- [x] 审美四轮复核：功能卡 3 列、卡片深色玻璃底、窄屏光点降亮、首屏压暗层
验证证据：Playwright 1440×900 与 390×844 零报错零溢出、18 个 reveal 全触发、计数与品牌条到位；外链仅酷安作者页，APK 用同目录相对路径。
交付：/workspace/Lens-Atlas-官网.html。缺陷：D-2026-12-08-03。


## 2026-12-08 官网 16:9 改版 + 真实截图 + 录屏
- [x] 画布改固定 16:9（1920×1080 设计稿等比缩放），三视口 ratio 均为 1.7778
- [x] 配色全部对齐图标/主题蓝紫（#3f6bf0 / #7b5cf0），删粉青；自动化配色审计命中 0
- [x] Playwright 真实跑 App 截 34 张真实界面 → 27 张 JPEG（2.6MB）入 `site-assets/shots/`
- [x] 功能介绍扩到 6 大功能行 + 四步流程 + 8 品牌条 + 三通道同步 + CTA
- [x] 修 4 个真 bug：截图资源 404、装置标签被压、ffmpeg 无 libx264、yuvj420p 全范围
- [x] 逐帧确定性录屏 2136 帧 → 71.2s 1080p30 H.264 MP4（63MB）
验证证据：三视口 Playwright 全绿（零溢出/零报错/23 图全载/reveal 77/77/计数与品牌条到位）；ffprobe h264 High 1920×1080 yuv420p tv 30fps 71.2s；抽 6 帧人工复核无残影。
交付：/workspace/Lens-Atlas-官网.html、/workspace/Lens-Atlas-官网-16x9.mp4、/workspace/site-assets/shots/。旧竖版备份：Lens-Atlas-官网-旧版-竖版备份.html。缺陷：D-2026-12-08-04。

## 2026-12-08 放映式产品演示（替代滚动长页）
- [x] 19 页 16:9 放映式演示：固定画布、一页一屏、零滚动，键盘/点击/滚轮/滑动切页
- [x] 叙事三幕重排：问题→本质→界面→流程→底座→六能力→实现→更新→边界→结尾
- [x] 手势锁滚轮（一次手势只切一页）、过黑场转场（无两页重叠）
- [x] 特写卡按内容重裁 + 标题外置，消除「半截文字」
- [x] 中文标题改浮现入场，去掉遮罩横切
- [x] 修正文案：12 题 → 快速 6 题 / 详细 10 题
- [x] 逐帧录屏 3513 帧 → 117.1s / 1920×1080 / 30fps / H.264 / 7.4MB
验证证据：19 页零越界零报错、页面无滚动；滚轮单次=1 页；成片 ffprobe 参数合格；19 页中点抽帧逐张核对 + 过场 13 帧连查无叠影。
交付：/workspace/Lens-Atlas-产品演示.html、/workspace/Lens-Atlas-产品演示-16x9.mp4。初版备份：Lens-Atlas-产品演示-初版备份.html。缺陷：D-2026-12-08-05。

## 2026-12-08 演示稿重做：真机模拟器 + 动态光影 + 精确强调
- [x] 手机模拟器视觉系统：钛金属中框（52px 圆角）+ 实体侧键 + 圆角内屏 + 玻璃反光扫光 + 屏幕溢光 + 地面光斑 + 投影 + 场景体积光 + 辉光漂移 + 环形旋转 + 呼吸光
- [x] 5 条零缺陷真实长页（camlist/brand/detail/compare/settings，webp 923KB）：整页渲染 + fullPage + killSticky + `content-visibility:visible`
- [x] 强调机制：focus 标注框用百分比定位在 track 坐标系内，随内容滚动始终精确（框住雷达图 / 四台机身表头 / 品牌列表首两行）+ callout 说明卡片
- [x] 根因修复：CSS transform 动画由 compositor 真实时钟驱动 → 成片里快 4 倍。改为「滚动按成片帧号直接写 transform + 其余动画按实测倍率 --spd 缩放并在切页时动态刷新」
- [x] 修 4 个连带 bug：页序推断错误导致时序错位（settings 实际在第 19 页）、--sdur 秒/毫秒单位混用、滚动无限循环末尾回跳、非法嵌套 calc
- [x] 录制时序改为从演示稿结构自动推导（滚动页 = delay + 0.9×sdur + 800ms），页序再变也不会错位
验证证据：19 页零越界零报错、ratio 1.7778、浏览模式滚动实测 155.6px/s 与设计一致；成片 3829 帧 / 127.6s / 1080p30 / H.264 / yuv420p / bt709；四页滚动曲线离线校验最大偏差 2.4%–8.5% 且末段全部到底停住；抽帧确认 focus 框精确套住雷达图、滑动提示徽标完整。
交付：/workspace/Lens-Atlas-产品演示.html、/workspace/Lens-Atlas-产品演示-16x9.mp4。缺陷：D-2026-12-08-06。

## 2026-12-09 收尾：修复误删素材 + 官网路径回归
- [x] 根因修复：PNG→JPG 批量转换时覆盖了原本幸存的 10 张正确 JPG——从转换前备份还原原始素材（同源比对 diff≈0 证明重抓管道可靠）
- [x] 重抓 2 张语义错位图：24-compare-scroll 原抓成详情弹层（只注入 1 台机身导致对比表未渲染）→ 改 JS 注入 4 台机身至 state.cmp，逐项对比表 + 蓝字最优标记完整；26-used-market 原抓成规格页 → 按 `state.beta && x.priceUsed` 定位「二手行情」板块并居中
- [x] 补回 site-assets/zoom/ 4 张特写（compare/rank/spec/lens，v1 演示稿依赖 compare/rank）
- [x] 修复官网相对路径失效：官网/归档 HTML 被移入子目录导致 `site-assets/...` 404 → 移回根目录，删除空归档目录
- [x] 清理 29 张 PNG 中间产物（确认零 HTML 引用后再删，避免二次误删）
验证证据：全站 28 个 HTML 引用审计——3 份关键交付（官网 19 图 / 新演示稿 8 图 / v1 10 图）零缺失；Playwright 三份交付图片全加载（23/23、8/8、10/10）、零 4xx、零 pageerror，清理后复验仍全绿；成片 ffprobe h264 High / 1920×1080 / yuv420p / bt709 / 30fps / 3829 帧 / 127.63s。
交付：/workspace/Lens-Atlas-产品演示.html、/workspace/Lens-Atlas-产品演示-16x9.mp4、/workspace/Lens-Atlas-官网.html、/workspace/site-assets/。缺陷：D-2026-12-09-01。

## 2026-12-10 开源发布：GitHub 标准仓库 + Releases + Pages（完成）
- [x] 因 CodeBuddy GitHub App 无 repo 权限，改用用户手机生成的 Personal Access Token（repo scope）作为发布凭证
- [x] 云沙箱一键脚本 publish_with_pat.sh：验证令牌 → 建仓库 → 推源码（含 git 历史）→ 开 Pages → 建 Release → 传 APK → 验证
- [x] Pages 首次 POST 在仓库刚建好时返回 404，单独重试 POST 返回 201 成功（仓库初始化竞态）
验证证据：仓库/Releases/项目页三条链接 HTTP 200；项目页 4 类图片资源 HTTP 200；APK 下载 1477177 字节与本地 md5 完全一致（af66ea4f...）；令牌临时文件已 shred 删除。
交付：
- 仓库 https://github.com/Thymejia/Lens-Atlas
- 项目主页 https://thymejia.github.io/Lens-Atlas/
- Releases https://github.com/Thymejia/Lens-Atlas/releases/latest
- APK 直链 https://github.com/Thymejia/Lens-Atlas/releases/latest/download/LensAtlas-1.0.01.apk
提醒用户到 https://github.com/settings/tokens 撤销本次 PAT。

## 2026-12-11 APK 兼容性修复（v1.0.02）
- [x] 查 Android 官方标准：API 35 拒 targetSdk<24，Google Play 2026 要求 35/36；定位 -124 = resources.arsc 未压缩且未 4 字节对齐
- [x] 根因：旧版 arsc 是 Defl:N 压缩，targetSdk 34 触发 Android 11+ 硬拒
- [x] 修复：apktool.yml doNotCompress 加 resources.arsc → 重建 → zipalign → 原 keystore 重签 v2+v3 → 版本升 1.0.02
- [x] 全项验证通过（arsc Stored / 对齐 OK / v2+v3 / 证书一致 / 内容完整）
交付：/workspace/LensAtlas-1.0.02.apk、APK兼容性修复说明.md、apktool.yml-修复版。
待办：更新 GitHub Release（需重新提供有 repo 权限的 PAT，上次的已删除）。

## 2026-12-11 更新 GitHub 仓库（趁 PAT 未过期）
- [x] 验证旧 PAT 仍有效（完整 repo scope），趁 7 天过期前完成仓库更新
- [x] 源码同步 1.0.01→1.0.02：项目页 5 处下载链接/版本号、README、BUILD、TECHNICAL、MQTT 说明、app 源码标题、build.sh（+v3 签名+arsc 警示）、发布脚本 6 处
- [x] 加入修复文档 docs/APK兼容性修复说明.md 与 android/tools/apktool.yml（doNotCompress 含 resources.arsc）
- [x] 推送 11 文件变更（commit 0c2b9a9）
- [x] 新建 v1.0.02 Release 上传修复 APK；旧 v1.0.01 标记 prerelease+废弃说明；latest 稳定指向 v1.0.02
- [x] 二次核验发现版本号遗漏 bug：交付包文件名 1.0.02 但包内 manifest 仍是 10001/1.0.01（改 versionInfo 后重建却忘重签）→ 用 final-aligned(10002) 重签替换工作区+Release 资产
- [x] 补记该 bug 到修复说明并推送（commit fbd9ead）
验证证据：仓库/Releases/Pages/APK 直链四条 HTTP 200；Pages built；在线项目页显示"版本 1.0.02"+LensAtlas-1.0.02.apk；下载件 MD5=ffc35c00... 与本地一致；包内 versionCode=10002/versionName=1.0.02、arsc compress_type=0(STORED)、zipalign succesful、v2+v3、证书 SHA-256 与旧版一致(dc57a74a...)。
交付：https://github.com/Thymejia/Lens-Atlas ｜ https://thymejia.github.io/Lens-Atlas/ ｜ https://github.com/Thymejia/Lens-Atlas/releases/latest ｜ APK 直链 latest/download/LensAtlas-1.0.02.apk。
待办：提醒用户撤销 PAT（github.com/settings/tokens）。

## 2026-12-11 修复结果页返回失效 + 重打包 1.0.03
- [x] Playwright 真实点击复现：结果页返回后 rankView/hasResult 仍为 true，界面不变
- [x] 根因：pickBody() 的 rankView&&mt.rank 判断优先于 !pm，两个返回路径（match-back / __appBack）都只清 pm 未清精排状态
- [x] 修复两处返回逻辑，清 rankView/rank/res + mtReset
- [x] 回归 13/13 PASS（快速/详细两模式 + 改答案链路 + 系统返回键），零 pageerror
- [x] 重打包 LensAtlas-1.0.03.apk：版本 10003/1.0.03、arsc STORED、对齐 OK、v2+v3、证书指纹不变、包内含修复代码
交付：/workspace/LensAtlas-1.0.03.apk、修复后 Lens-Atlas-结业版-源码.html。
待办：更新 GitHub（需重新提供 PAT，上次的已撤销）。
