# 缺陷记录与经验复盘

## D-2026-12-04-01 精排结果页 UI 与参考样式不符
- 现象：AI 精排结果页用 ai-bcard 列表 + 数字编号 + 蓝色分数徽章 + 进度条，视觉简陋，与用户提供的合拍结果页样式（首选大卡 + 合拍率圆环 + 为什么是它）不一致。
- 根因：实现时另起炉灶用了 ai-bcard 列表结构，没有复用项目里已有的 mtResultPage 高级卡片组件。
- 修复：重写 rankResultPage()，完整复用 mtResultPage 的视觉类（mt-verdict/mtRing/mt-badge/mt-why/mt-altcard/ai-cta/mtTop），仅替换数据源为精排 picks；三条线（cam/lens/acc）共用。
- 爆炸半径：仅 rankResultPage() 一个函数，硬筛/排序/兜底逻辑完全未动。
- 经验：项目里已有成熟视觉组件时，新功能优先复用现有类名和结构，避免"另造一套"造成 UI 不统一——这正是用户多次强调的痛点。

## D-2026-12-04-02 后四题默认预选 + 设计失真 + 空白 + 无动画（用户四点反馈）
- 现象（用户原话）：后四题设计不好、示例只是参考要实践；未选择时默认选第一个；每个界面下面空一大块；全面缺少动画。
- 根因与修复：
  1. 默认预选：`_mtBlank()` 把 weight/video/action/brand 预置成第一项('any'/'no'/'static'/'any')，用户没答 mtReady() 就为真、筛选被静默应用。→ 四题默认改 ''，mtReady() 要求非空；老存档迁移成未选。
  2. 设计失真：照抄示例的四题在真实数据（6000 池 204 台）上几乎无区分度：`vid` 是 0-100 评分被当档位（vid>=2 恒真，61% 都算强视频）；重量 400g 命中 68%；日系口径漏理光/宾得；徕卡硬砍只剩 73 台。→ 用真实数据重设四题为「画幅/视频/用途/品牌」，新增 camTier()/camBrandGroup()，视频按 vid 评分分档；极端条件（6000 预算要全画幅）砍到个位数时用「已放宽」候选补到 24 台。验证：正常组合筛 50 台、大底+视频重点补位 24 台。
  3. 空白：`.main{padding-bottom:...+176px}` 无条件为悬浮 dock 预留高度，但问卷/结果页没有 dock，底部空 162px。→ 默认只留 tab 高度，`.has-dock` 才加 176px；`.mt` 用 flex + min-height 把「下一步」推底。验证：问卷页空白 162px→44px。
  4. 无动画：原 `go()` 只有 16px 位移、且同 tab 导航（问卷翻页）完全不播；`stepTo()` 只有 26px enter-l/r。→ 照参考视频（返回=前进反放）建统一方向动画：pageSlideInR/L，`state._navDir` 标记返回动作，go()/stepTo() 共用。验证：前进 pageSlideInR、返回 pageSlideInL、跨 tab 浅淡入，零报错。
- 爆炸半径：状态默认值、HARD_Q 定义、hardPick 机身分支、rankPrompt/rankAns、mt-opt 事件、全局 main padding、mt 布局、go()/stepTo() 动画——均为函数级/类级改动，器材数据与其他页面逻辑未动。
- 经验：① 筛选题必须拿真实数据验证区分度，字段语义（评分 vs 档位）要先确认，不能照抄示例文案；② 默认选项绝不能预置成第一项；③ 全局 padding 预留要按"是否真有该元素"（has-dock）条件化；④ 方向性动画统一一套方向标记，前进/返回互为反放。

## D-2026-12-05-01 动画二次 bug：素材库双动画 + 选项误触发
- 现象（用户原话+视频 14492/14493）：①素材库卡片界面打开时两个动画叠加（新加的从右滑入 + 原有 B站式 card-expand），播两遍；结尾本来没配动画不算重，只需删素材库卡片界面的从右向左滑入动画。②做任意选项时都会触发切页动画。
- 根因：
  1. 双动画：go() 用双 rAF 异步补加 page-in/page-fade，晚于 card-expand 分支的同步 remove('page-in')，导致 _origin 存在时方向动画被重新加回，与 card-expand 同时播放。
  2. 选项误触发：上一轮把同 tab keepScroll 导航也设为播 page-in，而全 App 有 50+ 处 go('pick',{keepScroll:true}) 都是就地重绘（选项/展开/折叠/重排/AI回调），于是点任何选项都重播切页动画。
- 修复（go() 单函数级，最小爆炸半径）：方向动画改白名单——只有跨底栏(prev!==tab) / 显式 anim:'fwd' / 返回(_navDir==='back') 才播；同 tab 就地重绘默认不播。_origin 存在（素材库卡贴 card-expand 中）直接跳过方向动画。给问卷真正翻页 mt-next 的 step++ 与简略档出结果显式加 anim:'fwd' 保留上次动画。
- 验证（Playwright 真机 390×844）：档位/场景/画幅 mt-opt 点击→零动画；mt-next→pageSlideInR 前进；match-back→pageSlideInL 反向；素材库 cam-type 卡片→仅 cardExpand、无 pageIn/fade（双动画消除）；5 tab 巡检零报错零溢出。
- 经验：① 异步补加动画类（rAF）会覆盖同步 remove，凡"跳过某动画"的判断必须放进动画添加的同一次决策里，不能事后 remove；② "就地重绘"和"真翻页"共用 go() 时，动画要用显式白名单（opt.anim），不能按 keepScroll 一刀切；③ 已有共享元素转场(card-expand)的页面要显式屏蔽通用切页动画。

## D-2026-12-05-02 打包错误：图片/沉浸/震动全丢 + 设置页未改
- 现象（用户实机截图）：自打的 1.0.01 APK 配器材卡片图片全变纯黑渐变、沉浸式状态栏（上蓝下蓝）消失、震动反馈没了；设置页元素过多无逻辑却没改。
- 根因：
  1. 我自己搭的 WebView 壳是精简版：只有 JS+localStorage+file 访问，缺 VIBRATE 权限、缺 addJavascriptInterface(LA) 桥、缺 WindowInsetsController 沉浸式配置。
  2. HTML 图片用相对路径 `img/*.webp`，我打包时只塞了 index.html，没带 assets/img 与 assets/icons（共 25 个 webp）→ 图片全丢。
  3. 设置页 5+ 组平铺（外观/AI/调试/数据/关于 + DEV 两组），调试项对普通用户可见，视觉堆砌。
- 修复（拆 DeepSeek 包照抄正确壳）：
  - 分析上传的 LensAtlas-1.6.31.apk.docx（实为 APK），确认其壳：com.jiathyme.lensfinder 包名、VIBRATE 权限、JsBridge 注入为 window.LA（hapticFeedback/vibrateOnce）、WindowInsetsController 沉浸式、CrashGuard、20+ 图片资源。
  - 以该包为基底，只替换 assets/index.html 为改过的版本，二进制 Manifest 等长替换 versionName/versionCode（1.6.31→1.0.01，16037→10001），重新 zipalign + 签名。
  - 设置页重排为 4 组（外观/AI/数据/关于），调试与实验功能收进可折叠「高级」（DEV 才显示），加 st2-adv CSS。
- 验证：badging=1.0.01/10001、VIBRATE 权限在、JsBridge 类在、25 个 webp 在、HTML 含 1.0.01 与折叠 CSS、设置页 4 组 16 项零溢出；v2/v3 签名通过。
- 经验：① 给现成 HTML App 打包，必须先确认它依赖的原生桥（JS interface）与 assets 资源清单，不能只塞 HTML；② 有参考的"正确包"时，直接以其为基底替换内容，比自己重写壳更可靠（壳配置零遗漏）；③ 二进制 AXML 里等长字符串可直接字节替换，避免反编译 dex。

