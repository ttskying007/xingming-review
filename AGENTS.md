# AGENTS.md — 星命溯源命盘分析系统 项目知识库

> 本文件由 AI 通读项目源码与文档后整理，供后续开发/维护会话快速建立上下文。
> 最后更新：2026-11-11（14.46 自有 UA 归探针·真实 502 113→3 B4347；14.45 水系审计无鉴别力 B4346）

---

## 〇、会话防崩守则（最高优先级，每轮必须遵守）

背景：2026-09-02 曾发生会话死锁事故——上下文膨胀至 6.4M tokens（模型上限 1M），自动压缩请求本身也超限失败，导致无法压缩/无法暂停/无法继续，165MB 会话报废。

**每轮强制执行：**
1. **工具输出红线**：bash/read 输出严禁全量打印大文件——大文件（>500 行）必须 `head/tail/grep -m` 限量；探针输出重定向到 `_tmp_*.txt` 文件后用 read 限量读取；单次输出目标 <100 行。
2. **上下文自检**：每个工作批次（约 10-15 轮工具调用）结束后，主动评估本轮上下文增量；发现异常膨胀（如意外的大输出）立即用 /compact 收缩。
3. **压缩优先**：`.pi/settings.json` 已配置提前压缩（reserve 150k/keep 30k，触发点约 898k）；**严禁改回默认值**，严禁在任务中途禁用自动压缩。
4. **批次落盘**：长任务的每批次结论必须先写入台账文档（`docs/三系批算准确性审计报告.md` 等）再继续——崩溃后任何新会话可从台账恢复，不依赖会话历史。
5. **goal 循环约束**：goal 模式下每个批次必须在有限轮次内产出落盘产物（提交/文档/测试），避免「只内部推演不落盘」的长循环；用户喊停时优先执行 /goal pause 而非继续。
6. **临时文件即用即删**：`_tmp_*.txt`、`_probe_*.ts` 用完即删，git 不跟踪；发现遗留先清理再继续。
7. **日志驱动迭代（2026-09-14 新增长期职责）**：定期（每若干批次）抓取分析平台运行日志——`server/data/user_activity-*.jsonl`（行为采集）、`chat_log-*.jsonl`（AI 聊天）、服务端错误输出；统计报错/异常/卡顿/功能缺失，登记台账并修复。迭代维度不限于报错：批命方法、阴宅寻龙精准度与数据完整性（未计算项/前端显示遗漏/其它书籍未收录条文）、地图问题、各类数据计算方式迭代、门店布局与居家布局风水内容与 UI、前端同步性。每轮产出分析报告落盘 `docs/` 并与台账联动。
8. **用户反馈三态对照（2026-09-28 新增，P0 执行要求）**：用户每一条功能/视觉/准确性反馈，必须逐项给出三态结论——「已实现（含先行批次号与代码位置）」/「本轮修复（含改动与测试锁）」/「诚实说明差距（含原因与后续计划）」——写入台账 `docs/问题发现台账.md` 对应批次条目；**禁止只审计不修复、禁止笼统回复「已实现」而不给出可核对的证据**。阴宅阳宅风水反馈（3D 可视化/寻龙/数据完整性/UI）与批算准确性反馈同权重，均属 goal 合同 B 方向常驻迭代内容。

---

## 一、项目概览

**星命溯源命盘分析系统**（npm 包名 `xingming-analysis`）是一个**综合性中国术数命理分析平台**，基于高精度天文历算与古籍规则库，提供多体系命理推演、风水堪舆、AI 阐释、商业化授权等能力。

- 覆盖体系：**八字（子平）、紫微斗数、七政四余、三大神数（铁板/邵子/皇极/大定数）、风水（阴宅/阳宅）、奇门遁甲、六爻、姓名学、择日、双人合盘**
- 定位：由 AI Studio 应用演化为自建全栈平台，含商业化授权体系（兑换码/模块授权）
- 技术栈：React 19 + TypeScript + Vite 6 + Express 4 + TailwindCSS 4 + Zustand + Vitest
  - 可视化：Three.js（3D 地形/阳宅）、Cesium（卫星 3D）、Leaflet/Maplibre（2D 地图）、Konva、react-konva
  - AI：`@google/genai`（Gemini）+ 统一 LLM 客户端（OpenAI 兼容协议，可切换 DeepSeek/通义/Ollama 等）
  - 空间/数据库：Supabase（PostGIS，可选）、onnxruntime-node（户型 AI 识别 ONNX 模型）
  - 其他：jspdf/html2canvas（报告导出）、geotiff（DEM 高程）、@turf（地理计算）、compression（gzip/br）

---

## 二、目录结构速览

```
├── src/                  # 前端 + 命理引擎（904 个 ts/tsx 文件）
│   ├── engine/           # ★ 核心引擎层（见下节）
│   ├── components/       # UI 组件（panels 面板 / visualizations 可视化 / admin 后台 / ui shadcn 风格等）
│   ├── stores/           # Zustand 状态（analysisStore / birthInputStore / licenseStore / uiStore 等）
│   ├── services/         # 服务层（supabase_client / customer_profile / knowledge_identify / terrain_feature_service）
│   ├── hooks/            # React hooks（useBirthInput / useAnalysis / useFengshui / useVersionConfig 等）
│   ├── utils/            # 工具（pdf_export / hash_route / i18n / logger / kml_export_yin / report_* 等）
│   ├── constants/        # cities / colors / shensha / eventLabels
│   ├── config/           # app_access.ts
│   └── App.tsx           # 仪表板布局：顶栏 + 左侧导航 + 主内容区 + 底栏（面板全部懒加载）
├── server/               # Express 服务端（routes / middleware / license / llm / data）
├── tests/                # Vitest 测试（engine / components / server / utils / fixtures，262 个测试文件）
├── 批命/                 # ★ 独立子项目 life-kline（批命 K 线，React 18 + Vite 5，独立部署）
├── docs/                 # 项目文档（审计报告 / 算法详解 / 发布基线等，见第九节索引）
├── scripts/              # 构建与数据脚本（inject_sw_version / import_cases / generate_redeem_codes 等）
├── tools/                # 诊断/模型工具（floorplan 分析、模型下载、HTTP 诊断）
├── public/               # sw.js / geo_keys.json / manifest
├── forge3d/              # Python 3D 渲染工具（独立）
├── server.ts             # ★ Express 入口（dev 用 tsx 直跑，prod 用 esbuild 打包 dist/server.cjs）
├── vite.config.ts        # 精细 manualChunks 拆包 + worker ES 格式
└── 根目录 *.md/*.py/*.zip  # 研究文档、古籍 PDF、逆向引擎 Python 脚本、交付包
```

**注意**：项目根目录散落大量研究性产物（`_*.cjs` 探针脚本、`vitest_*.log`、`tsc_*.txt`、`temp_*.txt`、古籍 PDF/TXT、逆向 Python 引擎 v28-v42 等）。这些多为历史调试与研究材料，**核心代码在 `src/`、`server/`、`批命/`**。

---

## 三、核心引擎架构（src/engine/）

### 3.1 调度架构（三层）

1. **总控入口**：`processor.ts` — `compileFullReport()` 协调全部引擎产出 `FullXMSYReport`
2. **Runner 调度层**：`src/engine/runners/` — 每个引擎一个 runner（`bazi_runner.ts` / `ziwei_runner.ts` / `tieban_runner.ts` / `shaozi_runner.ts` / `huangji_runner.ts` / `dading_runner.ts` / `qizheng_runner.ts` / `fengshui_runner.ts` / `qimen_runner.ts`），接收标准化 birthData + config，返回强类型 Result。`_template_runner.ts` 是新引擎参考范本
3. **引擎注册表**：`cross_system/engine_registry.ts` — 统一注册/健康检查/清单生成

### 3.2 规则系统

- `rule_base.ts`：`RULE_BASE = developerRules + VERIFIED_RULES + EXPANSION_RULES + CORE_RULES + STAR_PALACE_PASSAGE_RULES`；`ALL_SCORABLE_RULES`（可评分规则，含果老 14 核心观测 + 十一曜定格 132 条）
- `rule_executor.ts`：执行状态/相位/宫位校验，支持**证据链回溯**
- `types.ts`：全系统核心类型（`AstroChart` / `RuleDefinition` / `FullXMSYReport` / `SourceConfidence` 等）

### 3.3 各命理体系引擎

| 体系 | 目录 | 要点 |
|---|---|---|
| 八字 | `bazi/`（40+ 文件） | 301 神煞库、大运流年批算、喜用忌四维用神、日柱/时柱敏感、女命分析、六亲深化、合婚、格局（geju_dayun_interaction 传导链） |
| 紫微 | `ziwei/`（30+ 文件） | 安星（主星/辅星/杂曜）、格局、四化（zihua）、流年四层（流年命盘+大运化曜+流年化曜+流月）、飞星、借贷星、日月反背等 |
| 七政四余 | `qizheng/` + `astro_ephemeris.ts` | 真太阳时 + 行星黄经高精度解算（天文计算误差 <0.1°）；`mansion_config.ts` 宫位配置；果老星宗模式 |
| 三大神数 | `dading/` `tieban/` `shaozi/` `huangji/` | 基于交付包数据落表实现（见下） |
| 风水 | `fengshui/` | 阳宅 `yang/`（60+ 文件）+ 阴宅 `yin/`（30+ 文件）+ 知识库 `knowledge/` + 条文库 `passages/`（**78 个来源、8,075 条**，2026-11-26 实测） |
| 奇门 | `qimen/` | 时家奇门格局 + 用神，已接入 processor 主流程 |
| 六爻 | `liuyao/` | 卦象 + 经典关联 |
| 姓名 | `name/` | 康熙笔画 / 81 数理 / 三才 |
| 择日 | `date_selection/` | 15 个模块（congchen/doushou/hongfan/nayin/sanhe/sanshi/sanyuan/tianxing/zibai 等） |
| 其他 | `cross_system/`（多系统交叉验证/置信融合）· `ai_verification/`（AI 验证/定盘/矫正）· `ai_audit/` · `quality_gate/` | 引擎健康检查、联合分析 |

### 3.4 三大神数实现要点（重要领域知识）

权威基准：《三神数算法详解.md》《三神数全套重构详解.md》《三神数推演交付包.zip》（shaizi.js v2、tieban_data.js、tieban_data2.js、HUNTIAN.js、HUNTIAN_CALC.js、shaizi_tiaowen_supp.js）。

- **概念红线**：邵子神数**没有八字式大运**（时间框架是元会运世，个人走流年批算）；皇极借用大定数四宫卦作元会运世输入源；六爻后天命卦只有邵子/铁板体系产出，混天四推输入源只能是邵子/铁板后天命卦
- **节气分界**：年以立春换，月以十二节换
- **大定数**：四柱大定数 → 先天元数（男 720 错数/女 360 综数）→ 四宫卦（元会运世）→ 三盘运限/流年数/九域
- **铁板**：五必要 → 先天命数 → 五音/本命数 → 条文；流年走天四声·字母·条文；表 14-1..14-14 全表落表（G1-G4 补全）
- **邵子**：河洛理数起卦（先天/后天命卦）→ 性情/祖业；混天四推（财运/职业/寿元/灾祸四维均已实现——B516 混天二期收口：shoumingScan 寿元扫描+liunianScan 36 死位流年扫描+NumerologyPanel 双卡前端消费）
- **皇极**：四宫卦 → 元会运世 → 皇极数 %126 → 天书序号；**值年卦以 FANGYUAN_60 方圆图查表为唯一主源**（2024 丰/2025 革权威一致）；十三千钥匙个性化条文匹配（6143 条，ID 14001-20143）