## D-2026-12-05-03 后四题点 A 无响应 + 六题没接 AI + 提示词 AI 味
- 现象（用户原话）：「十个问题的后四个还有问题，点 A 选项点不动」「六个问题之后要和十个问题之后一模一样、直接接 AI，但这次 AI 直接无响应」「配相机页面文字又变多了、AI 味更重」「OBE 界面文字也很多、AI 味重」。
- 根因与修复：
  1. 后四题点不动：上一轮修"默认预选"时，`mtS()` 迁移写成 `if(s.sensor==='any')s.sensor=''`，把合法答案 `'any'`（不限画幅）、`'static'`（静态题材）当成旧默认值清空 → 用户点第一个选项后状态被立刻抹掉、下一步永远 disabled。Playwright 实测复现（step6 点 A 后 `state.mt` 未变、next disabled）。→ 迁移只删作废旧字段 weight/action，`undefined` 才补空，绝不按值清空合法答案；并把 `mt-mode` 切档重置的旧默认值 `video='no'/brand='any'` 改成空。验证：10 题每题点击 state 均变化、next 全部可点。
  2. 六题没接 AI：renderMatch 里 quick 模式答完走本地 mtResultPage、mt-next 也只调 matchPick，所以六题模式"AI 无响应"是根本没接。→ 六题/十题统一走 rankRun('cam') + rankResultPage；mtTop 进度按 mtTotal() 动态显示。验证：两模式 step 到顶均 rank 有 10 picks、结果页一致、零报错。
  3. 提示词 AI 味/失准：派子代理查 DPReview/Camera Decision 权威逻辑 + 用真实 GLM 跑三场景，暴露旧 prompt 四大坑——输出 ```json 围栏、超预算机型排前三、编造清单外事实、空话 AI 味。→ 重写 rankPrompt：题材>预算硬上限>画幅卡口>对焦连拍>视频>重量>品牌 的排序逻辑，强制 why 引用清单具体参数、tradeoff 只能从参数推出、禁用绝对化词、三线共用。实测新 prompt：无围栏、前三全在预算内、score 严格递减、why 全含参数值。
  4. 文案去 AI 味：档位页/问卷 sub/结果页/OBE 6 屏的"本地筛选/硬条件/交给 AI/权重不低"等黑话，改成短句（如"弱光最见真章""三件事，一步到位"），不动视觉结构。
- 爆炸半径：mtS()/mt-mode/mtTop/renderMatch/mt-next 的状态与路由逻辑、rankPrompt 提示词、档位页与问卷 sub 文案、结果页与 OBE 文案——均为函数级/字符串级；硬筛算法、器材数据、动画、原生壳未动。
- 验证：JS 语法 node --check 通过；Playwright 390×844 全流程（OBE 6 屏 + 两模式 10/6 题 + 结果页）零 pageerror、零横向溢出；GLM 实跑新 prompt 输出守规矩；APK v2/v3 签名通过、1.0.01/10001、25 webp 在、APK 内 HTML 含全部 7 项修改。
- 经验：① 状态迁移绝不按"值"判断旧数据——合法选项值会被误清空，只认 `undefined` 或加版本号字段；② "A 选项点不动"这类交互 bug 先用 Playwright 看点击前后 state 是否变化，能快速锁定是事件层还是状态层；③ 两种模式要"结果一致"必须同时改路由(renderMatch)、提交(mt-next)、进度(mtTop)三处，只改一处会不一致；④ 提示词要拿真实数据跑、对照权威站点校验，AI 味/失准主要靠"强制引用具体参数 + 禁用词表 + 预算硬上限"三招治理；⑤ 真机 file:// 下 fetch 被浏览器限制属正常，本地兜底会接管，不代表真机 APK 的 AI 不可用（WebView 走 asset 加载不受此限）。

## D-2026-12-05-04 说明性小字过多：用户要求"基本全杀掉"
- 现象（用户原话+截图）：「这种小字太多了，非常简洁明了直接问，没必要把这些注释全弄上——注释不代表 AI 吗？AI 一看就看出来了。把这些小字基本全杀掉，只保留最核心内容，必要解释一下，不必要直接删」。截图为 OBE「你大概怎么拍」：标题下有说明句、每个选项下再挂一行解释小字。
- 根因：上一轮"精简"只是把长句改短句，仍在渲染大量解释性小字（`ob-kick` 章节签 / `ob-p` 说明 / `ob-opt-s` 选项副标题 / `ob-li-s` 功能说明 / `ob-hint` / `mt-sub` / `mt-eyebrow` 题号 / 选项 `em` 描述 / `mt-tip`），与用户要的"直接问、只留核心"是两个方向。
- 修复（纯删除，不动视觉结构/逻辑）：
  - OBE 6 屏：删全部 `ob-kick`/`ob-p`/`ob-opt-s`/`ob-li-s`/`ob-hint`；完成页只留一句默认预算；条款页保留必要条款本身（法律必要）但收紧。"你大概怎么拍"从「标题+说明+4 个带副标题的选项」变成「标题+4 个纯选项名」。
  - 问卷页：删 `mt-eyebrow`（第 X 题/共 X 题）、`mt-sub`、选项 `em` 描述、`mt-tip`；只留标题 + 纯选项名 + 顶部进度条（进度是核心信息，保留）。`mtOption()` 的 desc 参数传空即可。
  - 档位页：删 eyebrow/sub/tip，`em` 只留「6 题」「10 题」这个区分两种方式的必要信息。
  - 结果页：删拼凑的第二句理由、本地兜底提示、CTA 说明，只留 AI 给的一条核心理由 + 真实取舍。
- 验证：Playwright 390×844 截图确认 OBE 角色页/问卷画幅页均只剩标题+纯选项名；两模式 6/10 题仍各出 10 条结果、零报错、零横向溢出；JS 语法通过；APK 重签通过、1.0.01/10001、25 webp、APK 内 HTML 核验含全部去小字修改。
- 经验：① 用户说"精简文字"可能是"改短句"也可能是"直接删干净"——本例明确是后者，别再用更短的句子替代，要**整块删除解释层**；② 判断标准：选项是核心（保留选项名），"这句话是给谁解释的"若去掉不影响用户做选择，就删；进度/预算/条款属必要信息，保留；③ 指导 AI 类 App 尤其要克制——解释性文案会被用户直接识别为"AI 味"，越解释越重，不如只问不解释。

## D-2026-12-05-05 配镜头没接 AI + 转接环跳转 bug + 去小字后画面单调
- 现象：① 用户文字「配镜环节推算镜头没接入 AI，加入 AI 端口，AI 推算要告诉理由」；② 视频真实 bug（用户澄清）：配镜头流程点需转接的镜头直接跳总结页，回退一页转接环页才出现，再选仍跳总结；③ 用户「小字全删后有点单调，加一点元素充盈画面，但不要文字」。
- 根因与修复：
  1. 配镜头没接 AI：视频页是 `pickResult()`（kit 流程 lens 步），只调 `recommend()` 本地推算、理由用 `whyText()` 模板套话，无 AI 入口；而机身页已有成熟 `camAiHtml/camAiRun/camPrompt`（带 why+tradeoff+兜底+id 校验）。→ 复用这套 AI 配镜接到 lens 步：`pickResult` 顶部插 `#camAiCard`；`camAiRun` 机身来源在 pm==='lens' 时以 `state.body` 为准（避免机身页残留 f.camId 串台）；加 `f.aiCamId` 结果按机身隔离；`camAiHtml` 加 `kit` 参数（默认按 state.pm 推断）裁剪掉问答式精排入口、聚焦"挑镜头并说明理由"。验证：lens 步出现 AI 卡片、按钮 cam-ai/cam-all、零溢出；本地链路验证 why+tradeoff+verdict 全渲染；GLM 共享 Key 当时 429 限流（此前实测 200 有效），真机可重试。
  2. 转接环跳过：`pick-lens` 里 `stepTo(kitIndexOf(state.pm==='lens'?'sum':...))` 把配镜头流程硬编码跳 sum，无视 `kitRingNeed()`；回退时 kitFlow() 重算才补出 ring 步，于是"回退才出现环页"。→ 改为 `kitIndexOf(kitRingNeed()?'ring':(state.pm==='lens'?'sum':'acc'))`，两条流程都需要转接时先过 ring。验证：点需转接镜头(Sigma EF→RF 机身)直接落 ring 步、返回到 lens、再选仍落 ring，全程零报错。
  3. 去小字后单调：选项剩纯文字+灰点，太空。→ 复用现有 `ico()` 图标系统，给每个选项加左侧图标块 `.mt-ico`（渐变底+线性图标，选中高亮），两列题材卡改竖向堆叠图标在上、预算卡图标居中在上；新增 10 个线性图标 + `MT_ICO` 映射。**零新增文字**。验证：截图确认题材/色彩页卡片充盈有质感、无裁切；两模式 6/10 题仍各出 10 条结果、零溢出零报错。
- 爆炸半径：`pickResult`/`camAiRun`/`camAiHtml` 的 AI 卡片接入、`pick-lens` 跳转一行、ICS 图标表+`.mt-ico` CSS+`MT_ICO` 映射+选项渲染。硬筛算法/器材数据/动画/原生壳未动。
- 验证：JS node --check 通过；Playwright 390×844 全流程零 pageerror 零横向溢出；转接环往返路径实测通过；APK v2/v3 签名、1.0.01/10001、25 webp、APK 内 HTML 核验含 6 项修改。
- 经验：① 同一功能在多流程复用时，状态来源要按当前流程取（lens 用 state.body、cam 用 f.camId），并给结果加"所属对象 id"防串台；② 步骤链是动态重算的流程，跳转目标绝不能硬编码某一步——必须走与渲染同一个判定函数（kitRingNeed/kitFlow），否则出现"跳错但回退就对"的诡异 bug；③ 用户"删小字"和"加元素"不矛盾——要的是去掉解释性文字、补上非文字视觉（图标/色块），不是继续留白；④ 用户发的视频可能同时含多条诉求，文字描述的是一件事、视频演示的是另一件 bug，要逐条拆开验证，别只按文字改。

## D-2026-12-05-06 标题不醒目 + 品牌霸榜 + 结果只有3台
- 现象（用户原话）：「这个地方用大字体突出一下，不然不明显」「5D Mark II、富士出现频率特别高，索尼基本很少，机制有问题，多试几轮」「三台太少，至少增加到30台」。
- 根因：
  1. 标题弱：`renderPick()` 的 `<h1>` 用全局 `.head h1`（26px），在顶部渐变区不够醒目。
  2. 品牌偏斜（真 bug，非错觉）：`matchPool()` 按数据源顺序返回，而 DB 里 CANON 全排最前（前50台全 CANON）；`hardPick()` 机身打分大量同分（放宽补位一律 28 分），JS `Array.sort` 稳定排序把同分候选按数据源原顺序输出 → 佳能/富士霸榜、索尼绝迹。Playwright 注入 432 组合统计：前10名 CANON 2376 次 vs SONY 45 次（50 倍）。5D Mark II（y=2008）早已被 `y<2016` 过滤，不在候选池，用户看到的是霸榜机制下的印象。
  3. 结果数量：`rankPrompt()` 要求 8–12 条、`localPick` 10 条、`rankResultPage()` 的 `alts=picks.slice(1,4)` 只显示 3 个备选。
- 修复：
  1. 标题：加 `.pick-title` class，38px/字重800/行高44，只影响配器材各页主标题。
  2. 品牌平衡：`hardPick()` 返回前加 `_brandBalance()`——分数差 ≤4 视为同档，同档内优先挑「当前入选数最少」的品牌，让前30名品牌交错；仅 `brand==='any'` 时启用，明确选品牌偏好时完全尊重。
  3. 30 台：prompt 8–12→30 条、maxTokens 1200→4096、硬筛补位 24→30、localPick 10→30、结果页 `slice(1,31)` 全展示 + `.mt-rank` 序号；AI 回调加本地补足到 30 台（按 id 去重，补足项标 `localFill`，不伪造 AI 理由）。
- 验证：node --check 通过；Playwright 品牌复测 144 组合（CANON 780/SONY 455/PANASONIC 549/FUJIFILM 530，从 50 倍差距降到均匀）；标题 computed 38px；结果页 30 台=1 首选+29 备选(编号2-30)、30 唯一 id、零溢出零报错；AI 回10条→补20条→30 台；截图 验证-30台结果页.png；APK badging 1.0.01/10001、25 webp、v2/v3 签名、包内 HTML 8 项修改全在。
- 爆炸半径：`renderPick()` h1 class + 新增 `.pick-title/.mt-rank` CSS + `hardPick()` 排序 + `rankPrompt()` 条数 + `rankRun()` token/兜底/补足 + `rankResultPage()` 备选列表。器材数据、原生壳、动画、其他页面未动。
- 经验：① 用户说"某品牌特别多"先别当错觉——用 Playwright 注入内部函数跑数百组合统计，能量化证实/证伪并定位到"数据源顺序 + 稳定排序 + 同分"这种隐蔽根因；② 同分排序必须做确定性 tie-break 或业务层打散，否则稳定排序会把数据源的排列偏置原样放大给终端用户；③ 品牌平衡只在"不限品牌"时做，用户明确偏好时强行打散是违背意图；④ 要求 AI 输出 N 条时，本地兜底必须能补足到 N（按 id 去重 + 标注来源），否则模型偷懒只给 10 条时用户仍看不到 30 台；⑤ 提高输出条数要同步提高 maxTokens 和硬筛补位上限，三处不同步会截断或候选不足。

## D-2026-12-05-07 推荐理由「符合你的筛选条件」没灵魂
- 现象（用户原话）：「你这个就是没有那种感情，你为什么是他？他的答案是符合你筛选条件，这是啥音（意思）？」截图里首选「为什么是它」和备选卡全是「符合你的筛选条件」。
- 根因：用户上一轮看到的 30 台页面，内置 AI 遇共享限流 429 未连上 → 走本地兜底；而我写的本地理由 `localPick` / 补足项全是模板套话「本地排序：符合你的筛选条件」，结果页也没有兜底替换 → 30 台机器理由千篇一律，完全没回答「为什么是它」。
- 修复：新增 `localRankWhy(x,ans,kind,idx,top)` + `mColorName()`：
  - 按用户题材给每个维度准备多条角度（画幅/像素/重量/对焦/连拍/防抖/卡口镜头群/直出口碑），按机型真实字段筛出可用角度，用 id 哈希偏移打散，30 台不重样、首选固定用最贴合那条。
  - 第二句讲预算贴合度/相对首选的差异（更省/更轻/换画幅路线），避免全页同一句。
  - 结果页首选与备选的 why 都做检测：AI 理由缺失或仍是套话时，自动用 localRankWhy 兜底。
- 验证：node --check 通过；Playwright 本地兜底渲染实测——首选「整机 387g，塞进小包就能走…；APS-C 机身，24.1MP…」、备选「XCD 卡口副厂头多」「换一种画幅思路（中画幅）」等，30 台理由有参数、有角度变化，套话残留 false、零报错、零溢出；截图 验证-本地理由版.png；APK 重签 1.0.01/10001、包内 HTML 核验含全部修改。
- 爆炸半径：新增 2 个纯函数 + `rankRun()` 两处 why 赋值 + `rankResultPage()` 两处兜底表达式。AI prompt、硬筛、品牌平衡、数据、原生壳均未动。
- 经验：① 本地兜底文案和 AI 主路径同等重要——限流时用户 100% 看到兜底，套话会直接毁掉信任；② 理由要回答「为什么是它」必须引用该机型区别于其他的真实参数，同一题材按机型字段选不同角度，并用 id 哈希打散避免周期性重复；③ 首选理由固定用最贴合角度、备选才打散，避免把最优卖点随机化；④ 兜底替换要用内容检测（正则匹配套话）而非只看空值，否则旧的坏理由会残留。

## D-2026-12-07-01 镜头清单打不开 + 预算策略偏弱 + 名单老 + 结果页单调
- 现象（用户原话+截图）：「详情页镜头清单又打不开了」「为什么是它内容太少，AI 给的话给一大堆详细分析，本地按本地逻辑」「预算不少但推的相机很弱，差大几千，机身控制在预算 80% 左右剩 20% 买镜头，没必要省钱」「名单奇怪，M50 Mark II 没见过，R 开头不错」「结果页太单调、写太少」。
- 根因：
  1. 镜头清单：详情页按钮 `data-act="fit-toggle"` 存在，事件里 `el('fitBox')` 找容器，但模板从未渲染 `fitBox` 元素 → `if(!box)return` 直接退出，点击无反应。原始源码即缺此元素（CSS `.fit-box` 还在），属历史遗留。
  2. 预算策略：精排 `hardPick()` 机身打分**完全没有预算维度**，只按画幅/视频/用途/品牌硬筛；候选池仅按 price<=P*1.15 过滤。预算 8000 和 5000 推同样的机器，8000 推 4313 的 M50（仅占 54%）——弱机因同分+品牌平衡被排上来。简略档 `mBudgetScore()` 理想值 62% 也偏保守。
  3. 名单老：预算贴合度加分只看价格，不看机型新旧 → 2016 年 Rebel T6、2020 年 M50 因价格凑巧贴近目标价拿高分，2023 年 R100 排在后面。
  4. 结果页单调：首选只有一句 why + 备选一行，无实质内容；AI prompt 限制 why≤35字，无详细分析字段。
- 修复：
  1. 详情页按钮后补 `<div id="fitBox" class="fit-box" hidden></div>`，事件绑定即恢复。
  2. `hardPick()` 机身加预算贴合度：目标价=预算×0.8，越接近加分越多（+20），偏低扣分；`mBudgetScore()` 理想值 62%→80%（固定镜头 78%→90%）。验证：预算 8000 首选从 4313 变 6480（81%）、20000 档推 15840（79%）。
  3. 机型新旧加权：y≥2024 +8 / ≥2022 +7 / ≥2020 +4 / <2018 -4。5000 档首选从 M50(2020) 变 R100(2023)，老 Rebel 全退榜；各档新机（Z50II/a6700/a7C II/ZR）上位。
  4. AI prompt 新增 `verdict` 字段（150–250字详细分析：题材命中具体参数+预算位置+真实取舍），`rankParse` 解析、`rankRun` 存状态、结果页 ≥60字时整段展开（14px 宽松行距）；本地模式仍用 `localRankWhy()` 参数理由，不伪造 AI 分析。结果页再加「这台的样子」六维速览（真实评分条），本地/AI 均显示。
- 验证：node --check 通过；Playwright 详情镜头清单点击展开 40 个（与截图一致）、按钮变"收起"；预算 5000/8000/12000/20000 四档实测首选价格占比 79%–86%、R100/a6700/a7C II 等新机入榜；AI verdict 模式 140 字完整渲染、本地模式自动回退短理由；结果页六维 6 行+29 备选卡、零报错零溢出；截图 验证-结果页丰富版.png；APK 重签 1.0.01/10001、25 webp、12 项修改包内核验全通过。
- 爆炸半径：详情模板加一个空 div + `hardPick()` 两处打分 + `mBudgetScore()` 两行 + prompt 加 verdict + rankParse/rankRun/结果页各一处 + 新增 `.mt-why-long/.mt-dims` CSS。器材数据、原生壳、动画、品牌平衡、标题样式未动。
- 经验：① 按钮事件与 DOM 元素必须成对检查——历史遗留的「事件找得到容器但模板从不渲染」会让点击静默失效，Playwright 点一下就能验证；② 排序打分必须覆盖用户真正在意的维度（本例预算），否则硬筛+品牌平衡会把"价格凑巧合适"的弱机推上来；③ 价格贴合度之外要加机型新旧加权，否则老机靠低价霸榜；④ AI 详细解读和本地兜底要分明——AI 给 verdict 长文、本地给参数短理由，不能让本地伪造 AI 分析；⑤ 用户说"单调/写太少"要补真实内容（六维评分/详细理由），不是补废话小字。

## D-2026-12-07-02 配镜结果页不统一 + 问卷点下一步烦 + 品牌标全丢
- 现象（用户原话+截图）：「配镜界面 AI 推算完的界面不好看，要和配机身界面一样」「配机身做选择题点下一步非常麻烦，点选项就自动切下一步，第一个多选等一会再切」「很多机身品牌标都消失了，你搞的吧，给我补上」「对比页面机身那堆标也消失了，要和前面对齐」。
- 根因：
  1. 配镜 AI 结果用 `camAiHtml` 里朴素的 `pk-aipick` 列表（分数条+理由+取舍），而配机身精排结果页 `rankResultPage` 是「首选大卡+合拍率环+为什么是它+六维速览+备选卡」，两套视觉不统一。
  2. 问卷每题都要手动点底部「下一步」按钮，没有点选项自动切题。
  3. **品牌标白块（真 bug）**：未收录品牌走 `brandHashColor()`，返回空格分隔的 `hsl(227 38% 31%)`；SVG data URI 的 `<text fill>` 用的是它，桌面 Chromium 支持但真机旧 WebView 的 SVG 渲染器不认空格 hsl → fill 失效 → 白底白字变成空白块。FOXEER/RUNCAM/CADDX/MIO/70MAI/ROLLEI 等全中招；SONY/CANON/KODAK/YI/NIKON 在 BM 表用 #hex 才正常。另：纯中文品牌（禄莱/凌度）`brandMark()` 因去掉非 A-Z0-9 后为空返回「·」，也是白点。
  4. 对比弹窗 `cmpRow()` 用通用线框相机图标 `ico('camera')`，而对比槽位和器材页用 `brandTile`，UI 不一致。