---

## 四、服务端架构（server/ + server.ts）

### 4.1 入口 server.ts

- Express + compression（SSE 不压缩）+ express.json（10mb 限制）
- 中间件顺序：activityLogMiddleware → rateLimit（/api/analyze、/api/fengshui、/api/geo、/api/tiles、/api/dem、/api/telemetry、/api/license）→ 业务路由
- 生产启动强制校验：`assertProductionConfig()`（JWT 默认/缺失密钥直接 exit 1，防授权令牌伪造）

### 4.2 路由（server/routes/）

| 路由 | 职责 |
|---|---|
| `auth.ts` | 登录/注册/会话（Logto 或自建密码 + JWT） |
| `license.ts` | 兑换码兑换/条文分片（带 createAuthGuard 模块守卫） |
| `admin.ts` | 后台管理（ADMIN_TOKEN 未配置整条 404） |
| `case_library.ts` | 命例库（登录用户可读写） |
| `customer_profile.ts` | 手机号→本地 TXT 资料库（PROFILE_QUERY_TOKEN 鉴权） |
| `knowledge_base.ts` | 知识库关键字识别（PROFILE_QUERY_TOKEN 鉴权） |
| `dem_proxy.ts` | Copernicus GLO-30 高程代理（COG 无 CORS 头需服务端中转） |
| `geo_proxy.ts` | Overpass 镜像轮询 + 高德周边检索（服务端出站通道） |
| `tile_proxy.ts` | OSM/卫星瓦片 + 地理编码（客户端零直连，服务端唯一出站出口） |
| `telemetry.ts` | 行为采集（页面停留 + 面板结构化上报） |

### 4.3 中间件（server/middleware/）

- `authGuard.ts`：JWT 鉴权 + 模块级授权（createAuthGuard）
- `quotaGuard.ts`：配额消耗
- `rateLimit.ts`：通用限流（RATE_LIMITS 常量）
- `activityLog.ts`：请求活动日志（IP 归属 + body 脱敏）

### 4.4 商业化/授权体系（重要）

- `license_core.ts`：HS256 JWT 与 HMAC 签名兑换码**均用 node 内置 crypto 自实现**（零新依赖）；兑换码格式 `XM-<模块>-<天数>D-<NONCE>-<SIG>`，支持组合码（`BAZI+ZIWEI`）
- **模块目录**：家族大包 `fengshui`（风水全家桶）、`mingli`（命理全家桶）+ 子模块 `bazi`/`ziwei`/`qizheng`/`shenshu`/`fs_yang`/`fs_yin`/`fs_tools`；持大包经 MODULE_FAMILY 展开命中子模块
- 双开关：`LICENSE_ENFORCE`（兑换码鉴权）+ `license.userEnforce`（用户登录鉴权，白名单放行）
- `data_store.ts`：JSON 文件数据层（设备/兑换核销/模块授权三表，预留 SQLite 迁移）
- `config_store.ts`：**业务配置全部 JSON 化**（server/data/config.json），废除 .env 承载业务配置；读端每次现读无缓存漂移
- `calculate_cache.ts` / `engine_cache.ts` / `fengshui_cache.ts`：服务端计算结果缓存

### 4.5 LLM 统一客户端（server/llm_client.ts）

- provider = `openai`（OpenAI 兼容 chat/completions，baseUrl 可配 DeepSeek/通义/Ollama/Moonshot）| `gemini`（@google/genai SDK 回退）
- 配置优先级：config.json `llm` 节点 > 环境变量（LLM_*）> 默认值；无 key 时 configured=false 由调用方降级
- 重试：最多 3 次指数退避（400/401/403/404/413 不重试；429 短固定 1.5s）；单次 60s 超时
- 蓝图（docs/AI_MID_TERM_BLUEPRINT.md）：Agent 工具调用框架 + 统一 AI 网关（未实施，C3 待办）

---

## 五、前端架构

### 5.1 布局与路由

- `App.tsx`：顶栏（TopBar）+ 左侧导航（SideNav）+ 主内容区 + 底栏（BottomBar），面板**全部懒加载**（`lazy(() => import(...))`）
- 模块门控：`ModuleGate` / `ModuleGatePay`（基于 licenseStore 的模块授权）、`LoginGate`（userEnforce 登录门控）
- 深度模式：useDepthMode（概览/专业模式切换——注意审计指出当前仅 UI 信息密度差异）

### 5.2 状态管理（Zustand）

`analysisStore`（分析结果）· `birthInputStore`（出生输入）· `licenseStore`（授权）· `uiStore` · `customPassageStore`（自定义条文）· `envFeatureStore`（环境要素标注）· `yinOverrideStore`（阴宅覆盖标注）

### 5.3 设计系统（DESIGN.md）

**Astrolabe Dark 星轨浑仪深邃风格**：
- 背景 `#02040a`（深空黑）、卡片 `rgba(7,11,26,0.6)` + backdrop-filter blur(12px)
- 主色：金 `#d97706`（日/木/吉星）+ 紫罗兰 `#6366f1`（太阴/身度/星轨）
- 标题衬线 `Cinzel / Noto Serif SC`，正文无衬线 `Outfit`
- 成功 `#10b981` / 警告 `#f59e0b` / 危险 `#ef4444`
- UI 组件：shadcn 风格（components/ui/）+ radix-ui + lucide-react 图标

### 5.4 关键前端特性

- 报告导出：jspdf + html2canvas（pdf_export / report_export_v2 / fengshui_pdf_export）
- KML 导出：kml_export_yin（阴宅）
- SW 版本管理：public/sw.js + scripts/inject_sw_version.ts（构建注入 git hash + 时间戳）
- 缓存治理：IndexedDB（fengshui-dem-cache 200MB 配额、xmsy_cache 500 条目）+ localStorage 分类清理（缓存类/用户数据类，
  见 **`docs/cache_storage_inventory.md`**；`docs/缓存清单.md` **已被取代**，B5079）
- 罗盘组件：ProfessionalLuopanCanvas（33 层盘面）/ FengshuiLuopanSVG / TerrainLuopanOverlay / LuopanSizeControl / LuopanFineTuneBar

---

## 六、批命子项目（批命/）— 独立工程

- **life-kline**：基于 Gemini 的结构化批命 K 线图应用（事件输入 → 生命蜡烛图 + AI 技术分析式解读）
- 技术：React 18 + Vite 5 + recharts + @google/genai；含 **10 个体系提示词 JSON**（`ziweiPrompt` / `shaoZiPrompt` / `ironPlatePrompt` / `guoLaoPrompt` / `qianLiPrompt` / `shenFengPrompt` / `xieJiPrompt` / `preciseHourPrompt` / `relativeFatesPrompt` / `fortuneForecastPrompt`）+ 聚合 `prompts.json`（ROLE / LOGIC_STEP_1 / FORMAT 三段）。（B3548 实测核对：git 全历史只有这 10 个 `*Prompt.json`，此前文中「12 个」是错的）
- **独立部署**：`VITE_API_BASE` / `VITE_PROFILE_TOKEN` 配置主应用 API 契约（手机号资料库查询、六亲注入）
- 主项目 vite.config.ts 中 `dedupe: ['react','react-dom']` 强制单实例（批命 react 18 与主应用 react 19 共存）

---

## 七、构建与运行命令

| 命令 | 说明 |
|---|---|
| `npm run dev` | tsx server.ts（Vite middlewareMode 开发服务器，端口 3000） |
| `npm run build` | `node scripts/build_all.mjs` —— **暂存构建**（建到 `dist_next/`，完整性闸门通过后目录切换），构建期间线上 `dist/` 一个字节不动（B3608） |
| `npm run build:inplace` | 旧的内联构建链（直接写 `dist/`，**部署期间站点会 500**）——仅作回退通道 |
| `npm start` | node dist/server.cjs（NODE_ENV=production 时 config_check 强制校验） |
| `npm run typecheck` | tsc --noEmit |
| `npm test` | vitest run（基线见 §十：**3,114 文件 / 19,547 用例（6 个 skip 文件），2026-10-29 B3945 实测**；vitest 4.1.12） |
| `npm run lint` / `lint:fix` | eslint src/ |
| 批命 | 批命/ 下 `npm run dev` / `npm run build`（独立） |

### 构建特殊开关

- `VITE_STRIP_PASSAGES=1`：商用构建剥离 generated 条文桶（5500+ 条）→ 空 stub，运行时授权后经 API 拉取注入
- `ANALYZE=true`：产出 docs/bundle_stats.html 体积分析
- `VITE_USE_IIFE_WORKERS=true`：worker 回退 IIFE（默认 ES module worker）

### Vite manualChunks 拆包要点（vite.config.ts）

cesium-vendor（~10MB 独立）→ cesium-integration → three-vendor → tieban-clauses-data → shaozi-clauses-data → fengshui-passages-data → fengshui-knowledge-data → engine-bazi（bazi+tieban 合并，避免 chunk 级循环引用）→ engine-ziwei / huangji / shaozi / verification / fengshui / cross-system / liuyao → report-components

---

## 八、环境变量与配置（.env.example）

- **LLM**：`GEMINI_API_KEY` / `LLM_PROVIDER` / `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL`（config.json llm 节点优先）
- **Supabase**：`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`（PostGIS 空间分析）
- **瓦片代理**：`TILE_PROXY_ENABLED` / `VITE_TILE_PROXY_ENABLED` / `VITE_GEO_DIRECT_FALLBACK` / `TILE_OUTBOUND_PROXY_URL` / `TILE_PROXY_CACHE_DIR` / `TILE_PROXY_DEBUG`
- **部署**：`APP_URL` / `TRUST_PROXY`（反向代理后置 1，默认 0 防伪造 xff）/ `OVERPROXY_INSECURE`（默认 0）
- **后台**：`ADMIN_TOKEN` / `PROFILE_QUERY_TOKEN`（生产必配，不配则路由 404）
- **授权**：`LICENSE_ENFORCE` / `LICENSE_SECRET` / `JWT_SECRET`（生产强制 ≥32 字符非默认）/ `LICENSE_DATA_FILE`（测试隔离）
- 业务配置中心：`server/data/config.json`（admin/profile/license/llm/register/content 节点）

---

## 九、文档索引（docs/ 与根目录）

### **历史迭代线全史（B5077 归档）**
- **`docs/迭代线全史_20261125.md`**（**225 节 / 763KB**）—— 本文件原 §十二 溢出的 13.x + §十三 的 15.x 历史迭代线，
  **逐字搬到这里**（803KB → 67KB，−91.6%）。索引表在 **§十三**（节号 / 日期 / 批次 / 一句话主题）。
  需要细节时搜 `### 15.71` 或批次号 `B4471`；**新批次不要再往 AGENTS 里加**（结论进 `docs/问题发现台账.md`，可复用的"口径"进前面的规则段）。