- 修复：
  1. 新增 `camAiResultHtml(c,pool,left,f)`：把 AI 镜头 picks 映射成统一结构，用 `rankResultPage` 同款 mt-* 组件渲染（首选大卡+合拍率环+为什么是它长文+取舍+radarVals 六维+带序号备选卡），`camAiHtml` 的 AI 分支改调它；`.pk-rank-res` 覆盖 `.mt` 整页 padding/min-height 以嵌入 `.pk-ai` 容器。六维条直接 `style="width"` 避免 data-w 动画依赖。
  2. 新增 `mtAutoNext()` 全局计时器：第一题多选 1.1s（连选时每次重置，停手自动切），其余单选 240ms 自动切，最后一题自动接 rankRun；`mt-scene/mt-opt/mt-budget` 三个事件末尾调用；step 快照判断防重复跳。
  3. `brandHashColor()` 改用 `hsl2hex()` 转成 #hex；新增 `hsl2hex(h,s,l)`；`brandMark()` 纯中文品牌取前 2 个汉字。
  4. `cmpRow()` 改 `brandTile(x.b,'sm')`；`.pick-row>.tile` 去边框避免品牌标外多一圈。
- 验证：node --check 通过；Playwright 实测——多选选后 1.3s 自动进 step1、单选 500ms 进 step2；11 个曾白块的品牌全部 #hex 且中文取 2 字、SVG text fill=#hex；对比弹窗 60 行全品牌标零相机图标；配镜 AI 结果含首选大卡/环/长理由/6 维/5 备选卡、旧样式已移除、零溢出；全路由零 pageerror；截图 验证-配镜AI结果页.png；APK 重签 1.0.01/10001、25 webp、14 项修改包内核验全通过。
- 爆炸半径：新增 camAiResultHtml/hsl2hex/mtAutoNext 3 个函数 + camAiHtml 一处分支替换 + 3 个问卷事件加调用 + brandHashColor/brandMark/cmpRow 各改函数体 + 2 处 CSS。器材数据、原生壳、精排打分、AI prompt 未动。
- 经验：① 真机 WebView 的 SVG 渲染器比桌面 Chromium 旧——data URI SVG 里颜色一律用 #hex，禁用空格 hsl()，否则 fill 静默失效变成白块，这种 bug 桌面测不出来必须查生成文本；② 纯中文标识经过「只保留 A-Z0-9」的清洗会变空，要单独分支处理中文；③ 用户说"点下一步烦"就是要点选自动跳，多选留长延时+每次重置、单选短延时、最后一题直接提交；④ 同类型结果页要复用同一套组件，否则用户一眼看出"不好看/不统一"；⑤ 嵌入已有 padding 容器的整页组件要用覆盖类去掉外层 padding/min-height，避免双层留白。

## D-2026-12-07-03 结业前全量质检：1 个竞态 bug 修复 + 三项压力测试通过
- 触发：用户要求「把源码拷出来，用 AI + 模拟器重过一遍，压力测试，查找代码漏洞，基本结业」。
- 静态审查：装 eslint/acorn 受限于 npm 远程禁用，改用 react-scripts 内置 acorn 写 AST 作用域检查器（修正 FunctionDeclaration 参数收集后）——439 函数、1328 声明名、1371 引用名，未定义变量仅剩 getComputedStyle/matchMedia（浏览器原生 API，KNOWN 名单误报）。结论：JS 无未定义变量漏洞。
- AI 审查（独立 Explore 代理，上下文隔离）：找到 1 个确凿竞态 bug。
- 【真 bug】`mtAutoNext` 计时器在 `match-back` 的 step≥6 分支未清理：
  - 触发：详细档第 7–10 题点选项后 240ms 内点顶部返回。该分支只置 state.pm='' 并 go('pick')，既不清计时器也不改 step。
  - 后果：timer 到期时 step 未变、mtReady 为真 → 第 7–9 题 step++ 把「返回」变「前进」；第 10 题强制 rankRun('cam') 启动精排覆盖当前页。
  - 修复：抽 `mtCancelAuto()`；在 match-back/mt-next/mt-mode/mt-edit 开头调用，并在 `mtReset()` 内统一调用（覆盖全部 6 处 mtReset 调用点，含切 tab 的 resetPageStates）。
  - 验证：详细档第 7 题点选项+立即返回，400ms 后 step 仍=6、回到配器材首页、rank=false、timer=null、零报错；自动跳题功能回归正常。
- 模拟器全流程（Playwright 390×844）：5 路由零溢出；6 题走完到结果页（step=6 有 rank）；详情页镜头清单展开 120 项；对比弹窗 60 行全品牌标；我的页 73 按钮；零 pageerror。
- 压力测试：路由快速切换 200 次无错；场景连点 50 次状态正确无计时器泄漏；结果页反复渲染 20 次稳定 29 卡；品牌标批量 500 正常；大数据排序 6 组候选池 47–50；镜头清单连点 50 次状态正确；终态零 pageerror、计时器已清理。
- 交付：结业版源码 Lens-Atlas-结业版-源码.html；APK 重签 1.0.01/10001、25 webp、v2+v3 签名、包内 HTML 与结业版源码 MD5 完全一致（c3644f09...）、14 项修改核验全通过。
- 经验：① 自动延时跳题这类「计时器改状态」的逻辑，必须在所有「离开当前状态」的动作（返回/重来/切 tab/改档）统一取消计时器，最好下沉到 reset 函数里一次性覆盖全部调用点；② 独立的 AST 作用域检查器能低成本证明无未定义变量（比逐个页面点更宏观），注意函数声明的参数也要计入作用域；③ 压力测试里「连点同一开关」会出现偶数次回到原状态，是正常 toggle 语义不是 bug，别误判；④ 结业交付用 MD5 校验包内 HTML 与源码副本完全一致，能杜绝「源码改了但 APK 没同步」的低级失误。

## D-2026-12-07-04 MQTT 远程推送系统：手写协议起点偏移 bug + 发布端 retained 竞态
- 触发：用户要求做 MQTT 实时推送（主数据库/二手库/作者公告三通道），App 端接入 + 重打包。
- 【真 bug 1】手写 MQTT 客户端的剩余长度解码起点偏移一位：
  - 现象：App 连接成功、收到 PUBLISH（type=3, 2850 字节）、topic 正确，但 payload 长度为 0，公告永远不落地。
  - 根因：MQTT PUBLISH 报文第 0 字节是固定头，剩余长度从第 1 字节开始（`decLen(a,1)`），代码误写成 `decLen(a,2)`，跳过第一个长度字节 0x9F，把第二个字节 22 当成完整长度 → topic 读取错位 → payload 空。
  - 修复：`decLen(a,1)`；补协议层单测（encLen/decLen/str/readStr 边界值 + 往返）。
  - 验证：e2e 真 Chromium 收到 retained 公告落地（version/author/news 正确）、零 pageerror。
- 【真 bug 2】发布端 clear→publish 连续执行时 retained 丢失：
  - 现象：`push.py clear announcement` 紧跟 `publish`，读回无 retained；单独 publish 后等待则正常。
  - 根因：EMQX 公共集群对同一 topic 的 retain 覆盖有最终一致性延迟，清空空消息晚到覆盖新发布。
  - 修复：publish 自带读回校验 + 最多 3 次重试（每次 publish 后独立连接读回比对，一致才返回）；明确「覆盖旧值直接 publish 即可，无需先 clear」。
  - 验证：clear→publish→status 连续执行，retained 稳定落地（实测第 3 次校验通过）。
- 【坑 3】测试环境无头 Chromium 对 broker.emqx.io:8084 的 WSS 证书校验失败（ERROR），加 `--ignore-certificate-errors` 后正常；真实 Android WebView 通常信任该 CA，但老设备证书库可能过期 → 静默回退本地缓存，不影响 App 使用（已写入使用说明风险项）。
- 【坑 4】用完整 build.sh 重建会丢 25 个 webp 且包名变成 com.lensatlas.app（构建 assets 只有 index.html）。改用「以原包解压目录 work/ 为基底、只替换 index.html、保留 AndroidManifest+webp+resources.arsc」重新压缩签名，恢复包名 com.jiathyme.lensfinder 与 25 webp。
- 交付：MQTT 客户端约 5KB 零依赖（不引 200KB mqtt.js），全包 try/catch 兜底不白屏；公告走现成 NEWS/openNews 机制，设置页「关于」加入口 + 内嵌兜底公告；发布端 push.py（publish/clear/status/listen）；使用说明.md；APK 重签 1.0.01/10001、25 webp、v2+v3、包内 HTML 与源码 MD5 一致（30844f3c...）。
- 爆炸半径：HTML 仅在脚本尾部追加 LA_MQTT 客户端块 + NEWS 数组首插 1 条公告 + 设置组加 1 入口 + news 分发加兜底；原有数据层/AI/UI/APK 壳未动。
- 经验：① 手写二进制协议（MQTT/CoAP 等）的变长字段起点必须先对照报文格式逐字节核对，单测「编解码往返通过」不等于「映射到报文的正确偏移」，要在真实报文字节流上端到端验证；② 公共 broker 的 retain 覆盖/删除有最终一致性，发布必须带读回校验闭环重试，不能假设 publish 返回即落稳；③ 「覆盖旧值」用 publish 新 retained 即可，不必先 clear（clear+publish 反而引入竞态）；④ 重打包 APK 时以「已验证的旧包解压目录」为基底只换目标文件，比从构建脚本全量重建更能保住壳配置（包名/图片/权限）。

## D-2026-12-07-05 官方公告不明显 + 旧资讯智障 + 600D/750D 搜不到 + OOBE 不同步公告
- 触发：用户反馈「官方公告过于不明显，剩下那两个公告很智障要删；佳能 600D/750D 找不到，太不全；公告要在首次打开 OOBE 中同步」。
- 【根因 1：600D/750D 搜不到】不是数据缺失，是别名表缺国际型号名：数据源用美规名收录（600D=Rebel T3i、750D=Rebel T6i），dataAliases 只收了 T3i/T6i 没收 600D/750D。实测 dataPack 里 600D/750D/700D/650D/800D 均 0 条，但 Rebel T3i/T6i/T5i/T4i/T7i 都在。
  - 修复：按权威对照（caminfo/Adobe Lightroom 支持表）补 31 条别名（300D~850D、100D/200D/250D、1000D~2000D、Kiss 日规名），国际型号/Kiss 名 → 美规 Rebel 名；并优化 qAliasExpands 支持「查询包含别名 key」（Canon 600D 也能命中）+ 提升别名精确匹配分数到 96（让 T3i 排在 HS600D/卡西欧之前）。
  - 验证：600D→Canon EOS Rebel T3i 排第一、750D→T6i、700D→T5i、800D→T7i、Canon 600D→T3i 全命中。
- 【根因 2：旧资讯智障】NEWS 内嵌 5 条旧导购文（转接环/二手成色/MTF/定焦），首页 slice(0,3) 显示官方公告+2 条旧的。
  - 修复：NEWS 只留官方公告 1 条；hydrateCache/applyBundle 的 news 加载加过滤（只留 id 以 notice- 开头的），防止本地/云端缓存把旧条目带回。
  - 验证：NEWS length=1，id 仅 notice-beta-20261207。
- 【改动 3：公告更明显】首页资讯条目加金色「官方」徽章 + 橙色标题；设置页入口保留。完成后首页只剩一条高亮公告。
- 【改动 4：OOBE 同步公告】OOBE 完成页（step5「好了，开始吧」）加官方公告卡片（标签/日期/标题/摘要/署名），内容从 NEWS 动态读取（远程推送更新后新装 App 也显示最新）；加 .ob-notice 系列 CSS。修一个真 bug：推送公告的 author 在 payload 顶层不在 news 项里，applyAnnouncement 合并时丢署名 → 注入顶层 author 到每条 news。
  - 验证：Playwright 走完 6 步，step5 截图确认公告卡片显示正常（验证-OOBE公告.png）；落地后 NEWS[0].author=Lens Atlas 开发团队。
- 交付：公告重新推送一次（retained 校验通过）；APK 重打包 1.0.01/10001、25 webp、包名 com.jiathyme.lensfinder、v2+v3 签名、包内 HTML 与源码 MD5 一致（da2a3421...）；全路由零溢出零 pageerror。
- 爆炸半径：NEWS 数组精简、qAliasExpands+qScore 两函数、别名 JSON 块、applyAnnouncement/hydrateCache/applyBundle 各一处、announceBlock 一处、OOBE step5 bodyHtml+CSS 一处。数据层/AI/精排/APK 壳未动。
- 经验：① 「数据不全」类投诉先查数据源里是不是换了个名字（同型号不同地区命名差异，如美规 Rebel/日规 Kiss/国际型号），别急着加数据；② 别名表要覆盖用户常用叫法（国际型号名），且查询展开要支持「品牌+型号」多词；③ 别名匹配分数必须高于无关子串命中，否则正确机型排在杂牌后面；④ 缓存恢复路径（hydrateCache/applyBundle）也要同步加过滤，否则本地旧缓存会把删掉的东西带回来；⑤ payload 顶层字段（author）合并进数组项时要显式注入，否则依赖兜底值掩盖问题；⑥ 走 OOBE 多步流程的 Playwright 测试，点击后要等渲染完成再取状态，同一次迭代里点完同意又点下一步会因旧快照误触发跳过。

## D-2026-12-07-06 OOBE 进入关卡 + 机型中国区型号显示
- 触发：用户要求「进入 Launcher 前必须弹公告、从顶滑到底才能进；去掉完成页常驻进入按钮；加提示语『点击作者公告，滑到最底部进入 Launcher』；按钮藏到公告最底下；600D 等直接显示 600D（中国区）」。
- 【改动 1：OOBE 公告关卡】完成页（step5）去掉 foot 常驻「进入 Lens Atlas」按钮，改为：标题 + 提示语 + 可点公告卡片；点卡片 → noticeHtml() 展示公告全文（从 NEWS 动态读，932 字分段），最底部放「进入 Lens Atlas」按钮（初始 disabled「请向下滑动，读完公告」），滚动检测 checkReadEnd() 在 scrollTop 到底（gap<=6）时解锁并高亮；内容不足一屏直接解锁防卡死。back/系统返回在读公告时先退回完成页步骤；open() 重置 noticeRead。
  - 坑：Playwright 测试 OOBE 推进多次失败，根因是 splash 在 1150ms 后自动 OOBE.open()（shouldAuto=true）与手动 open 竞争，step4 时被重置回 step0。解法：用全新 context 让 splash 自然引导，不手动 open。
  - 验证：完成页无按钮有提示语→点公告展开全文→初始禁用→滑到底解锁→点击进入应用，零 pageerror；三张截图 验证-OOBE关卡1/2/3.png。
- 【改动 2：机型中国区型号】dataPack 21 个 Canon Rebel 美规名改中国型号名（T3i→600D、T6i→750D、SL2→200D 等），id 保持原样（C175_canon_eos_rebel_t3i）；good/bad 描述里的旧名同步替换；dataAliases 50 条 value 更新 + 补 22 条美规简称（t3i/rebel t3i 等→中国型号）。
  - 【真 bug】改完后搜 600D，HS600D 等杂牌排在 Canon EOS 600D 前面：qScore 对两者都给 88（name 子串命中），别名展开因 `if(!s||s<60)` 根本不执行。修复：qScore 开头加纯型号精确匹配特判 `/^[0-9]{3,4}[a-z]?$/.test(q)&&new RegExp('[ -]'+q+'$').test(ln)` → 108 分，让 Canon EOS 600D 排第一。
  - 验证：600D/750D/700D/650D/800D/200D/100D 搜索 Canon EOS xxxD 均排第一；T3i/Rebel T6i/kiss x5 老名也能命中；全文 Canon EOS Rebel 残留 0；21 个中国型号机型在库。
- 交付：APK 重打包 1.0.01/10001、25 webp、包名 com.jiathyme.lensfinder、v2+v3 签名、包内 HTML 与源码 MD5 一致（fd0fcbc6...）；5 路由零溢出零 pageerror；主脚本 node --check 通过。
- 爆炸半径：OOBE 闭包（变量+2 helper+foot/render/onClick/back/open+CSS）、qScore 一处、dataPack dataAliases 两个 JSON 块。数据核心/AI/精排/APK 壳未动。
- 经验：① 引导流程里若有「splash 定时自动 open」这类机制，Playwright 手动 open 会与之竞争导致 step 被重置——测试应让自然流程走完，或先移除 splash 并确保自动 open 不会二次触发；② 展示名区域化（美规→中国型号）只改 name 字段、保留 id，可保住收藏/对比/AI 内部引用不失效，但别名表 value 与描述的旧名要一起换；③ 纯型号查询要加「型号段精确匹配尾部」的加分规则，否则杂牌型号含同样数字串时会靠稳定排序霸榜；④ 别名展开有 `s<60` 门槛时，高精度别名分数仍可能被普通子串命中（88）挡在门外，需从评分入口而非展开分支解决。

## D-2026-12-08-01 作者署名改酷安 @加载Zimi + 桌面/设置 Bug 反馈 + 外链被原生壳拦截
- 触发：用户要求「以后作者名称改成酷安艾特加载 Zimi；把 Bug 反馈放到桌面，点击自动跳浏览器打开作者链接，通过浏览器跳酷安/关联启动；这件事也放设置里，通过酷安反馈」。
- 二维码解码：`https://www.coolapk.com/u/37033433?from=qr`（酷安 UID 37033433，用户名 jia_thyme），OpenCV QRCodeDetector 解出；pyzbar 因缺 libzbar 不可用，改用 cv2 直接解码成功。
- 【根因：外链点击无效】最终 APK 壳 `MainActivity$Client.shouldOverrideUrlLoading()` 无条件 `return true`，拦截所有 URL 加载且什么都不做 → 任何 `<a href>` / `location.href` 外链在 App 内都打不开浏览器。
  - 修复：用 apktool 2.9.3 反编译最终包，只改 `MainActivity$Client.smali` 一个方法：http(s)/coolapk:// 前缀走 `ACTION_VIEW` + `Uri.parse` + `FLAG_ACTIVITY_NEW_TASK` 调 `startActivity`，其余仍拦截；捕获 ActivityNotFoundException 兜底。dex 反编译核对：setData/startActivity/ActivityNotFoundException 三处齐全。
  - 注意：不能用 apkbuild/build.sh 全量重建（会丢 25 webp、包名变 com.lensatlas.app）；必须以最终包反编译目录为基底，重建后 zipalign + 原 lensatlas.jks 重签（v2+v3，证书指纹不变）。