### 交接文档索引（2026-11-25，B5065–B5077 14 批）
- **`docs/审计覆盖面_20261126.md`** —— **接手先读**：52 批已查完的 **16 类缺陷**（每类带可复跑命令与“0 剩余”实测）、
  本会话新增的 **11 类判据**、**明确不做**的 5 项（带理由）、**需外部输入**的 3 项。
  **「已 0」的类别再出新批次 = 重复劳动**；要找下一批请看表里没有的行。
- **`docs/外部依赖与待办_20261127.md`** —— **接手第一站**：把"仓内已到头、只剩别人动手"的 **7 件事**压成一页
  （① AI 通道 0/13 ② 公网 521 ③ 待裁定 3 项 ④ 五不葬 4 类信号 ⑤ `dist` 32.1MB ⑥ 历史库 493MB ⑦ 日志 112MB），
  每条都给 **现象 → 证据命令 → 谁来做 → 做完怎么确认**。**不要再从台账 1.6 万行里找下一步**。
- **`docs/probes_索引.md`** —— **115 个 `probe_*.mjs` 的批次索引**（B5173 生成，`npm run gen:probe-index` 可重生成，
  `--check` 只校验不写）。**找"某批是怎么验的"先查它**；这些探针大多没有 npm script，
  只能靠记得路径手跑 —— 索引就是它们的入口（`b5173` 对拍"每个 probe 都在表里"）。
- **`docs/交接_20261127_B5146-B5165.md`** —— **本段 20 批（接手先读它 + 上面那篇）**：
  主线 = **"判据的适用范围"**（接口对抗面 / 安全策略自伤 / 闸门只盖半个仓库 / 待裁定前提过期 /
  子项目构建 / 诊断工具分母）；含 9 个新增脚本与各自成本（矩阵 **~8.5 分钟**、批命 build ~13.5s）、
  **六条新增踩坑**（审计触发 auth_throttle 自封 IP ／ 响应体 "Too Many Requests" 即封禁 ／
  curl 走系统代理 ／ 501≠500 ／ 各档之和要通用算法 ／ 清死代码要一行一行核）、当前基线、
  "30 秒开工路径"（preflight / test-freshness / patrol / llm-endpoints / verify:prod）。
- **`docs/交接_20261205_B5533-B5552.md`** —— **oracle 线 + 导出闸收口（B5533–B5561，29 批）**：
  首个真实外部金标准（紫微 3 例 match）、几何恒等式 64 盘、阴阳导出覆盖闸（preflight 43 条）、
  定贵/定贫结构对拍（真实缺口 2 格已裁定）、**岁破/大耗命名差异待裁定**、阳宅/择日外部 cases 未产出；
  含基线 4,199/24,089 与五条踩坑（含「棘轮互斥」）。
- **`docs/交接_20261127_B5103-B5145.md`** —— **本段 43 批的收口（接手先读这份）**：
  主线 = **"判据自己骗自己"的六个变体**（有工具没人跑 / 分片从没绿过 / 体检器只查它认识的 /
  恒真信号 / `na` 分不清"还没轮到"与"不可能轮到" / 指纹读数没有信息量）；
  含 12 个新增脚本与锁、**当前七片基线**、10 条可复跑命令、**八条踩坑**（临时文件撞扫描器 /
  判据押墙钟 / 一处文件两处 `setConfig` / curl 走系统代理 / 脏构建闸抢先 …）与**观测面现状**（别重复扫）。
- **`docs/交接_20261126_B5065-B5102.md`** —— **本段 38 批的收口**（内含 B5078–B5102 逐批一览 + 基线 + 8 条口径 + 踩坑）：
  主线 = **「库里写着的东西，和实际发生的事，正在分叉」**（生效的规则没人执行 / 死代码冒充功能 /
  UTC 冒充本地时间 / 豁免写在错的位置 / 闸门自己算不准却当成红线）。含公网 521 的已排除项与待办。
- **`docs/交接_20261125_B5065-B5077.md`** —— 本段主线：**「门禁把非代码原因报成代码坏了」+ 上下文治理**
  （保留策略时间炸弹 / 磁盘两档 / 服务端 sourcemap 75MB / `core.autocrlf` 指纹 / 幽灵待办 /
  `批命` 首屏 −61% / **`AGENTS.md` 803KB → 68KB**）；含当前基线、可复跑命令、8 条踩坑。

### 交接文档索引（2026-11-16/17，用户三条反馈落地全程）
- `docs/交接_20261116_B4457-B4467.md`（注册/登录闭环、OSM 预取缓存、离线自签令牌…）
- `docs/交接_20261116_B4473-B4483.md`（紫微夹照/大限字段、九系旁证、域级引文锚…）
- `docs/交接_20261117_B4484-B4490.md`（夹照上卡、生活维度键名、`synthesisJudgement` 未定、紫微分回填）
- `docs/交接_20261117_B4501-B4510.md`（①②③三条用户要求的主体：嵌套字段无读者 22→0 / 3D 截断可见 / 择日多成员）
- `docs/交接_20261117_B4511-B4522.md` + **续篇 B4523–B4553**（三面一致闸门 13 项；判据"定义域/生产者"清扫）
- 审计产物：`docs/嵌套字段读者审计_20261117.md`（301 键 / 无读者 0）、
  `docs/风水兜底审计总报告_20261028.md`、`docs/风水静默兜底普查_20261028.md`
- **B4886 补齐 5 份（此前未索引 ⇒ 接手者找不到）**：
  `docs/交接_20261025_B3631-B3650.md`（像素/坐标/固定宽度三件套）·
  `docs/交接_20261025_B3685-B3696.md`（依赖债清零 / 日志三类分流 / AI 失败语义）·
  `docs/交接_20261108_B3960-B4014.md`（四档兜底清零 · 生产发布 · 四片回归归零）·
  `docs/交接_20261118_B4641-B4648.md`（2D 元素盘点 / 标注率 / 桥层 / 洼地）·
  `docs/交接_20261122_B4840-B4860.md`（截断清零 / 公网 521 / 零引用分诊 / 缺口分两类）
- **锁**：`b4886` 断言「`docs/交接_*.md` 全部出现在本索引」+「索引里的路径都存在」

### 审计与需求（最新工作上下文）
- `docs/待裁定_B4616_两项_20261117.md`（② 陡坡水带三选一 / ③ 冲煞是否计分：选项、影响面、落地步骤）
- **`docs/待裁定_六项产品决定_20261124.md`** —— **六项待拍板压成一页**（每项：当前行为 / 实测代价 / 选项 A-D / 5 步落地）：
  ① `?omit=` 默认值（10.72MB → 3.17MB）｜② 寻龙半径（**面板 10km vs 审计 2km**，47 座配对 Δ 中位 −6）｜
  ③ 陡坡水带默认淡化 ④ 家人冲煞计分（`FAMILY_SCORE_POLICY` 全 0）⑤ `input-draft` 401 提示 ⑥ 有界预取（10s vs 6s）。
  **拍板前先读这一份**，不要从台账里翻。
- **`docs/交接_20261124_B4986-B5047.md`** —— 本段 62 批：**6 个真缺陷**（动态 env key 导致 3 处开关从未生效 / 每段有界≠整段有界 /
  建议上限 3 < 产出 4 / 日志归档读不到 / 注释被当依赖 / 锁不认 `-d-` 后缀）+ **三条最贵口径**（三层证据 /
  安全壳=静默失效壳 / 示例配置是一种承诺）+ 47 墓双口径（@2km 83 vs @10km 77，配对 Δ−6）+ 六项决策成本 +
  五条「不做」结论 + 偶发红的处置纪律；**开工先读它**。
- `docs/交接_20261117_B4571-B4592.md`（展示完整性三片 + 3D 上限两场景 + 家人资料不全 + 依赖/缓存闸门；含可复跑命令与 8 条口径）
- （展示完整性三片 + 3D 上限两场景 + 家人资料不全 + 依赖/缓存闸门；含可复跑命令与 8 条口径）
- `docs/全面审计报告_15项需求差距清单.md`（2026-08-17）— 15 项需求逐项现状：5 项完善 / 7 项部分 / 3 项缺失（后台可视化编辑、兜底策略审计标注、现代明星命例）；最大短板=寻龙点穴（龙脉 8 转折上限截断、开帐间接检测）
- `docs/问题发现台账.md` — 贯穿全系统的问题登记（P0/P1/P2 + 状态）
- `docs/全系统审计报告_阶段A.md` / `docs/评审问题修复对照表.md` / `docs/六项需求整合-M6M7覆盖度核对报告.md`

### 相对判据必须写明**分母**（B4164/B4166/B4169 三次同族）
同一根主脉，高程分位可以是 **0.995** 也可以是 **0.315**——三次"判据失效"全是**分母不同**：
| 批次 | 混了什么 | 表现 |
|---|---|---|
| B4164 | `source`（osm 真实河道 vs DEM 推演） | dem_inferred 0.444 被判"不走谷底" |
| B4166 | `level`（主脉 vs 支脉/砂） | 34 条平均 0.543 被判"不走山脊"（主脉单算 0.625 ✓） |
| B4169 | **bbox 范围**（20km vs 2km） | 同一主脉 0.995 vs 0.315（**DEM 同源，9 点 diff 0**） |
- 引擎侧口径是对的：`meanElevationPercentile(path, dem)` 的**分母来自入参 `dem`**（注释写"0=全图最低"）；
- **任何外部验证必须用同一 `bbox`，否则验的不是同一件事**；
- 锁 `b4170` 3/3（签名带 dem / 换 DEM 则分位变 / 注释写明"全图"）。

### 判据有**适用域**（B4164 实测，别把"不适用"当"算法失效"）
- **「DEM 推演水系应走谷底（<0.40 分位）」只在 `flat` 成立**：
  `flat`（江汉平原）**0.162** ✓ ／ `hilly`（太湖东岸）**0.444** ✗（接近中位）。
  原因：平原的"水系"是**汇流累积**（必然走低洼）；丘陵的推演更像**坡面流**（不一定落谷底）。
- 顺带：`osm` 真实河道分位也随地形变（flat 0.236–0.308 / hilly 0.376）—— 丘陵真实河道本就更贴坡面。
- 工具：`node scripts/audit_water_valley_alignment.mjs --lat <..> --lng <..>`（纯 node 侧算，不依赖 3D UI；
  DEM 端点 **是 `GET /api/dem/copernicus?west/south/east/north/width/height`**，POST 会 404）。

### `user_activity-*.jsonl` 的 `type` 有**五种语义**（B4185，`durationMs` 含义随之变）
| `type` | 条数（全量） | `durationMs` 含义 |
|---|---|---|
| `request` | 52,730 | **API 请求耗时** |
| `calc` | 1,599 | 前端计算耗时 |
| `geo` | 521 | 地理查询耗时 |
| **`stay`** | **287** | **页面停留时长**（可达 `3,600,000ms`＝1 小时） |
| `map` | 86 | 地图交互 |
- **统计"最慢请求"必须 `type === 'request'`**（`scripts/log_window_summary.mjs:187` 已这么做）；
  不过滤会把 `stay` 的 1 小时当成"请求耗时"，Top 全是 `page:overview`。