- HTML 改动（最小侵入）：内置公告 author 与 OOBE 两处兜底署名共 6 处统一改「酷安 @加载Zimi」；公告正文反馈句补「到酷安 @加载Zimi」；`renderHome()` 首屏操作区下加一张「Bug 反馈」白卡行；设置「关于」组加「Bug 反馈 / 通过酷安反馈给作者」；新增 `COOLAPK_URL` + `openCoolapk()`（有原生桥时 location.href 触发 ACTION_VIEW，纯浏览器时 window.open 新标签兜底）；点击分发加 `bug-feedback` 分支。
- MQTT 公告 payload（announcement.json/md）同步改署名与反馈句、版本升 2026.12.08-01，publish 并读回校验通过；status 显示 retained 2852 B、author 正确。
- 验证：node --check 通过；Playwright 390×844 桌面入口 1 个且可见、普通浏览器路径 window.open 拿到正确 URL、原生路径 location.href 触发同源请求、设置入口 1 个、零横向溢出、零 pageerror；截图 verify-home-feedback.png / verify-settings-feedback-bottom.png。APK badging=1.0.01/10001、包名 com.jiathyme.lensfinder、25 webp、v2+v3、证书 SHA256 不变、包内 HTML MD5=0d277215... 与源码一致。
- 爆炸半径：HTML 5 处小改 + 1 helper；smali 1 个方法；MQTT payload 2 文件；数据层/AI/精排/OOBE 关卡/25 webp/原生其它配置未动。
- 经验：① WebViewClient 的 `shouldOverrideUrlLoading` 无条件 return true 会静默吃掉所有外链，这类「点击没反应」必须先查原生壳而不是 JS；② 修原生壳要用 apktool 从「已验证的最终包」反编译，只改目标 smali，切勿跑早期 build.sh；③ 外链助手要双路径：原生桥走 location.href 交给 ACTION_VIEW，纯浏览器走 window.open，桌面测试与真机行为都能覆盖；④ 二维码解码优先 cv2.QRCodeDetector，pyzbar 依赖系统 libzbar 在无 apt 环境常不可用。


## D-2026-12-08-02 署名文案校正为「酷安@jia_thyme」
- 触发：用户把上一轮的署名明确为「酷安@jia_thyme」（不是「酷安 @加载Zimi」）。
- 改动：源码 7 处、MQTT payload json 4 处 / md 2 处统一替换；公告重新 publish 并读回校验（2844 B，author=酷安@jia_thyme）；APK 用已打外链补丁的 apkpatch 基底只换 index.html 后重签。
- 验证：Playwright AUTHOR=酷安@jia_thyme、桌面/设置入口与两条跳转路径均保持正常、零溢出零报错；APK 1.0.01/10001、包名与 25 webp 不变、v2+v3 通过、包内 HTML MD5=d7ce3497... 与源码一致。
- 经验：用户给的署名文案要逐字照抄，不要用二维码页显示的用户名或昵称自作主张改写。


## D-2026-12-08-03 官网落地页：3 个真 bug（品牌条正则 / 装饰层撑宽文档 / 中文孤行）
- 触发：用户要求「给这个软件做一个网页，用最高级的动画，大量光影，审美要在线」，并说「20 的平方」→ 光点数量取 400。
- 产出：/workspace/Lens-Atlas-官网.html（单文件 38KB，零外部依赖，离线可开）。光影层：极光 4 团 blur 渐变 + 网格 + 光标聚光 + 400 光点粒子画布（近邻连线、鼠标排斥、滚动视差、页面隐藏暂停）+ 噪点；首屏镜头光圈装置（conic 光束旋转 + 4 层呼吸环 + 玻璃球）；标题渐变揭示、滚动揭示、3D 倾斜光斑卡、计数滚动、时间轴光束、磁吸按钮；prefers-reduced-motion 全量兜底。
- 【真 bug 1】品牌条宽度动画抛 TypeError：把 `--w:100%` 写进 inline style，再用 `getAttribute('style').match(/--w:([\d.]+%)/)` 读回；浏览器会把自定义属性序列化成 `--w: 100%`（冒号后带空格），正则带 `\s` 未容忍 → match 返回 null，8 条全部报错、条形永远 0%。
  - 修复：改用 `data-w` 属性传值，JS 直接 `i.style.width = i.dataset.w`，删掉正则解析。
- 【真 bug 2】移动端横向溢出（scrollWidth 411/448 > 390）：根因是 `.iris .beam` 带 `filter: blur(26px)` 且在旋转，其包围盒（412px）超出视口；fixed 装饰层 `.aurora`（inset:-25%）也在撑 scrollable overflow。
  - 修复：所有 fixed 装饰层收进一个 `.bg{position:fixed;inset:0;overflow:hidden}` 裁剪容器；`.hero` 加 `overflow:hidden`。复测 390 与 1440 双视口 scrollWidth == clientWidth。
- 【真 bug 3】中文孤字孤行：首屏描述与 CTA 段落出现「本机」被拆行、「上——都很有用。」独占一行。修复：`text-wrap:balance`（标题/描述/CTA 段落）。
- 审美复核（截图四轮）：功能卡从 auto-fit 4+2 改成显式 3 列；卡片加深色玻璃底（rgba(9,9,15,.62)+backdrop-filter）保证正文可读；首屏文字后加径向压暗层；窄屏光点 alpha×0.55，避免和正文抢对比。
- 验证：Playwright 1440×900 + 390×844 双视口——零 pageerror、零 console error、零横向溢出、18 个 reveal 全触发、计数到 2852/1388/4856/30、8 条品牌条展开到位；外链仅酷安作者页（APK 用同目录相对路径）。
- 经验：① 读回 inline style 里的自定义属性做解析是脆的（浏览器会规范化空格），数据要传就用 data-* 属性；② 任何带 filter/旋转的装饰元素都会撑大 scrollable overflow，装饰层必须放进裁剪容器；③ 中文排版必须加 text-wrap:balance，否则必然出现孤行；④ 粒子层压在正文下时要在窄屏降亮度并给正文加压暗层，否则「光影多」会变成「读不清」。


## D-2026-12-08-04 官网改 16:9 + 配色对齐图标 + 真实截图 + 录屏
- 触发：用户要求「官网做 16:9 版本；颜色要和图标/主题相同，现在太艳；缺少大量实际截图，用浏览器跑真实 App 套上去；功能介绍太少；做完录屏发抖音/B站」。
- 改动：
  1. 画布：改成固定 1920×1080 设计稿 + `transform:scale()` 等比缩放，任何窗口都是完整 16:9（移动端 390 宽时为 390×219 居中）。
  2. 配色：全部换成 App 主题变量 `--accent #3f6bf0` / `--accent-2 #7b5cf0`（图标为蓝紫渐变），删掉旧版粉 `#ff4d9d`、青等高饱和色。自动化配色审计：遍历全元素计算色，粉/青/橙高饱和命中 0。
  3. 真实截图：用 Playwright 以 390×844@3x 真实跑 App 源码，走真实点击路径截 34 张（OOBE 公告、桌面、四种配法、快速/详细问卷 12 题、AI 精排 30 台结果、机身详情、镜头清单、对比 4 台、搜索 600D、二手行情、我的、设置），压成 27 张 780 宽 JPEG（13.2MB→2.6MB）放 `site-assets/shots/`。
  4. 功能介绍：从 3 条扩到 6 大功能行（提问 / 排序 / 查证 / 抉择 / 配套 / 兜底），每行三台手机装置 + 3 条要点 + 3 个指标卡，另加四步流程、8 品牌条、三通道同步、CTA。
  5. 录屏：CDP `Emulation.setVirtualTimePolicy` 逐帧推进虚拟时间 + 每帧截图（确定性，不靠实时录屏），2136 帧 / 71.2s / 30fps。
- 【真 bug 1】截图资源 404：官网与 App 源码都引用相对路径 `img/*.webp`、`icons/*.webp`，但 `/workspace` 下没有这些文件 → 采集截图时卡片背景全空。修复：从 APK 解出 `assets/img`（15 张）与 `assets/icons`（12 张）到 `/workspace/img`、`/workspace/icons`。
- 【真 bug 2】装置区标签被手机压住：`.fdev .tagrow` 是 `position:absolute;bottom:6px`，而主手机 `.phone.main` 高 714px 几乎占满 780px 容器，标签与手机底部重叠。修复：容器加 `padding-bottom:56px`、主手机缩到 318×688、标签改深色实底 + `z-index:6`、侧手机上移/下移错开。
- 【真 bug 3】ffmpeg 无 libx264：沙箱 ffmpeg 编译时未带 x264，`-c:v libx264` 报 `Unknown encoder`。修复：改用 `libopenh264`（同为 H.264 High profile，抖音/B站通用）。
- 【真 bug 4】首次合成 pix_fmt=yuvj420p（全范围）：部分平台会偏色。修复：加 `scale=...:in_range=pc:out_range=tv,format=yuv420p` + bt709 标记，重编后 `pix_fmt=yuv420p`、`color_range=tv`。
- 验证：
  - 官网 Playwright 三视口（1920×1080 / 1366×768 / 390×844）：画布 ratio 均为 1.7778、零横向溢出、23 张截图全加载、零 4xx、reveal 77/77、遮罩 2/2、计数 [2,852 / 1,388 / 4,856 / 30]、8 条品牌条到位、流程光束 --beam=1、无粉青橙、外链仅酷安、零 pageerror。
  - 视频：`ffprobe` 确认 h264 High / 1920×1080 / yuv420p / color_range=tv / 30fps / 2136 帧 / 71.2s / 63MB；抽 6 帧（2/12/24/40/56/68s）人工复核无残影、无压缩瑕疵、文字清晰。
- 经验：① 录屏要确定性就别用实时录屏——CDP 虚拟时间 + 逐帧截图能保证每帧精确推进（实测 rAF / setTimeout / performance.now / CSS 动画全部跟随 budget）；② 合成前先 `ffmpeg -encoders` 确认编码器可用，别假设 libx264 存在；③ 全范围 JPEG 序列直接编码会得到 yuvj420p，要显式转有限范围 yuv420p；④ 自动化配色审计比肉眼可靠——遍历 computed style 判色相能挡住「看着还行其实偏粉」；⑤ 真实截图必须走真实点击路径（data-v / data-act 要读源码确认），直接调内部函数会漏掉渲染差异。

## D-2026-12-08-05 演示形态重做：滚动长页 → 19 页放映式（含录屏）
- 触发：用户否掉上一版滚动长页——「视频往下滑就切乱页，下一行只写一半，问题挺多」；要求苹果发布会/南孚外网版那种流畅感、优秀审美、结构清晰、能看清做了什么，并做成可放映的 PPT 式演示。
- 形式：/workspace/Lens-Atlas-产品演示.html，19 页固定 16:9（1920×1080 设计稿等比缩放），一页一屏、body 不滚动，键盘/点击/滚轮/滑动切页；录屏 117.1s / 1080p30 / H.264 High / 7.4MB。
- 叙事结构（三幕，解决「结构混乱」）：
  1) 问题 → 本质 → 界面（是什么、凭什么）
  2) 它怎么想：四步流程 → 数据底座；它做什么：六个能力（提问/排序/查证/抉择/配套/兜底）
  3) 它怎么活下去：单文件+原生壳 → 三通道更新 → 二手价边界 → 结尾
  每页只讲一件事，标题一句、要点三条、指标三个，不再把内容堆在同一屏里靠滚动发现。
- 【真 bug 1】滚轮惯性连跳：原来「阈值 60 + 冷却 820ms」在长惯性下仍会连跳两页。改为手势锁——手不停就一直锁，抬手 300ms 才解锁；实测单次大幅滚轮 = 1 页，连续惯性burst 期间不再前进。
- 【真 bug 2】特写卡硬切半截文字：`.pane` 固定 700px 高 + 底部 mask，把「Canon PowerShot V1」标题和说明栏切成两半，标题胶囊还压在切口上（正是用户最反感的「只写一半」）。改为：按内容重新裁切（rank 780×1002 / compare 780×950），标题移出卡片做卡上标签，mask 从 62% 起柔化。
- 【真 bug 3】中文标题遮罩上推出现「半截字」：`.h* .w{overflow:hidden}` + `translateY(112%)` 对拉丁字母是高级感，对汉字会在 0.6s 内显示被横切的上半截。改为浮现（opacity + 上移 22px + blur 收敛），永不切字。
- 【真 bug 4】侧机贴边/与主机重叠：侧机 `right:0` 只留 13px 边距；第 8 页因主机居中导致与侧机重叠 25px。统一为侧机 `right:44px`、主机 `margin-right:110px`，三页坐标实测一致（主机 1139–1491 / 侧机 1520–1756）。
- 【真 bug 5】尾页 CTA 紧贴正文：`.cta` 缺 margin（后来加样式时漏了）。补 46px 上边距，段落宽度放到 1000px 避免「你要 / 什么」断行。
- 【真 bug 6】文案数据错：此前文档与口播稿写「12 题问卷」，源码 `mtTotal()` 实为 `mode==='detail'?10:6`。改为「快速 6 题 / 详细 10 题」。
- 【真 bug 7】页数与录制时序不同步：插入「界面」页后总页数 18→19，录制脚本 DUR 仍是 18 项，会导致最后一页被截断。改为按页维护时序表并校验长度。
- 录屏方法：CDP `Emulation.setVirtualTimePolicy` 冻结虚拟时间，逐帧 advance 33ms + 截图，JPEG 直接管道送 ffmpeg（不落临时帧，省 800MB 磁盘、也避免两次编码）。切页按帧号触发，不依赖墙钟。
- 验证：
  - 布局：19 页程序化遍历每个可见元素与画布边界，零越界；19 张截图逐张人工复核；`document.scrollWidth==clientWidth==1920`、`scrollHeight==clientHeight==1080`（页面根本无法滚动）。
  - 交互：滚轮单次 = 1 页、连续惯性不越页、键盘 →/← 正常。
  - 成片：ffprobe h264 High / 1920×1080 / yuv420p / color_range=tv / 30fps / 3513 帧 / 117.1s；按每页中点抽 19 帧逐一核对，无缺页、无半截、无空图；过场连续 13 帧核对，黑场仅 1–2 帧，无两页文字重叠。
- 经验：① 「一页一屏 + 过黑场」是文字型演示唯一稳的转场——交叉淡入必然出现两页文字叠影；② 中文标题不要用遮罩上推，汉字方块字会被横切；③ 截图特写别用「固定高度 + 裁切 + 渐隐」，一定要按内容裁，切口落在卡片边界；④ 录屏按帧号驱动切页，比按虚拟时间戳判断更稳，不受 advance 取整误差影响；⑤ 页面数与录制时序表必须同源，插页后要同步。

## D-2026-12-08-06 演示稿重做：真机模拟器 + 动画时钟与成片时间轴脱钩的根因修复
- 触发：用户否掉上一版演示稿——「不太好看 我说像那种手机模拟器的感觉很好 需要增加动态和光影 该强调强调」。
- 形式：/workspace/Lens-Atlas-产品演示.html（63.8KB 单文件，19 页 16:9 放映式），成片 /workspace/Lens-Atlas-产品演示-16x9.mp4（3829 帧 / 127.6s / 1920×1080 / 30fps / H.264 High / yuv420p / bt709）。
- 视觉系统（按「手机模拟器」重做）：钛金属渐变中框（52px 圆角）+ 实体侧键（.frame::before/::after）+ 圆角内屏 + 玻璃反光扫光（.glass::after，7.5s）+ 屏幕溢光（.bloom）+ 地面光斑（.pool）+ 投影（.cast）+ 场景体积光（.shaft）+ 辉光漂移（.glow，13s）+ 环形旋转（.ring，26s）+ 呼吸光（.breathe，6.5s）。
- 真实长页：5 条零缺陷真实长页（camlist / brand / detail / compare / settings，webp 共 923KB）。抓取方案=整页渲染（把内层滚动容器展开为文档流）+ fullPage 截图 + killSticky + 全局禁动画 + `content-visibility:visible`——`content-visibility:auto` 是长页空白+滚动高度跳变（5386→4880→4374→3960）的真凶；brand 高度超 Chromium 16384 位图上限，限制 60 条渲染。
- 强调机制：focus 标注框用**百分比**定位在 track 坐标系内（随内容滚动，始终精确），框住雷达图 / 四台机身表头 / 品牌列表首两行；配 callout 说明卡片。
- 【真 bug 1·核心】动画时钟与成片时间轴脱钩，滚动快 4 倍：
  - 现象：成片里第 11 页滚动 6.4s 就滚完全程并在 7.2s 后跳回顶部；抽帧实测速率 ≈500px/s，而设计是 155px/s。
  - 根因：**CSS transform 动画被提升到 compositor 线程，其时间源是真实时钟的渲染帧时间戳**，不是虚拟时钟。逐帧截图每帧要花 117–290ms 真实时间，动画因此相对成片时间轴加速 3.4–4.7 倍。
  - 排查中的五个陷阱（都曾导致误判）：
    ① `Animation.currentTime` 读数跟随**主线程**虚拟时间，与 compositor 上的实际渲染结果脱节 → 拿它验证会得到「逐帧零偏差」的**假阳性**（真值是 3.6 倍速）。必须用 `getComputedStyle(track).transform` 的实测位移来验。
    ② `Animation.currentTime` 在 `--deterministic-mode` 下恒为 0（timeline 冻结），差值恒 0，同样是假象。
    ③ Playwright 的 `page.screenshot()` 会等待渲染稳定，在虚拟时间下触发真实时钟渲染帧，污染动画时间线 → 必须改用 CDP `Page.captureScreenshot` 直抓（实测 advance 1.2ms / evaluate 1.1ms / 截图 289ms）。
    ④ WAAPI 接管方案（`animation-play-state:paused` + 每帧写 currentTime）会**死锁**——真凶不是 `document.getAnimations()`（实测仅 1–2ms），而是把动画置为 paused 会让它从 compositor 退回主线程并触发同步等待。
    ⑤ rAF 在虚拟时间下**不触发**（实测恒 0），setTimeout 会触发；且 `document.getAnimations()` 返回值里 `currentTime` 为 null 的项要跳过。
  - 最终方案（分层处理，互不干扰）：
    1) **滚动**不再用 CSS 动画：`body.rec` 下关掉 scrollUp，改由录制脚本按**成片帧号**每帧写入 `transform`（`DECK.recTick(elapsedMs)`，位置 = f(本页已流逝成片毫秒)）→ 与任何时钟无关，逐帧严格 1:1。
    2) **其余 CSS 动画**（入场淡入、光影呼吸、扫光）统一把 duration/delay 乘以实测倍率 `--spd`（成片里观感速度 = 设计速度 ÷ 倍率）；倍率在每次切页时用最近 60 帧的中位耗时动态刷新（改 --spd 会重启动画，而新页动画本就要从 0 开始，故无副作用）。浏览器直接预览时 `--spd` 恒为 1，行为不变。
  - 效果：四页滚动曲线离线校验（裁手机屏幕 → 行 SSD 位移搜索 → 与设计曲线比对）实测最大偏差 2.4%–8.5%（残差为 SSD 量化误差，滚动最慢的第 19 页误差最小），四页末段全部「到底停住」无回跳。
- 【真 bug 2】页序推断错误导致时序错位：按 HTML 行号推断「第 14 页是 settings 滚动页」——实际 settings 在**第 19 页（尾声）**，第 14 页是「能力 06 · 兜底」普通页；后果是第 19 页滚动只分到 5.8s（需 6.77s，被截断）而第 14 页空占 7.6s。
  - 修复（根治）：**录制时序改为从演示稿结构自动推导**——录制前 evaluate 出每页的 `--sdist/--sdur/--ddelay`，滚动页停留 = delay + 0.9×sdur + 800ms，普通页用 BASE 表；页序再变也不可能错位。