- 实测（B4185 全量 2026-10~11）：非 `stay` 类 ≥30s 的请求 **140 条**，
  **Top 全是探针**（`node` UA，`POST /api/analyze` **155–196s**，10-22 批次压力测试）
  ⇒ B4159 挂账的 `dem/elevation` 47.5s **也属探针**，真实用户没有 ≥30s 的请求。

### 报告字段速查（**写探针前必查**，B4152 阴宅 + B4183 计算报告）
- `docs/阴宅报告字段分层速查_20261109.md` —— 阴宅：条文在**顶层** `passageEvidence`；建议在 `results[0].recommendations`；
  水系 `details.waterFeaturesList`；**穴点在 `details.bestPoints`**（不是 `veinStandard.points`）；穴情 `details.veinStandard.xueQing`
- **`node scripts/dump_report_keys.mjs`（B4195）** —— 真跑一次 `/api/calculate`，把**每个体系的顶层键 + 数组首项键**
  打出来，并列出**完整 105 个顶层键**。**写探针前先跑它，不要猜字段名**（B4183/B4194/B4195 共 3 次误判，
  其中 B4194 我只看 `qimenChart` 就断言"奇门没有格局"，实际在 `qimenResult`）
- `docs/计算报告字段速查_20261110.md` —— `/api/calculate`：**必须 `birthDateTime` + 登录**；
  四柱 `baziChart.year/month/day/hour`（**不是 `pillars`**）；八字大运 `majorLucks`；**紫微大运 `daxian`**；
  七政是 `xingqiResult`（无 `qizhengChart`）；**姓名/择日＝纯前端**，不进聚合报告

### 待办清单（B4161，按"谁能推进"分组）
- **A 需产品/用户决定**：①7 个前台隐藏模块是否恢复（能力就绪 7/7）②AI 阐释 40s 是否可接受
  ③影像建筑高度方案（无拍摄时刻 ⇒ 只能相对高度+置信区间）④需求 13 明星命例（需合法可核数据源）
  ⑤`terrarium 缺瓦片` 是否加冷却（**实测建议不改**：502 仅 1.55%/P50 9ms，B4157）
- **B 需数据/实证**：①`dem/elevation` 单次 47.5s 的上下文（需观测增强，B4159）
  ②阴宅 `dem_inferred` 水系分位（样本仅 1 条，B4104）③山区明堂"不纳气"是否过严（武夷山 4/5，需专家判据）
- **C 已登记暂不动**：①`yaoStars` 未实现（无据）②`fenjinAdvisory`/`wuxingValidation` 在 details 层无读者
  （**点级冗余副本**，面板读点级那份，B4160 已核实）③`补充资料` 16.1GB（用户古籍，任何脚本不许动）
- 详见 `docs/交付说明_20261109_B4101-B4140.md` 第七节。

### 写探针前必查（本段 8 次栽在同一处）
- **`docs/阴宅报告字段分层速查_20261109.md`** — `POST /api/fengshui/yin` 的三层结构：
  **顶层 10 键**（`passageEvidence` / `passageScoreAdjustment` / `overallScore` / `terrainType` …）｜
  **`results[0]` 6 键**（`recommendations` / `details` / `score` …）｜**`details` 63 键**。
  **跨层重名 2 个**（`terrainType` / `ancientScoringCriteria`）。
  高频误判对照：条文 ❌`results[0].passages` → ✅顶层 `passageEvidence`；建议 ❌`details.recommendations` → ✅`results[0].recommendations`；
  水系 ❌`details.waterFeatures`（空）→ ✅`details.waterFeaturesList`；穴情 ❌`details.xueQing` → ✅`details.veinStandard.xueQing`。
  工具：`scripts/lib/probe_keys.mjs` 的 `dumpKeys / pickPath / describeShape`。

### 设计规格与方案（B4887：13 份此前**无任何文档引用** ⇒ 接手者找不到）

- **规划**：`docs/P2_DEEP_ENHANCEMENT_PLAN.md`（P2 深化增强）·
  `docs/ziwei_visualization_enhancement_plan.md`（紫微可视化）·
  `docs/形家内容量化架构规划.md`（形家量化架构）
- **方案 / 管线**：`docs/服务端地图数据缓存方案.md` · `docs/条文补录管线.md` ·
  `docs/阴宅图层显示深度设计方案.md`
- **事件推演规格（7 份，同一模板）**：`docs/补全-{七政四余,八字,大定神数,皇极神数,紫微,邵子神数,铁板神数}事件推演规格.md`
- **锁**：`b4887` 断言「设计类文档（`plan|规划|规格|方案|管线|架构|spec`）必须被引用」；
  历史类（`记录|复盘|audit|报告`）允许孤儿。

### 算法详解
- `三神数全套重构详解.md` / `三神数算法详解.md` / `docs/三神数核对差异分析.md`（B0 交付物：D1-D5 邵子差异、G1-G9 铁板/皇极 Gap）
- `五大神数体系完整推算原理.md` / `三大神数逆向研究综合报告.md` / `算法逆向推算链路v42.md` / `条文术数语义深度解析.md`
- `大定神数整合研究报告.md` / `字典生成原理_完整推算体系.md`（**B4963/B4975：原写的「铁板神数完整计算方法报告」已不存在，直接删去该引用**——
  也不要改指向某份 `补全-…事件推演规格` 文档：它已由上方「设计规格与方案」的通配覆盖，
  **重复引用会破坏 `b4887` ④「删掉通配 ⇒ 7 份全变孤儿」的不变量**）
- `docs/COMPLETE_THEORY_ARCHITECTURE_PLAN.md` — 理论体系架构规划（七政/八字/紫微/阴宅/阳宅/条文库/可视化）

### 审计与评估报告（B5079：14 份此前**零引用** ⇒ 接手者找不到）
> 命名不带 `交接_` / `plan|规格|方案` 前缀，所以 `b4886`/`b4887` 都盖不到。
> **纯历史记录**（`古籍实装记录_B*` / `古籍对拍报告_B*` / `数据完整性报告_B*` / `运行日志分析报告_B*`）不列——它们按批次号搜即可。
- `docs/需求审计清单.md`（用户分批需求整理——**做需求前先看这份**）
- `docs/fengshui_rules_application_audit.md`（风水古籍规则提取与应用审计：**8,075 条条文 / 6,346 条可执行规则 / 78.6%**（2026-11-26 实测）；
  可复现：`npx tsx -e "import { runCoverageAudit, formatCoverageReport } from './src/engine/fengshui/passages/coverage_audit'; …"`）
- `docs/全体系规则覆盖度审计报告.md`（九大体系规则覆盖度）
- `docs/缺失项加入评估报告.md`（需求 8）
- `docs/data_acquisition_report.md`（皇极经世 / 邵子神数 数据源抓取）
- `docs/redeem_code_algorithm.md`（**授权兑换码算法与存储**——license 体系的权威说明）
- `docs/user_data_save_audit.md`（完整性 / 越权 / 格式化）｜ `docs/user_data_storage_audit.md`（需求⑥）
- `docs/完整报告载荷审计_20261027.md`（B3834：19MB 载荷前 3 键占 78.7%）
- `docs/探针等待策略审计_20261108.md`（B4039）｜ `docs/三元链else兜底清单_20261107.md`（B4004）
- `docs/堪舆集成反校专项报告.md`（排印本反校）｜ `docs/门店外煞检测覆盖审计.md`
- `docs/户型AI识别CubiCasa5k集成复盘.md`（户型上传 AI 识别）
- `docs/历史对话复盘与质变提升总结.md`｜ `docs/goal087_最终完成审计_20260902.md`｜ `docs/发布基线_20260901_寻龙点穴六阶段.md`

### 发布与工程
- `docs/生产构建一致性证据清单_20261022.md`（**dist 产物六面实测**：住宅/门店/迁坟/阴宅3D/阳宅五视图/门店子视图 + 接口与产物层 + 门禁 + 诚实边界）
- `docs/交接_20261022_B3416-B3430.md`（B3416–B3465 交接：批次结论 / 可复用探针 / 工作方式现状 / 已知坑）
- `docs/发布基线_20260221.md` / `docs/发布检查清单.md`（自动化基线：vitest/tsc/build 全绿标准）
- **`docs/cache_storage_inventory.md`**（**全栈**缓存盘点：服务端进程缓存 + 浏览器 localStorage/sessionStorage/IndexedDB 全量 key 分类）
  ｜ `docs/缓存清单.md`（2026-02 旧版，**已被取代**，仅留历史追溯 —— B5079）
- `docs/性能基线报告.md` / `docs/测试覆盖缺口.md` / `docs/卫星数据源说明.md` / `docs/真实IP获取部署配置.md`
- `DESIGN.md`（视觉设计指南）、`启动方法.txt`（用户原始需求整理）

---

**前端日志/上报必须安全序列化（B3601）**：`logger.error` 与 `reportActivity` 都不得直接 `JSON.stringify` 参数——
DOM 节点/React 事件是循环结构，一抛就会被 `catch {}` 吞掉，**真错误被"序列化错误"顶掉**（10-21 真实
`client_errors` 里那条 `Converting circular structure to JSON … HTMLButtonElement` 就是这么来的）。
用 `src/utils/logger.ts` 的 `safeSerialize()`（DOM → `<TAG>`、循环 → `[Circular]`、Error → stack）与
`telemetry.ts` 的 `safeTelemetryJson()`。

## 十、测试体系

**批命子项目（`批命/`）测试（B3590 起）**：独立部署的 life-kline 从零测试起步，锁在 `tests/batch_ming/`。
注意 `批命/` 有自己一份 `@google/genai`，**`vi.mock('@google/genai')` 打不中**（命中主仓库那份）——
要么拦全局 `fetch`（SDK 走 REST），要么按绝对路径 mock。

- 框架：Vitest（vitest.config.ts）+ Testing Library；tsconfig 排除 tests 目录（tests 独立 tsconfig）
- 分布：`tests/engine/`（bazi/date_selection/ai_audit 子目录）· `tests/components/` · `tests/server/` · `tests/utils/` · `tests/fixtures/` · **`tests/batch_ming/`（批命子项目，47 文件 / 247 用例）**
- **当前基线（2026-11-10 B4238 四片实测，vitest 4.1.12）**：**全仓全绿，0 失败**——
  | 片 | 文件 | 用例 |
  |---|---|---|
  | `tests/components` + `tests/utils` | **166** | **769** |
  | `tests/server`（**串行**，`--no-file-parallelism`） | **411**（+1 skip 文件） | **1,962 passed + 2 skipped** |
  | `tests/engine` shard 1/3 | **896**（+3 skip 文件） | **5,886 + 4 skipped**（共 899 文件 / 5,890 用例） |
  | `tests/engine` shard 2/3 | **898** | **5,727** |
  | `tests/engine` shard 3/3 | **895**（+3 skip 文件） | **5,979 + 3 skipped**（共 898 文件 / 5,982 用例） |
  **合计 ≈ 3,272 文件 / ≈ 20,340 用例**。`npx tsc --noEmit` **0 错误**。

  **最新（2026-12-08 B5578 四片复跑；walker 口径 `tests/` 全量 = **4,311 文件**，`audit:test-dirs --gate` 全绿）**：
  | 片 | 文件 | 用例 |
  |---|---|---|
  | `tests/engine` shard 1/3 | **959**（956 + 3 skip） | **6,143 + 4 skipped** |
  | `tests/engine` shard 2/3 | **959** | **6,025** |
  | `tests/engine` shard 3/3 | **959**（956 + 3 skip） | **6,244 + 3 skipped** |
  | `tests/server`（**串行**） | **767**（765 + 2 skip） | **3,546 + 7 skipped** |
  | `tests/components` | **325** | **1,155** |
  | `tests/utils` | **233** | **935** |
  | **`tests/batch_ming`**（批命子项目） | **51** | **263** |
  **合计 ≈ 4,311 文件 / ≈ 24,611 用例（+14 skipped），0 失败**（B5699：阴宅图例默认收起 + 防堆叠 + 图标 12px，+1 文件/+7 用例）；`src` 片 2 用例另计。

  **B5576 起：测试 worker 统一注入 `XMSY_EVIDENCE_DIR`（`tests/global_setup_safe_ports.ts`）**
  —— 跑测试**不再改写 `docs/evidence/` 下的跟踪文件**（此前每片会脏 1–7 个，只有 `at` 变）。
  往仓库写证据的脚本必须走 `scripts/lib/out_path.mjs` 的 `evidenceDir()/evidencePath()`；
  新闸门 `scripts/audit_evidence_write_scope.mjs --gate` 是代码卫生第 **44** 条；
  第 **46** 条是 `scripts/audit_enum_label_coverage.mjs --gate`（**9 对**闭合 union ↔ 中文映射，缺键红、解析失败也红）；
  第 **47** 条是 `scripts/audit_mingli_export_key_coverage.mjs --gate`（命理导出 105 键：有出口或已登记理由）；
  第 **48** 条是 `scripts/audit_export_parity.mjs --gate`（导出 vs 打印/PDF：阴/阳/命理 3 类关键词 + 补充章 + 长度比）；
  第 **49** 条是 `scripts/audit_bazi_table_invariants.mjs --gate`（十干长生/60 甲子纳音的外部锚 + 结构恒等式）；
  第 **50** 条是 `scripts/audit_zelri_table_invariants.mjs --gate`（二十四山/山→卦/山五行/黄道/建除的外部锚）；
  第 **51** 条是 `scripts/audit_mansion_table_invariants.mjs --gate`（28 宿顺序/总跨/连续/宿主 + 零宽登记）；
  第 **52** 条是 `scripts/audit_liuyao_table_invariants.mjs --gate`（八卦/64 卦/纳甲/六神/五行生克环）；
  第 **53** 条是 `scripts/audit_fengshui_gua_fallback.mjs --gate`（山名→卦名兜底必须留痕 + 留痕调用点下限）；
  第 **45** 条是 `scripts/audit_export_text_leaks.mjs --gate`（**157 章**导出正文 SSR：泄漏/空正文/空壳/缺章；
  含阳宅/阴宅真实报告夹具 + **7 组退化输入**（`report=null`/`{}`/半截 `baziChart`/风水 `data={}` 等；
  B5580 靠它抓到 `undefined 岁` 与空正文，B5581 抓到阳宅罗盘章整章 0 字）。

  **⚠️ 上表已作废（2026-11-25 B5071 四片实测；walker 全量 = 3,861）**：
  | 片 | 文件 | 用例 |
  |---|---|---|
  | `tests/engine` shard 1/3 | **947**（944 + 3 skip） | **6,094 + 4 skipped** |
  | `tests/engine` shard 2/3 | **947** | **5,966** |
  | `tests/engine` shard 3/3 | **947**（944 + 3 skip） | **6,203 + 3 skipped** |
  | `tests/server`（**串行**） | **626**（624 + 2 skip） | **2,988 + 7 skipped** |
  | `tests/components` + `tests/utils` | **343** | **1,530** |
  | **`tests/batch_ming`**（批命子项目） | **47** | **247** |
  **合计 ≈ 3,857 文件 / ≈ 23,035 用例（+14 skipped），0 失败**。
  （三片 engine 串行耗时 **799s / 862s / 980s**；`tests/server --no-file-parallelism` 单跑 **~26min**。）

  **⚠️ 上表已作废（2026-11-24 B5045 四片实测；`tests/` 全量 = **3,850 文件**）**：
  | 片 | 文件 | 用例 |
  |---|---|---|
  | `tests/engine` shard 1/3 | **944**（941 + 3 skip） | **6,093 + 4 skipped** |
  | `tests/engine` shard 2/3 | **947** | **5,966** |
  | `tests/engine` shard 3/3 | **944**（941 + 3 skip） | **6,203 + 3 skipped** |
  | `tests/server`（**串行**） | **615**（613 + 2 skip） | **2,928 + 7 skipped** |
  | `tests/components` | **231** | **907** |
  | `tests/utils` | **113** | **628** |
  | **`tests/batch_ming`**（批命子项目） | **47** | **247** |
  **合计 ≈ 3,841 文件 / ≈ 22,972 用例（+14 skipped），0 失败**。

  **⚠️ 上表已作废（2026-11-24 B5008 四片实测；`tests/` 全量 = **3,835 文件**）**：
  | 片 | 文件 | 用例 |
  |---|---|---|
  | `tests/engine` shard 1/3 | **944**（941 + 3 skip） | **6,093 + 4 skipped** |
  | `tests/engine` shard 2/3 | **946** | **5,961** |
  | `tests/engine` shard 3/3 | **943**（940 + 3 skip） | **6,198 + 3 skipped** |
  | `tests/server`（**串行**） | **609**（607 + 2 skip） | **2,894 + 7 skipped** |
  | `tests/components` + `tests/utils` | **337** | **1,500** |
  | **`tests/batch_ming`**（批命子项目） | **47** | **247** |
  **合计 ≈ 3,826 文件（walker 口径 3,835）/ ≈ 22,893 用例，0 失败**。
  （数字只写一次；**引用时以 `node scripts/audit_test_dir_coverage.mjs --gate` 的实时输出为准** —— `b4976` 按 ±2% 比对。）

  **⚠️ 上表已作废（2026-11-23 B4961 四片实测）**：
  | 片 | 文件 | 用例 |
  |---|---|---|
  | `tests/engine` shard 1/3 | **946**（943 + 3 skip） | **6,087 + 4 skipped** |
  | `tests/engine` shard 2/3 | **946** | **5,962** |
  | `tests/engine` shard 3/3 | **946**（943 + 3 skip） | **6,198 + 3 skipped** |
  | `tests/server`（**串行**） | **600**（597 + 2 skip） | **2,841 + 7 skipped** |
  | `tests/components` + `tests/utils` | **336** | **1,496** |
  | **`tests/batch_ming`**（批命子项目） | **47** | **247** |
  **合计 ≈ 3,822 文件 / ≈ 22,831 用例，0 失败**。
  （比 B4238 那次 **+542 文件 / +2,465 用例** —— 全是这 500+ 批新增的锁。）

  **⚠️ B4973：上表在 B4962 时**漏了 `tests/batch_ming`**（写成 3,767 / 22,558）——
  正是 B4883/B4971 记过两次的同一个错误："四片"被当成"全仓"，而 `vitest.config.ts` 的 `include`
  是 `tests/**`（**5 个含测试的目录**）。现由 `npm run audit:test-dirs` 机器兜底：
  `TEST_DIRS`（`scripts/lib/test_dirs.mjs`）列出全部目录，`tests/` 下新增目录不登记 ⇒ preflight 红。

  **⚠️ 这张表的"文件数"会随每批新增锁增长** ⇒ **以 `npm run audit:test-dirs` 的实时输出为准**；
  `b4976` 会拿 walker 的实测文件数与表里的数字比（**偏差 >2% 就红**，防止"表停在某一批"）。
  **跑整片的时机**：改 `src/engine/**` 或 `server/**` 后**至少跑对应整片**；
  **四片必须串行**（并行 → 线程相乘 → 成片超时假红，B3554/B3895）。

  **⚠️ B4883（2026-11-22）：上表是"**分域四片**"，**不含 `tests/batch_ming/`**。**
  而 `vitest.config.ts` 的 `include` **是 `tests/**/*.test.ts(x)`** ⇒ `preflight:full` 的 `--shard=N/4`（**全仓**
  分四片）**会**跑到它；手工分域跑时**极易漏**（本会话连续 76 批的"≈23,240"就是这么少算的）。
  **正确口径**：
  ```
  分域四片（engine 3 片 + server + components + utils）≈23,240
  + tests/batch_ming                                    47 文件 / 247 用例
  = 全仓 ≈23,487 用例
  ```
  **验收命令**：`npx vitest run tests/batch_ming`（15s，应 47/247 全绿）。
  **锁**：`tests/server/b4883_baseline_scope_lock.test.ts` 断言 AGENTS 的"分布"行**必须**列 `tests/batch_ming`。
  **引用基线前先看日期** —— 旧的"3,224 文件 / 20,027 用例（B4119）""3,114 / 19,547（B3945）""263 / 3,172（08-22）"均已作废。
  **四片必须串行**（并行会线程相乘 → 成片超时假红，B3554/B3895）。
  **全量复跑的时机**：任何一批改了 `src/engine/**` 或 `server/**` 之后，**至少跑对应整片**——
  本段（B4237 改 `dem_client` + `yin/index`）就是靠整片 `tests/engine` 抓到 `b4048` 的陈旧字面量锁。
- - **锁红先分两类（B5519）**：A 行为变更（旧断言与新行为不一致）→ 同步旧锁；B 数据/并发依赖（当天日志、并发超时）→ 改固定输入或单跑复验。**不许用「重跑就绿」一句话带过**——台账要写清是哪一类。
**换测试运行器或依赖树重解析后，每一片都要真跑**：样本文件不能代表整片（B3651 的自查教训）。
- 关键黄金测试：`three_systems_5cases.test.ts`（三神数端到端 5 例）、`dading_tieban.test.ts`（铁板书例 494 本命数）、`dading_shaozi.test.ts`（邵子三命数 4522/3562/9544）、`huangji_yearly_hexagram_audit.test.ts`（值年卦考证）、`processor_integration`（compileFullReport 端到端）、`geo_proxy.test.ts`（服务端地理代理）、`license_core.test.ts`
- 测试隔离：`LICENSE_DATA_FILE` / `CONFIG_FILE` 环境变量指向临时文件；登录限速为进程级单例
- 回归要求：改动后 `npx vitest run` + `npx tsc --noEmit` + `npm run build` 三绿（见发布检查清单）

---

## 十一、关键业务/开发红线（务必遵守）

1. **禁止脚本生成 `verified_original` 规则**：所有标记 `verified_original` 且 `canScore: true` 的规则必须经人工严谨校勘（README.md 顶部规范）
2. **规则必须真实**：包含古籍原文、规范化文本、结构化触发条件（`conditionSchema`），不得用 `"conditionSchema": "true"` 混淆
3. **伪规则归类**：临时辅助规则统一 `sourceVerification: "developer_note"` + `canScore: false`
4. **不引入无据改动**：算法实现须以交付包/详解/古籍为权威基准；无权威文本支撑时记录"简化实现"结论而非臆造（见三神数 D5/G6 处理方式）
5. **诚实化原则**：模拟数据必须明示（`simulated: boolean` + disclaimer）、数据源要诚实标注（如删除伪源 open-meteo-highres）
6. **服务端为地理出站唯一通道**：客户端零直连地图瓦片/DEM/POI（geo_keys.json 中的高德 key 不出现在浏览器网络栈）
7. **生产安全**：JWT_SECRET 非默认 ≥32 字符；ADMIN_TOKEN/PROFILE_QUERY_TOKEN 不配即 404；TRUST_PROXY 默认 0