- 【真 bug 3】单位混用：`--sdur` 写成 `17.2s`（秒）而 `--ddelay` 写成 `2000ms`（毫秒），JS 里混算 → 滚动段被压成 15.5ms，一帧就滚到底。统一为毫秒（`--sdur:17200ms`）。
- 【真 bug 4】滚动无限循环导致成片末尾「滚到底→淡出→跳回顶部」的突兀回跳 → 录制模式下改为只走一次、滚到底停住。
- 【真 bug 5】`:root` 缺 `--spd` 时的 calc 兼容与 `animation:scrollUp var(--sdur,26s)` 内嵌 calc 造成的非法嵌套（`var(--sdur,calc(26s * var(--spd)))`）→ 统一 `--sdur` 为 ms 并单独写 calc。
- 验证：
  - 布局：19 页程序化遍历零越界、ratio 1.7778、文档不可滚动、滚轮单次只切一页、零 pageerror / 零 console error。
  - 浏览模式（直接打开 HTML，无 rec）：--spd=1、scrollUp 动画 running、delay 2s 后启动，实测速率 155.6px/s 与设计一致；模拟器中框/玻璃反光/地面光斑/屏幕溢光在位。
  - 成片：ffprobe h264 High / 1920×1080 / yuv420p / bt709 / 30fps / 3829 帧 / 127.6s；抽帧确认 focus 框精确套住雷达图、滚动平滑无跳变、第 12 页「⇄ 左右滑动，看第四台」徽标完整、对比表为真实四台机身数据。
- 经验：① **验证动画速度一定要看渲染结果**（computed transform），不要信 `Animation.currentTime`——它在 compositor 动画上会撒谎；② 逐帧截图类录制里，「真实耗时」是动画速度的隐形倍率，必须显式补偿；③ 页面时序表不要手工维护，从页面结构自动推导，否则页序一变就错位；④ CSS 自定义属性要统一单位并在读取处写明，否则秒/毫秒混算会把动画压成毫秒级；⑤ 无限循环动画在有限时长的成片里必须改成单次，否则末尾必然出现回跳。

## D-2026-12-09-01 清理误删素材时二次破坏与官网路径回归
- 触发：上一轮「清理未引用素材」时引用扫描只覆盖 `/workspace/*.html` 顶层，漏掉子目录归档 HTML，误删 12 个共享素材；本轮收尾恢复过程中又引入两个新 bug。
- 【真 bug 1】PNG→JPG 批量转换覆盖了原本幸存的 10 张正确 JPG：
  - 现象：`21-lens-list`、`22-lens-list-scroll` 新抓内容是「器材详情页」而非原素材的「镜头清单页」，语义错位。
  - 根因：恢复时把 29 张重抓 PNG 统一转 JPG 并**无条件覆盖**同名 JPG，把原本完好的 10 张也换了。其中 8 张重抓内容与原素材同源（灰度 diff≈0），2 张因抓图脚本状态漂移而错。
  - 修复：转换前先把现存 JPG 备份到 `/tmp/jpgchk`，转完后做同源比对（平均灰度差），8 张一致的可用新图、2 张不一致的从备份还原；再用隔离页面 + JS 直调 `openDetail()` 重抓错位图。
  - 经验：**批量覆盖前必须先备份 + 做同源比对**，不要假设"重抓的一定和原来一样"；抓图脚本靠 UI 点击链路走状态容易被前序弹层污染，改用 JS 直接注入 `state.cmp` / 直接调 `openDetail()` 更稳。
- 【真 bug 2】对比页截图抓成详情弹层：
  - 现象：注入 1 台机身时 `#main.scrollHeight` 只有 844（等于视口），对比表根本没渲染，截图仍是上一个详情弹层。
  - 根因：抓图脚本用 UI 点击 `cmp-add` 时未命中第二台（`tap('#view [data-act="detail"]',2)` 找不到），`state.cmp.length=1`，对比表条件不满足。
  - 修复：改用 JS 直接注入 4 台有完整六维分的机身到 `state.cmp`，`go('compare')` 后 `#main.scrollHeight` 变 3084，定位「逐项对比 · 4 件」表头滚动 50px 截图。
- 【真 bug 3】二手行情截图抓成规格页：
  - 现象：滚动位置落在规格区，看不到「二手行情」板块。
  - 根因：渲染条件 `state.beta && x.priceUsed` 未满足——选中机身无二手价 / beta 未开。
  - 修复：JS 直接 `state.beta=true` 并挑 `priceUsed>0 && s.all>60` 的机身（Canon EOS 5D Mark II，¥690），调 `openDetail('cam',id)`，再 `scrollIntoView` 到「二手行情」section 并上移 90px 居中。
- 【真 bug 4】官网移入子目录后相对路径 404：
  - 现象：官网 HTML 在 `/workspace/旧版-滚动长页/`，引用 `site-assets/...` 在子目录下无法解析。
  - 修复：官网 + v1 演示稿 + 官网成片 + 竖版备份全部移回 `/workspace` 根目录，删除空归档目录；根治相对路径基准问题。
- 验证：三份关键交付 Playwright 运行时全绿（官网 23/23 图、新演示稿 8/8、v1 10/10，零 4xx、零 pageerror，清理 PNG 后复验仍通过）；全站 28 HTML 引用审计关键交付零缺失；成片参数未变（3829 帧 / 127.63s / H.264 High / bt709）。
- 经验：① 素材清理/恢复必须**递归扫描全部子目录**的引用，顶层扫描会漏；② 覆盖式转换前先备份 + 同源比对；③ 抓图用 JS 直调状态/函数，别用脆弱的 UI 点击链；④ 静态资源路径以 HTML 所在目录为基准，归档移动文件会破坏相对路径，要么留在根目录要么建符号链接。

## D-2026-12-11-01 APK 全设备安装失败 -124（resources.arsc 压缩违规）
- 现象：小米报 `安装失败(-124) 该安装包与您的系统不兼容`，vivo/华为/鸿蒙报"无效安装包/与系统不兼容"，小米触发"病毒"误报。
- 根因：错误码 -124 精确含义 = `Targeting R+ (version 30 and above) requires resources.arsc to be stored uncompressed and aligned on 4-byte boundary`。旧版 v1.0.01 的 resources.arsc 是 Defl:N（压缩），targetSdk 34≥30 触发系统硬拒。apktool.yml 的 doNotCompress 漏了 resources.arsc。
- 排查陷阱：① zipalign -c 显示 "Verification succesful" 是假象——它只查对齐不查压缩方式，必须用 unzip -lv 看 Method 列是否 Stored；② 包名混淆——/workspace 发布版是 com.jiathyme.lensfinder（work 套/完整 dex），artifact 目录里另有一套 com.lensatlas.app（finalwork），诊断时必须以发布版为准；③ "病毒"提示是安装失败的安全误报，不是真有病毒；④ 截图里的 1.01-kernel 是用户从别处拿的旧包，非我们发布的 1.0.01。
- 修复：apktool.yml doNotCompress 加 resources.arsc → apktool b 重建 → zipalign -f -p 4 → apksigner 原 keystore 重签(v2+v3) → 版本升 1.0.02(versionCode 10002)。
- 验证：arsc=Stored ✓ / zipalign succesful ✓ / targetSdk 34 ✓ / v2+v3 ✓ / 证书 SHA-256 与原版完全一致 ✓ / assets 26 个 + 主程序 7667714 字节完整 ✓。
- 经验：① targetSdk≥30 的 APK，resources.arsc 必须 Stored+4字节对齐，这是系统硬门槛；② zipalign 通过≠压缩方式正确，两者都要独立验证；③ 用 apktool 重建时 doNotCompress 必须显式列 resources.arsc；④ 重签必须用原 keystore 保持证书指纹一致，否则覆盖安装报"签名不同"。

## D-2026-12-11-02 仓库更新时 APK 文件名与包内版本号不一致
- 现象：GitHub Release 上的 LensAtlas-1.0.02.apk，aapt2 dump badging 显示 versionCode=10001/versionName=1.0.01。
- 根因：改 apktool.yml versionInfo→重建得 final-aligned.apk(10002) 后**未重新签名**；交付的仍是改版本号前签的 rebuild2 包(10001)。文件名是人为命名，不代表包内 manifest。
- 修复：用 final-aligned.apk(10002/1.0.02) 重新签名覆盖工作区，删除并重新上传 Release 资产，aapt2 确认包内版本 10002。
- 经验：重打包流水线中「改配置→重建→对齐→签名」四步必须完整走完；验收必须读二进制 manifest（aapt2 dump badging）而非文件名/apktool.yml；版本号不升会导致覆盖安装被当降级失败，加重用户"版本问题多"的困扰。

## D-2026-12-11-03 答题结果页点返回界面不变（rankView 状态残留）
- 现象：智能选机身答完题进结果页（Fujifilm X-T50 / 88%），点左上角返回箭头（以及系统返回键），界面标题从「选机身」变「配器材」但内容仍是结果页；连点多次界面不变。
- 根因：`pickBody()` 首条判断 `if(state.rankView&&state.mt&&state.mt.rank)return rankResultPage()` 优先于 `if(!pm)return pickModeSelect()`。`match-back` 结果页分支只清了 pm/cf，未清 `state.rankView`/`mt.rank`，导致重渲染再次命中结果页；`window.__appBack` 的 pick 分支同样只清 pm，两个返回路径都漏清精排状态。
- 排查陷阱：从静态看 `renderPick` 有 `if(!pm)return pickModeSelect()` 似乎能回首页，容易误判为"已修复"；实际内容区由 `pickBody()` 渲染，其 rank 判断优先级更高，必须实测 DOM（hasResult/rankView）而非只看标题。
- 修复：① `match-back` 开头无条件清 `state.rankView=null; mt.rank=null; mt.res=null`，结果页分支加 `mtReset()`；② `window.__appBack` 的 pick 分支针对 `pm==='cam'&&rankView` 同样清精排状态后回首页。
- 验证：Playwright 全流程回归 13/13 PASS、零 pageerror——快速6题/详细10题两模式均「结果页→返回→回配器材首页→可重新进入」，且「结果页→回去改答案→返回」链路正常；系统返回键专项验证通过；包内 HTML 含 2 处 BUGFIX 标记。
- 经验：① 状态机驱动的 UI，返回/退出必须清所有"下游派生状态"（rankView/rank/res），只清导航态(pm/step)会残留；② 渲染函数的判断优先级决定实际显示，修 bug 要顺着渲染链找到最高优先级的命中点；③ 验证界面切换要读 DOM 特征与内部 state，标题变化可能是假象。