---

## 十二、数据文件（server/data/）

| 文件 | 内容 |
|---|---|
| `config.json` | 业务配置中心（敏感项写入不回显） |
| `license_data.json` | 授权台账（设备/兑换核销/模块授权） |
| `case_library.json` | 命例库（+ .bak） |
| `customer_profiles/*.txt` | 手机号客户资料（键值行格式） |
| `knowledge_base.json` | 知识库 |
| `chat_log-*.jsonl` | AI 聊天日志 |
| `user_activity-*.jsonl` | 行为采集日志 |
| `dem_cache/` `geo_cache/` `tile_cache/` | 高程/地理/瓦片缓存（24h TTL） |

---

---
---

## 十三、历史迭代线（**全史已归档**）

> **2026-11-25（B5077）**：本文件原 **9,767 行 / 803KB**，其中 **9,267 行 / 762KB（95%）** 是历史迭代线（225 节）。
> 项目守则 §〇 要求"每轮做上下文自检、压缩优先"，而把 803KB 历史当项目说明注入每个会话，就是最大的上下文炸弹。
> ⇒ **逐字搬到 `docs/迭代线全史_20261125.md`**（内容一字未改），这里只留索引表。
>
> **怎么用**：按主题扫下表 → 记住节号 → 去归档文件搜 `### <节号>`（或直接搜批次号 `Bxxxx`）。
> **新批次不要往这里加**：结论进 `docs/问题发现台账.md`（正常记账），可复用的"口径"进本文件前面的规则段。

| 节 | 日期 | 批次 | 主题 |
|---|---|---|---|
| §15.61 | 2026-11-18/19 | B4671–B4689 | 阴宅 2D 深水区：开关/图例/导出三面齐 · 增量重绘三类漏洞 · 自证面 |
| §15.60 | 2026-11-18/19 | B4641–B4670 | 阴宅 2D × 3D **元素对齐 + 标注成倍 + 缩放丢标签** |
| §13.6 | 2026-10-22/23 | B3492–B3514 | 迭代线 B：可观测性 / 部署形态 / 测试隔离（，台账 868–890） |
| §15.71j | 2026-11-24 | B5001–B5013 | **单位与口径** + 一次静默炸测试的三层防复发 |
| §15.71i | 2026-11-23 | B4967–B4979 | **"全量"这个词害了三次** |
| §15.71h | 2026-11-23 | B4956–B4965 | **收口 —— 全量复跑 + 文档可信 + 门禁可信** |
| §15.71g | 2026-11-23 | B4947–B4955 | **"体检"三面 + 一次上游故障的完整归因** |
| §15.71f | 2026-11-23 | B4940–B4946 | **"缺字段"的四种正解** |
| §15.71e | 2026-11-23 | B4930–B4939 | **判据精度的收尾 + 四片重跑** |
| §15.71d | 2026-11-23 | B4918–B4929 | **台账旧条目 → 工具链 → 判据精度** |
| §15.71a | 2026-11-22 | B4816–B4839 | （24 批）：**面板截断清零 · 公网 521 根因 · 零引用分诊 · 缺口分两类** |
| §15.71c | 2026-11-22 | B4871–B4880 | （10 批）：**闸门体系自己不再自欺** |
| §15.71b | 2026-11-22 | B4840–B4870 | （25 批）：**判据自己会假绿 · 用户看到的 vs 引擎算的 · 八批前的自伤** |
| §15.70 | 2026-11-21 | B4810–B4816 | **「点了没发请求」≠「功能没了」；「计数减 1」可能是层级错了** |
| §15.69 | 2026-11-21 | B4796–B4809 | **「写进去」≠「有人读」≠「读对字段」；「有闸门」≠「判得准」** |
| §15.68 | 2026-11-21 | B4777–B4795 | **「写进日志」≠「有观测」；「闸门能跑」≠「判据精确」** |
| §15.67 | 2026-11-20 | B4767–B4776 | **「引擎有产出、用户看不见」与「闸门有判据、盲区没人管」** |
| §15.63 | 2026-11-19 | B4711–B4720 | 「两套实现 / 四个面」专项 |
| §15.62 | 2026-11-19 | B4693–B4708 | 「判据永不触发 / 字段恒空」专项 |
| §15.66 | 2026-11-18 | B4757–B4766 | 把"默认值/截断/闸门"三件事再各钉一根桩 |
| §15.65 | 2026-11-18 | B4740–B4756 | 把"看不清/看不到/看不到全"逐项变成数 |
| §15.64 | 2026-11-18 | B4723–B4739 | 阴宅 2D「空图层」收口 —— 占位三件套（图形 + 图例 + 自证计数） |
| §15.99 | 2026-11-17 | B4504 | 择日支持多家庭成员（第一版：**只提示，不改分**） |
| §15.98 | 2026-11-17 | B4503 | 阴宅 3D「线不完整」：静默截断 + 我自己的计数假差 |
| §15.97 | 2026-11-17 | B4501/B4502 | 用户反馈①：紫微/七政「展示不够」→ 22 个二层键无读者清零 |
| §15.96 | 2026-11-17 | B4500 | 负结论：出站链"预算覆盖"普查（只 DEM 两处漏管）+ 紫微大限模板复核 |
| §15.95 | 2026-11-17 | B4499 | DEM 总预算漏了"打开 COG / 取图像"这两步 |
| §15.94 | 2026-11-17 | B4496–B4498 | 清 backlog：修 3 项 + 1 项"已知缺口"单列 |
| §15.93 | 2026-11-17 | B4493–B4495 | 把"跨盘恒定"做成命令，并修它首跑抓到的两处 |
| §15.92 | 2026-11-17 | B4492 | 负结论：跨盘"字段/文案是否随盘变化"已扫完（其余健康） |
| §15.91 | 2026-11-17 | B4491 | B4482 的消费方兜底：'未定' 落红底、置信度 `null%` |
| §15.90 | 2026-11-17 | B4490 | b 整片复跑抓到 B4486 留下的死字段（顶层 `temporalEvidence`） |
| §15.89 | 2026-11-16 | B4490 | `ziweiChart.score` 恒 0（5 处消费全按 0 计） |
| §15.88 | 2026-11-16 | B4489 | 综合格局分恒 98/上等命格：七政格局分是**定点 ×100** |
| §15.87 | 2026-11-16 | B4488 | 领域「现代解读」与评级脱钩（低分/大凶仍在说好话） |
| §15.86 | 2026-11-16 | B4487 | 旁证把「核心风险」挤出屏幕（`slice(0,5)` 是隐形天花板） |
| §15.85 | 2026-11-16 | B4486 | 六爻/皇极 → 「时序旁证」（方案 A，不挂域/不计分） |
| §15.84 | 2026-11-16 | B4484 | b B4474– 后的 17 步门禁复检（全绿） |
| §15.83 | 2026-11-16 | B4484 | 紫微夹照在交互面板不可见（只在导出区） |
| §15.82 | 2026-11-16 | B4483 | 面板「人生维度」三项键名对不上（永远"数据不足"）+ 浮点泄漏 |
| §15.81 | 2026-11-16 | B4482 | 综合判语无回测样本时伪造 60%/C 级/"可断" |
| §15.80 | 2026-11-16 | B4481 | 日志证据历史丢失：6 个窗锁红（与真缺陷同形）→ 归档读取 + 显式登记 |
| §15.79 | 2026-11-16 | B4480 | 旁证进论证（只降不升的 `advisoryConsensus`，不改分） |
| §15.78 | 2026-11-16 | B4479 | 「恒 0」复核：七政三块注记是**稀有**不是断线（负结论 + 触发锁） |
| §15.77 | 2026-11-16 | B4478 | 六亲星条款被单字关键词吸进事业/婚姻（事业域 4/5 条错域） |
| §15.76 | 2026-11-16 | B4477 | 域级引文锚（`evidenceRefs`，条文 ID 可核对） |
| §15.75 | 2026-11-16 | B4476 | 五系一致性恒 `conflict`（19/20）：八字把权重当成了 0–100 分 |
| §15.74 | 2026-11-16 | B4475 | 九系论证补**旁证层**（大定九域 + 奇门用神，not-scored） |
| §15.73 | 2026-11-16 | B4474 | 紫微大限对象补字段（纯查表；四化/评分仍只在详批层） |
| §15.72 | 2026-11-16 | B4473 | 用户反馈「紫微/七政/九大体系论证不够」——量清后修「紫微夹照恒空 6/6」 |
| §15.71 | 2026-11-16 | B4471 | 否证：`dem/copernicus` 冷启动 502 是**链路带宽**，不是代理/代码 |
| §15.70 | 2026-11-16 | B4470 | b 四片全量基线（B4457– 之后，首次全绿） |
| §15.69 | 2026-11-16 | B4470 | engine 三片全量回归（≈2,751 文件 / ≈17,895 用例）+ 修 2 处读数/锁 |
| §15.68 | 2026-11-16 | B4469 | 测试不许依赖探针账号授权（47 脚本装离线兜底） |
| §15.67 | 2026-11-16 | B4468 | 交接文档（B4457–B4467）+ 锁的正则截断（`.tsx`→`.ts`） |
| §15.66 | 2026-11-16 | B4467 | 探针账号授权过期 ⇒ 周期复检假红 0/5（探针自签令牌） |
| §15.65 | 2026-11-16 | B4466 | 注册闭环验收（注册成功 → 自动登录 → 离开登录墙） |
| §15.64 | 2026-11-16 | B4465 | 手机号 +86/空格/横线被判"格式不正确"（注册卡死） |
| §15.63 | 2026-11-16 | B4464 | 用户反馈「注册填完后无法点击」→ 阻塞原因必须写在按钮下 |
| §15.62 | 2026-11-16 | B4463 | 浏览器侧 OSM 预取缓存（同地块反复分析不再重查 Overpass） |
| §15.61 | 2026-11-16 | B4462 | 发布重启空窗的真实用户失败 → 网关类错误自动重试一次 |
| §15.60 | 2026-11-16 | B4461 | 日志窗脚本：日期写错会静默返回"没有数据" |
| §15.59 | 2026-11-16 | B4460 | 半截报告打崩 `/api/verify` + `/api/diagnose`（`reading 'join'`） |
| §15.58 | 2026-11-16 | B4459 | 候选点没有上限：真实用户 70km 等了 52 秒 |
| §15.57 | 2026-11-13 | B4458 | 互校结论必须回流「数据可信度」（总览不许盖掉覆盖缺口） |
| §15.56 | 2026-11-13 | B4457 | 道路 OSM × 影像交叉校验（"没标"与"没抓到"必须分开） |
| §15.55 | 2026-11-13 | B4456 | 选脉优先近穴（距穴 11km 的脉也能被选中）+ 2D 落位首次通过 |
| §15.54 | 2026-11-13 | B4455 | 四片全量回归基线刷新（B4440–B4454 后） |
| §15.53 | 2026-11-13 | B4454 | 阴宅客户端缓存键无版本（+ 2D 三处修正） |
| §15.52 | 2026-11-13 | B4453 | 2D 调试钩子被**多实例覆盖**（4 个 TerrainMap 抢一个全局变量） |
| §15.51 | 2026-11-13 | B4452 | 龙脉路线不收尾到穴（"脉断在穴前"422–1268m） |
| §15.50 | 2026-11-13 | B4451 | 2D 地图叠加：坐标级验证**受阻**（先量化可见性 + 记受阻原因） |
| §15.49 | 2026-11-13 | B4450 | 瓦片坐标系按源换算（一次否证："卫星图整体偏 465m"不成立） |
| §15.48 | 2026-11-13 | B4449 | 城区护栏（城市阴影被判水）+ 残差进可信度 |
| §15.47 | 2026-11-13 | B4448 | 分类器再修（邻域 std）+ 弱信号不许独判"OSM 缺失" |
| §15.46 | 2026-11-13 | B4447 | 卫星影像分类把绿浊水判成植被/城区 |
| §15.45 | 2026-11-13 | B4446 | OSM 距离是「相对分析中心」而面板显示在穴位卡里 |
| §15.44 | 2026-11-13 | B4445 | `dem.resolution` 是请求值（10km 报 30m、实际 666m/格） |
| §15.43 | 2026-11-13 | B4444 | 五路证据合成「数据可信度」总览 |
| §15.42 | 2026-11-13 | B4443 | 卫星植被（NDVI）影像兜底 —— 死源下游清完（四处） |
| §15.41 | 2026-11-13 | B4442 | 岸线形态影像兜底 + "环带全 0 ≠ 未见水体" |
| §15.40 | 2026-11-13 | B4441 | `satelliteWaterEdge` 恒 undefined → 影像兜底（割脚水补盲从未触发） |
| §15.39 | 2026-11-13 | B4440 | 「卫星交叉校验」从来没跑过（NDWI 源 DNS 永久失效）→ 影像 RGB 兜底 |
| §15.38 | 2026-11-13 | B4439 | 龙脉「绘制准确性」首次量化（含一次否证） |
| §15.37 | 2026-11-13 | B4438 | 默认主题其实是浅色（`system` + 浅色系统 ⇒ 整站变白） |
| §15.36 | 2026-11-13 | B4437 | 交叉校验结论上屏（两处复用 + 渲染证据） |
| §15.35 | 2026-11-13 | B4436 | OSM × DEM 推演水系交叉校验（两版判据自己判错） |
| §15.34 | 2026-11-13 | B4434 | 明堂「零面积」逃过硬否决（严重度反了） |
| §15.33 | 2026-11-13 | B4435 | 注册「验证码不正确」= 发送与校验是两个不同的标识 |
| §15.32 | 2026-11-13 | B4433 | 触发率基线缺口径（引擎版本 / 朝向 / 取数条件） |
| §15.31 | 2026-11-13 | B4432 | 「改判据必须 bump 缓存版本」只有一行注释，7 批没人 bump |
| §15.30 | 2026-11-13 | B4431 | 「最低项为什么」在主流程里**根本不渲染**（首次拿到渲染证据） |
| §15.29 | 2026-11-13 | B4430 | 「最低项为什么」规则抽成纯模块 |
| §15.28 | 2026-11-13 | B4429 | 冒烟用**稳态**阈值卡**压测瞬时水位**（B4425「无从归因」的真因） |
| §15.27 | 2026-11-13 | B4428 | 分维明细**加不出显示的分**（五维逐项） |
| §15.26 | 2026-11-13 | B4427 | 帝陵墓位分归因（抬升来自 B4419）+ 探针字段名第 5、6 次读错 |
| §15.25 | 2026-11-13 | B4426 | preflight 失败证据落盘 + 未知参数 exit 2 |
| §15.24 | 2026-11-13 | B4425 | 硬否决只有结论、**没有量** |
| §15.23 | 2026-11-13 | B4424 | 「白虎开口」在**本来没有地形**的地块上恒真（B4041 同族） |
| §15.22 | 2026-11-13 | B4423 | 砂峰缺**显著性下限**：7cm 噪声被当成青龙/白虎 |
| §15.21 | 2026-11-13 | B4422 | 攒样本：`dem_inferred` 水系谷深 **n=25** —— 平原上判据**没有鉴别力** |
| §15.20 | 2026-11-13 | B4421 | 理想朝向 `+180`：**看起来像反了，但按纪律没动** |
| §15.19 | 2026-11-13 | B4420 | 「最低项…为什么」在**向维度**时一条都不显示 |
| §15.18 | 2026-11-13 | B4419 | `穴场坡度` **二次换算**：7° 显示成 82° |
| §15.17 | 2026-11-13 | B4418 | 阴宅识别准确性 12 批交接 + 新鲜度锁扩到**全部**交接文档 |
| §15.16 | 2026-11-13 | B4417 | 落实"粗层不作为成功"：overview 兜底标记 + 客户端换源 |
| §15.15 | 2026-11-13 | B4416 | **否证**：COG 单次读限时 20s→8s（会拿 215m 粗层冒充数据） |
| §15.14 | 2026-11-13 | B4415 | `range_cache_idle` 在"全冷读"时也报警 |
| §15.13 | 2026-11-13 | B4414 | 巡检把"22 次输入各不同"判成"缓存键不稳定" |
| §15.12 | 2026-11-13 | B4414 | B4406–B4413 改评分链后的**端到端回归复核** |
| §15.11 | 2026-11-13 | B4413 | **否证**："名墓低分是因为坐标取错" |
| §15.10 | 2026-11-13 | B4412 | 地形判据三处不一致（筛选放宽/评分不放宽 · 宝顶判河道 · 5×5 窗把 14° 坡当悬崖） |
| §15.09 | 2026-11-13 | B4411 | 评估卡只有"龙75/砂62/水0"五个数字 —— 看不出为什么 |
| §15.08 | 2026-11-13 | B4410 | 三盘分**没归一化** ⇒ `向` 维度在所有地块上被系统性压低 |
| §15.07 | 2026-11-13 | B4409 | 名墓实测：**名墓基线量的是"半径内最好点"，不是"墓本身"** |
| §15.06 | 2026-11-13 | B4408 | 四象方位**实测正确**，但此前没有锁 |
| §15.05 | 2026-11-13 | B4407 | 元素准确性：给"水是否走谷底"造一个**先自证过**的判据 |
| §15.04 | 2026-11-13 | B4406 | 阴宅识别准确性：**缺水形被当成"明堂水"**（点亮 5 条条文各 +3） |
| §15.03 | 2026-11-13 | B4405 | `/api/chat` 的 `message` 只判 truthy（500 + 静默 200） |
| §15.02 | 2026-11-13 | B4404 | 空报告在 `verify` / `diagnose` 上**也能拿到"结论"** |
| §15.01 | 2026-11-13 | B4403 | `/api/analyze/cross-validation` 什么都收，还回"验证结果" |
| §15.00 | 2026-11-13 | B4402 | 奇门四柱分量：`hour:99 / month:13 / day:0` 都排出一张盘 |
| §13.99 | 2026-11-11 | B4298 | 迭代线（，台账 1614）—— **"字段存在" ≠ "字段落盘"；两套探针判定的可靠性不同** |
| §13.98 | 2026-11-11 | B4297 | 迭代线（，台账 1613）—— **"真实用户"要先过 UA 对账；锁不写窗口长度** |
| §13.97 | 2026-11-11 | B4296 | 迭代线（，台账 1612）—— **闸门红要说清"是哪一种红"** |
| §13.96 | 2026-11-11 | B4295 | 迭代线（，台账 1611）—— **否掉一个假设也是结论** |
| §13.95 | 2026-11-11 | B4294 | 迭代线（，台账 1610）—— **"耗时"要配"工作量"才有解释力** |
| §13.94 | 2026-11-11 | B4293/B4293 | 迭代线（b，台账 1609）—— **阴宅同步 CPU 阻塞全进程：先把阻塞变成数** |
| §13.93 | 2026-11-11 | B4292 | 迭代线（，台账 1608）—— **入口类改动要断言"状态迁移"，不是"按钮在不在"** |
| §13.92 | 2026-11-11 | B4291 | 迭代线（，台账 1607）—— **"加了入口"≠"入口能到达"** |
| §13.91 | 2026-11-11 | B4290 | 迭代线（，台账 1606）—— **密钥内联进前端 bundle：实证 + 三条缓解** |
| §13.90 | 2026-11-11 | B4289 | 迭代线（，台账 1605）—— **"文件里对"≠"屏幕上对"（真浏览器读计算样式）** |
| §13.89 | 2026-11-11 | B4288 | 迭代线（，台账 1604）—— **缺口要"收口"：先查现成能力，再谈装依赖** |
| §13.88 | 2026-11-11 | B4287 | 迭代线（，台账 1603）—— **"能跑"不等于"能独立跑"** |
| §13.87 | 2026-11-11 | B4286 | 迭代线（，台账 1602）—— **"一张大图铺成 PDF"有硬上限** |
| §13.86 | 2026-11-11 | B4285 | 迭代线（，台账 1601）—— **"默认安全"不是"安全"：每条出口要单独验证** |
| §13.85 | 2026-11-11 | B4284 | 迭代线（，台账 1600）—— **导出 = 把不可信内容搬进另一个容器** |
| §13.84 | 2026-11-11 | B4283 | 迭代线（，台账 1599）—— **`as any` 读配置 = 运行时把类型删掉** |
| §13.83 | 2026-11-11 | B4282 | 迭代线（，台账 1598）—— **相邻两行最容易漏：修完一处要 grep 同一危险模式** |
| §13.82 | 2026-11-11 | B4281 | 迭代线（，台账 1597）—— **初始化里的 parse = 用户连自救入口都看不到** |
| §13.81 | 2026-11-11 | B4280 | 迭代线（，台账 1596）—— **"只在成功时回收"= 永久垃圾** |
| §13.80 | 2026-11-11 | B4279 | 迭代线（，台账 1595）—— **"成功"与"落盘"是两件事** |
| §13.79 | 2026-11-11 | B4278 | 迭代线（，台账 1594）—— **失败路径也要有内容：结论 + 动作 + 痕迹** |
| §13.78 | 2026-11-11 | B4277 | 迭代线（，台账 1593）—— **写死模型名 = 把可用性押在别人的改名节奏上** |
| §13.77 | 2026-11-11 | B4276 | 迭代线（，台账 1592）—— **"请求里写了 schema" ≠ "回来一定合规"** |
| §13.76 | 2026-11-11 | B4275 | 迭代线（，台账 1591）—— **第三层证据：把叶子组件抽出来真渲染** |
| §13.75 | 2026-11-11 | B4274 | 迭代线（，台账 1590）—— **证据链三层：源码有 → 产物有 → 真机渲染有** |
| §13.74 | 2026-11-11 | B4273 | 迭代线（，台账 1589）—— **提示词写对 ≠ 行为正确：客户端要有可执行校验** |
| §13.73 | 2026-11-11 | B4272 | 迭代线（，台账 1588）—— **遗留写法闸门：命中就红 + 条数下限** |
| §13.72 | 2026-11-11 | B4271 | 迭代线（，台账 1587）—— **修一处 ≠ 修一类：判据半径是全文件** |
| §13.71 | 2026-11-11 | B4270 | 迭代线（，台账 1586）—— **死资产也会腐化：使用矩阵 + 未使用资产也要对拍** |
| §13.70 | 2026-11-11 | B4269 | 迭代线（，台账 1585）—— **注释里的规则 ≠ 实现里的规则** |
| §13.69 | 2026-11-11 | B4268 | 迭代线（，台账 1584）—— **区间指向"另一域"** |
| §13.68 | 2026-11-11 | B4267 | 迭代线（，台账 1583）—— **多加一道"藏干半分"，全线 ID 偏移** |
| §13.67 | 2026-11-11 | B4266 | 迭代线（，台账 1582）—— **同一术语两套算法：单看都对，对照才互斥** |
| §13.66 | 2026-11-11 | B4265 | 迭代线（，台账 1581）—— **公式的结构错只能靠"实算反算"抓** |
| §13.65 | 2026-11-11 | B4264 | 迭代线（，台账 1580）—— **"没发现问题"也要落台账，并补上锁** |
| §13.64 | 2026-11-11 | B4263 | 迭代线（，台账 1579）—— **五黄/二黑：45° 旋转公式 vs 洛书查表** |
| §13.63 | 2026-11-11 | B4262 | 迭代线（，台账 1578）—— **两项互换：抽查永远查不出来** |
| §13.62 | 2026-11-11 | B4261 | 迭代线（，台账 1577）—— **"现在对"不是锁：副本要逐个设对拍点** |
| §13.61 | 2026-11-11 | B4260 | 迭代线（，台账 1576）—— **"待考证"先复查一次；禁串锁会被自己的说明命中** |
| §13.60 | 2026-11-11 | B4259 | 迭代线（，台账 1575）—— **空亡的定义域是"旬"，不是"地支"** |
| §13.59 | 2026-11-11 | B4258 | 迭代线（，台账 1574）—— **条文 ID 区间指向"没有条文的地方"** |
| §13.58 | 2026-11-11 | B4257 | 迭代线（，台账 1573）—— **同名三套数理：先问主路径用哪一个** |
| §13.57 | 2026-11-11 | B4256 | 迭代线（，台账 1572）—— **元会运世：输入被换掉了** |
| §13.56 | 2026-11-11 | B4255 | 迭代线（，台账 1571）—— **第三张"等差假表"：卦气分** |
| §13.55 | 2026-11-11 | B4253/B4254 | 迭代线（，台账 1570）—— **结构不一致比数值错更难发现 + 同一个坑要上闸门** |
| §13.54 | 2026-11-11 | B4252 | 迭代线（，台账 1569）—— **值年卦：提示词另立公式，还把爻数当卦数** |
| §13.53 | 2026-11-11 | B4251 | 迭代线（，台账 1568）—— **"有规律的错表"最难怀疑** |
| §13.52 | 2026-11-11 | B4249/B4250 | 迭代线（，台账 1567）—— **提示词规则分级：算法级必须逐条对拍** |
| §13.51 | 2026-11-11 | B4248 | 迭代线（，台账 1566）—— **给模型的"事实底稿"错了不会报错** |
| §13.50 | 2026-11-11 | B4247 | 迭代线（，台账 1565）—— **同一类缺陷会成片出现：把"所有副本"逐张对拍** |
| §13.49 | 2026-11-11 | B4246 | 迭代线（，台账 1564）—— **提示词也是代码：壬干化科"盘上一种、解释里另一种"** |
| §13.48 | 2026-11-11 | B4245 | 迭代线（，台账 1563）—— **"有读者"有三层，只有第三层能决定"能不能裁"** |
| §13.47 | 2026-11-11 | B4244 | 迭代线（，台账 1562）—— **"面板能打开"≠"面板上有内容"（冒烟层）** |
| §13.46 | 2026-11-11 | B4243 | 迭代线（，台账 1561）—— **B4241 的镜像：工具看不见"读者"** |
| §13.45 | 2026-11-11 | B4242 | 迭代线（，台账 1560）—— **"改过但没复验"的地方要单独复验** |
| §13.44 | 2026-11-11 | B4241 | 迭代线（，台账 1559）—— **"工具报缺"先问"它看得见生产者吗"** |
| §13.43 | 2026-11-11 | B4240 | 迭代线（，台账 1558）—— **读数反常先怀疑自己的换算** |
| §13.42 | 2026-11-10 | B4239 | 迭代线（，台账 1557）—— **扫描器清单第三批：分类要锚定，别用前缀** |
| §13.41 | 2026-11-10 | B4238 | 迭代线（，台账 1556）—— **改了引擎就跑整片；基线更新** |
| §13.40 | 2026-11-10 | B4237 | 迭代线（，台账 1555）—— **装饰项把主判据拖死：桥塔查询的"只舍建筑"重试** |
| §13.39 | 2026-11-10 | B4236 | 迭代线（，台账 1554）—— **一次被自己否掉的优化：进程内 A/B 骗了我** |
| §13.38 | 2026-11-10 | B4235 | 迭代线（，台账 1553）—— **"数据到了"≠"用户看见了"；渲染验证可以拦截+合成** |
| §13.37 | 2026-11-10 | B4234 | 迭代线（，台账 1552）—— **"冷启动"要按段分配，别一格一格地猜** |
| §13.36 | 2026-11-10 | B4233 | 迭代线（，台账 1551）—— **决定 2.6s 的那个缓存，此前没人能看见它命中没有** |
| §13.35 | 2026-11-10 | B4232 | 迭代线（，台账 1550）—— **"这一段慢"先分清"算得慢"还是"第一次算得慢"** |
| §13.34 | 2026-11-10 | B4231 | 迭代线（，台账 1549）—— **"12.6s"是算出来的不是传出来的；分段测量要能复跑** |
| §13.33 | 2026-11-10 | B4229–B4230 | 迭代线（，台账 1548）—— **NA 不许压过 FAIL；遥测要给读者** |
| §13.32 | 2026-11-10 | B4228 | 迭代线（，台账 1547）—— **前端计算耗时打点恒 0（494+37+18 条）** |
| §13.31 | 2026-11-10 | B4226–B4227 | 迭代线（，台账 1545–1546）—— **"跳过"要分确定/瞬时；预压不许压模板串** |
| §13.30 | 2026-11-10 | B4225 | 迭代线（，台账 1544）—— **同一批 URL 被两次合各取一遍（缺在飞去重）** |
| §13.29 | 2026-11-10 | B4224 | 迭代线（，台账 1543）—— **等待不一定能缩短，但"让人看见在等"当下就能做** |
| §13.28 | 2026-11-10 | B4223 | 迭代线（，台账 1542）—— **观测对象要选对：用户等的是"浏览器到出结果"** |
| §13.27 | 2026-11-10 | B4220–B4222 | 迭代线（，台账 1539–1541）—— **基线的三条"自欺"通道：子集写入 / 只比 median / 降级结果被缓存** |
| §13.26 | 2026-11-10 | B4217 | 迭代线（，台账 1536）—— **"单次便宜但占比很高" ⇒ 问它被谁在循环里调** |
| §13.25 | 2026-11-10 | B4214–B4216 | 迭代线（，台账 1534–1535）—— **预取漏字段是"必然丢数据"；"计算慢"要单独量** |
| §13.24 | 2026-11-10 | B4209–B4212 | 迭代线（，台账 1527–1532）—— **能看见慢 ≠ 能说清为什么慢；"降级"是一个集合不是一个开关** |
| §13.23 | 2026-11-10 | B4197–B4204 | 迭代线（，台账 1519–1526）—— **用户反馈驱动的 8 批 402 链** |
| §13.22 | 2026-11-09 | B4101–B4174 | 迭代线（，台账 1435–1497） |
| §13.22c | 2026-11-08 | B4040–B4052 | 晚迭代线（，台账 1366–1378）—— **数据链与判据的"永远 0/永远触发"** |
| §13.22b | 2026-11-08 | B4015–B4035 | 迭代线（，台账 1362–1368）—— **可测性 / 可见性 / 数字真实性** |
| §13.22 | 2026-11-07 | B3960–B3996 | 迭代线（，台账 1289–1324）：四档兜底清零 + 生产发布 + 全仓回归归零 |
| §13.21 | 2026-10-28 | B3836–B3870 | 迭代线（，台账 1169–1201） |
| §13.20 | 2026-10-26 | B3761–B3767 | 夜 网络等待的"三段砍法" + 一次真实下线 |
| §13.19 | 2026-10-26 | B3754–B3760 | 阴宅 22 秒的真相 + "站内相对路径"这个坑的四种面孔 |
| §13.18 | 2026-10-26 | B3753 | 降级日志的级别问题 |
| §13.17 | 2026-10-26 | B3750–B3752 | 迭代线：真实水系/道路"从未进来"的三个独立断点 |
| §13.15 | 2026-10-26 | B3705–B3734 | 凌晨迭代线（，台账 1069–1099） |
| §13.14 | 2026-10-25 | B3685–B3696 | 白天迭代线（，台账 1052–1062） |
| §13.13 | 2026-10-25 | B3635–B3662 | 凌晨（，台账 1010–1032）：把"验收"本身做成不会骗人的东西 |
| §13.12 | 2026-10-24 | B3635–B3644 | 深夜（，台账 1010–1014）：先用数据定位，再改；以及"锁位置"与"假警报"的连续收口 |
| §13.11 | 2026-10-24 | B3633–B3634 | 夜（，台账 1008–1009）：发布不再有「空窗」+ 锁位置的老病收口 |
| §13.10 | 2026-10-24 | B3604–B3632 | 迭代线（，台账 980–1007）：部署不再弄坏线上 / 出站快路径 |
| §13.1c | 2026-10-24 | B3615–B3624 | 迭代线（，台账 991–999）——**部署自证** |
| §13.1b | 2026-10-24 | B3603–B3614 | 迭代线（，台账 979–990）——**部署可靠性** |
| §13.9 | 2026-10-23 | B3561–B3580 | 迭代线（，台账 936–955）：上线 + 事故 + 工具化 |
| §13.8 | 2026-10-23 | — | 工具清单（排查/取证，全部只读或默认 dry-run） |
| §13.7 | 2026-10-23 | B3550–B3561 | 迭代线（，台账 925–936）：历史数据安全 + 测试稳定性 |
| §13.5 | 2026-10-22 | B3482–B3491 | 迭代线 A：首页 524 根因链 + 生产可用性（，台账 857–867） |
| §13.4 | 2026-10-22 | B3416–B3453 | 实机探针纪律 + 性能基线（，） |
| §13.3 | 2026-10-22 | B3406–B3416 | 迭代线（，台账 795–804） |
| §13.2 | 2026-10-21 | B3362–B3405 | 迭代线（，台账 752–794） |
| §13.1 | 2026-10-21 | B3330–B3361 | 迭代线（，台账 720–751） |
| §13.16 | — | B3741–B3748 | 阴宅 3D「慢 + 贴合差」专项（，台账 1105–1109） |
