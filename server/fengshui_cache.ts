/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 需求⑥：风水四模块（yang / qi-flow / yin / luopan）服务端进程缓存。
 *
 * 背景：server.ts 的四个风水端点此前全部直接计算返回，未走任何进程缓存
 * （仅 /api/fengshui/terrain 有自有 demCache）。本模块提供：
 *   1. fengshuiCache —— 独立 createTtlCache 实例（max 50 / TTL 10min，
 *      与 engineResultCache 口径一致；独立实例避免与命理缓存 key 冲突/互相挤占）；
 *   2. buildFengshuiCacheKey —— 规范化指纹 key（端点前缀 + 全量入参 sha1 摘要），
 *      键序无关（stableStringify 递归键排序）、不同参数必不互相命中；
 *   3. buildYinCacheKeyBody —— yin 端点专用入参规整：剔除 DEM 大数据，
 *      以 demPresent 0/1 标记 + demHash 内容指纹入 key（见下），
 *      customPassages 影响结果 → sha1 摘要入 key。
 *
 * DEM 内容指纹说明：dem 由客户端按 demSource 多源回退（copernicus → terrarium →
 * open-meteo → 合成地形）拉取后随请求上传，故同 bbox + resolution 下 DEM 内容
 * 并不确定（数据源不同 / 某源超时回退都会改变实际内容）。因此缓存 key 必须覆盖
 * DEM 实际内容指纹（含 metadata.source 数据源维度），不能仅凭 demPresent 0/1 复用，
 * 否则用户切换数据源或某次回退后会在 TTL 内命中旧 DEM 的结果。
 */
import { createHash } from 'crypto';
import { createTtlCache, type TtlCache } from './engine_cache.ts';
import { stableStringify } from './calculate_cache.ts';

/** 风水分析结果进程缓存（max 50 / TTL 10 分钟，与 engineResultCache 口径一致） */
// B3826：50 条之外再加 **384MB 字节上限**（风水报告同样是大对象；实测 3 次完整分析 RSS +680MB，
// 只按条数限制回答不了"缓存到底吃了多少内存"）
export const fengshuiCache: TtlCache<any> = createTtlCache<any>(50, 10 * 60 * 1000, { maxBytes: 384 * 1024 * 1024 });

/** 接入缓存的端点前缀（key 可读性 + 端点间隔离） */
export type FengshuiCacheEndpoint = 'yang' | 'qi-flow' | 'yin' | 'luopan';

/**
 * 生成风水分析缓存 key：`fs:{endpoint}:{sha1 前 16 位}`。
 * - stableStringify 键排序 → 同参数不同键序得到同 key；
 * - sha1 摘要防止超长 key（户型/楼层/描述等字段可能很大）；
 * - 调用方需先剔除不宜入 key 的大字段（yin 的 dem 走 buildYinCacheKeyBody）。
 */
export function buildFengshuiCacheKey(endpoint: FengshuiCacheEndpoint, body: unknown): string {
  const fingerprint = createHash('sha1').update(stableStringify(body)).digest('hex').slice(0, 16);
  return `fs:${endpoint}:${FS_ENGINE_CACHE_VERSION}:${fingerprint}`;
}

/**
 * DEM 内容指纹（行主序稳定摘要）。
 * - data 可能为 Float32Array（直传/测试）、普通数组或 JSON 传输后的
 *   { "0": v, "1": v, ... } 数字键对象：统一按索引升序取值再摘要，键序/类型稳定；
 * - 摘要同时覆盖 width/height/bbox/resolution/metadata（含 source 数据源、
 *   synthetic 降级标记）→ 同 bbox+resolution 下不同 DEM 内容/数据源不互相命中；
 * - 分析是重操作（≤100×100 网格），摘要开销可忽略。
 */
/**
 * B3853c：**诊断用**——把 DEM 指纹拆成"数值"与"元数据"两半。
 * 目的：`hits 0` 到底是"每次上传的地形数值不同"（命中不了是**正确**行为），
 * 还是"数值一样但 metadata 里有每次变的字段"（那是**过度分桶**，该修）。
 */
export function demFingerprintParts(dem: unknown): { dataHash: string; metaHash: string } {
  if (!dem || typeof dem !== 'object') return { dataHash: 'none', metaHash: 'none' };
  const { data, ...meta } = dem as Record<string, unknown>;
  const values: number[] = [];
  if (typeof data === 'object' && data !== null) {
    if (ArrayBuffer.isView(data)) {
      const view = data as unknown as ArrayLike<number>;
      for (let i = 0; i < view.length; i++) values.push(Number(view[i]));
    } else if (Array.isArray(data)) {
      for (let i = 0; i < data.length; i++) values.push(Number(data[i]));
    } else {
      const keys = Object.keys(data as Record<string, unknown>).sort((a, b) => Number(a) - Number(b));
      for (const k of keys) values.push(Number((data as Record<string, unknown>)[k]));
    }
  }
  return {
    dataHash: createHash('sha1').update(stableStringify(values)).digest('hex').slice(0, 8),
    metaHash: createHash('sha1').update(stableStringify(meta)).digest('hex').slice(0, 8),
  };
}

function demFingerprint(dem: unknown): string {
  if (!dem || typeof dem !== 'object') return 'none';
  const { data, ...meta } = dem as Record<string, unknown>;
  const values: number[] = [];
  if (typeof data === 'object' && data !== null) {
    if (ArrayBuffer.isView(data)) {
      // Float32Array 等 TypedArray：按内存行主序直接取值
      const view = data as unknown as ArrayLike<number>;
      for (let i = 0; i < view.length; i++) values.push(Number(view[i]));
    } else if (Array.isArray(data)) {
      for (let i = 0; i < data.length; i++) values.push(Number(data[i]));
    } else {
      // JSON 序列化后的 Float32Array：整型键按数值升序枚举 → 行主序稳定
      const keys = Object.keys(data as Record<string, unknown>).sort((a, b) => Number(a) - Number(b));
      for (const k of keys) values.push(Number((data as Record<string, unknown>)[k]));
    }
  }
  return createHash('sha1').update(stableStringify([meta, values])).digest('hex').slice(0, 16);
}

/** 风水引擎缓存版本（引擎算法变更时递增，防止用户命中旧版本缓存结果） */
/** 风水引擎缓存版本（B418 钉字面量：b418_version_pins.test.ts 断言防静默回退）；
 *  B2634：龙法深化/龙真伪门槛 path≥5→≥2（主脉短点时不致静默缺失裁断） */
// B3387：引擎算法变更必须 bump 版本，否则同坐标同 DEM 的旧报告会在 TTL 内继续命中
// （实机教训：B3385 平原兜底加入后，重复跑开封仍读回旧报告「0 条」，误判为 UI 缺陷）。
// 本次因平洋龙法/平原兜底/寻龙判据变更 → 2026-10-09-1 → 2026-10-21-2。
// B3388：低分 DEM 免责标记（lowResCaveat）入契约 → 再 bump 至 2026-10-21-3。
/**
 * 引擎算法语义版本 —— **改算法必须 bump**，否则 TTL 内直接命中旧报告
 * （AGENTS §8：B3387 立此规矩，之后多次因忘 bump 而"改了没效果"）。
 *
 * 2026-11-08-1（B4041）：水形「反弓」判据从"距离比"改为"几何凸面朝穴"；
 *   明堂未解析时不再判「明堂不纳气」（两者叠加曾导致 4 地块 20/20 候选全被否决）。
 *
 * **2026-11-13-40（B4432）—— 补一次漏掉的 bump**（2026-11-08-39 之后共有 7 批改了判据/分数却没人 bump）：
 *   · B4409 候选点并入"用户指的那一点"（`generateXueCandidates(..., seedPoints)`）；
 *   · B4410 三盘分归一化 `threePlateScore()`（向维 26–34 → 39–47）；
 *   · B4412 `adaptiveTerrainLimits()` 两侧同口径 + 局部高点豁免 + 悬崖改 1 格邻域；
 *   · B4419 穴场坡度**度/弧度二次换算**修正（82° → 7°）；
 *   · B4423 砂峰显著性下限 3m（7cm 噪声不再当青龙/白虎）；
 *   · B4424 白虎开口要求扇区确有起伏（≥3m），海岛/平原不再恒真否决；
 *   · B4428 五维明细补 `baseScore` / 后置调整同步（**口径变、分数不变**，但报告形状变了）。
 * 后果不 bump 会怎样：TTL（10 分钟）内同坐标同 DEM 直接命中**旧判据算出的报告**，
 * 表现为"改了没效果"（B3387 的同款）——本轮 B4427 的分数采集就可能落在这种旧条目上。
 *
 * 2026-11-13-41（B4434）：`analyzeMingTang` 增 `resolved`（"算过没有"由引擎明说），
 *   `collectVetoReasons` 不再用"innerArea/outerArea/openness 全为 0"猜"未解析"——
 *   实测同一地块（武夷山）`openness` 恒 0（前方 ±45°/200m 一处平缓都没有），
 *   但 `area 0` 的朝向**逃过**硬否决（69–86 分），`area 900` 的朝向被硬否（40）⇒ 严重度反了。
 *   修后"零明堂"同样判「明堂不纳气」。
 *   证据：本批**新闸门 `audit:cache-bump` 首次实战就抓到这次漏 bump**（preflight 代码卫生直接红）。
 *
 * 2026-11-13-42（B4436）：**报告形状 + 建议文案**变更 —— 新增 `details.waterCrossValidation`
 *   （OSM × DEM 推演水系交叉校验，五态）与对应的 `recommendations` 一行。
 *   虽不改任何分数，但旧缓存报告里没有这个字段 ⇒ 用户会以为"功能没上线"（B4428 同款：形状变也要 bump）。
 *
 * 2026-11-13-43（B4440）：`details.satelliteWaterCross` 在 **NDWI 源不可用**时改由
 *   天地图 18 级影像 RGB 分类兜底（`source:'imagery_rgb'`）。旧缓存里该字段恒为 `unavailable`。
 *
 * 2026-11-13-44（B4441）：`details.satelliteWaterEdge` 在 NDWI 不可用时由影像 RGB 兜底
 *   （此前恒 undefined ⇒ `detectWaterShas()` 的"影像补盲割脚水"分支从未触发）。
 *
 * 2026-11-13-45（B4442）：`details.satelliteShorelineShape` 同步加影像兜底
 *   （岸线形态在 NDWI 死源后恒 undefined；影像 `ringWaterRatios` 同量纲 ⇒ 同一判定器出形态）。
 *
 * 2026-11-13-46（B4443）：`details.satelliteVegetationCross` 加影像 RGB 植被兜底
 *   （NDVI 死源 ⇒ 此前恒 `unavailable`，"卫星草木疏密证据"从未参与判断）。
 *
 * 2026-11-13-47（B4444）：新增 `details.dataTrust`（五路证据可信度总览）+ `recommendations` 一行。
 *
 * 2026-11-13-48（B4445）：DEM 分辨率口径修正 —— 合成兜底/gridCap 下的 `resolution` 曾照抄"请求值"
 *   （R=10km 报 30m、实际 666m/格）；现写**有效每格米数**，并影响龙脉降级归因与可信度定级。
 *
 * 2026-11-13-76（B4551）：**修丛辰法月建 off-by-one**（`(month-1+2)%12` 把 3 月算成辰，应为卯）
 * 2026-11-17-91（B4641b）：桥标签索引修正（用 bridgePos 计数而非 bridgePer，首版一条都出不来）。
 * 2026-11-17-90（B4641）：3D 补过峡/桥/铁路文字标识（此前过峡无字、桥 161 座时零标签、铁路无标签）。
 * 2026-11-17-89（B4639）：3D 新增「淡化陡坡水带」开关（默认关；配置项进引擎 config）。
 * 2026-11-17-88（B4632）：报告新增顶层 qizhengRecentYears（七政近 10 年）——形状变必须 bump。
 * 2026-11-17-87（B4623）：3D 水文折线补陡坡段计数（斜率>1 的段数与最大斜率），只观测不改绘制。
 * 2026-11-17-86（B4597）：水文折线丢弃 bbox 外点 + 跳过相邻高差异常线段（截图尖刺即此）。
 * 2026-11-17-85（B4596c）：洼心柱夹到地形宽 1.2% 并加粗（实测 4.5%×40km≈1.8km 才是截图尖刺）。
 * 2026-11-17-84（B4595）：3D 洼心柱高度夹取（深盆地不再画成细长尖刺）。
 * 2026-11-17-83（B4592）：3D 车行道路 400→1500（关林城区实测 1266 条）。
 * 2026-11-17-82（B4591）：3D 水体 120→800（实测 795 条）、洼地 60→200（实测 136 个）。
 * 2026-11-17-81（B4590）：3D 洼地上限 24→60（丢弃数可见）。
 * 2026-11-17-80（B4589）：3D 车行道路上限 30→400（西湖 461 条不再丢 431 条）。
 * 2026-11-17-79（B4588）：3D OSM 水体上限 20→120（西湖 62 条不再丢 42 条）——渲染口径变，bump 以便重算。
 * 2026-11-17-78（B4586）：报告新增顶层 `qizhengXianShensha`（七政限运神煞摘要）——形状变必须 bump。
 * 2026-11-17-77（B4578/B4579/B4580）：`familyFit` 新增 `unresolved`（资料不全的成员不再凭空消失）——
 *   报告**形状**变了，旧缓存里没有该字段 ⇒ 必须 bump，否则用户 TTL 内看到的是"没有这个人"的旧报告。
 *   ⇒ 建除/月破/天德/月德（共用 `monthBranch`）结果随之变化；与建除/黄道的节气月建差异仍登记在案。
 * 2026-11-13-75（B4546）：**补「月破」判据**（`FATAL_STARS` 早有它但**无生产者**，从未生效）。
 *   原文 `zr_xj_011`「月破者，月建所冲之日也…百事皆忌」⇒ 日支 = 冲(月建) −20。
 * 2026-11-13-74（B4544）：**岁破判据输入修正** —— 旧实现比较「日支 == 年支之冲」（与"与年支六冲"重复），
 *   与《协纪辨方书·义例·岁破》「岁破者太岁所冲之辰也，**其地**不可兴造」不符；现改为「**坐山** = 太岁所冲之辰」。
 * 2026-11-13-73（B4543）：**三煞判据输入修正** —— 旧实现用「坐山查表 + 日支比对」，
 *   与《协纪辨方书·义例·三煞》「申子辰**年**煞在南…三煞之方忌兴造动土」不符；
 *   现改为「**年支**三合定煞方，坐山落煞方才犯」。择日分数会因此变化（有原文锚的纠错，非权重调整）。
 * 2026-11-13-72（B4518）：`scoreExplanation` 与记录分**对账**（主穴重算后同步 adjustments/final/floor；
 *   所有候选 `score < final` 时在投影层补 `floor`）—— 报告里"构成"不再与 `score` 打架。
 * 2026-11-13-71（B4497）：`calcPalaceBrightnessScore` 由**累加后截断**改为**主星均值 + 有界修正**
 *   （旧实现两星旺即 100 ⇒ `ziweiXiantianHoutian.score.xiantian` 恒 100、平衡度恒满分，整块没有刻度；B4410 同族）。
 *   空宫（无主星/亮度未解析）⇒ `null`（不产分，UI 写「未判」）。
 * 2026-11-13-70（B4496）：①`domainReports[*].score` 无证据域改 `null`（此前给中性 60，导出会写成"60 分"）；
 *   ②`rectificationReport.originalScore/bestScore` 无回测样本改 `null`（此前 `|| 0.0` ⇒ 显示「0%」「评分 0 → 0」）；
 *   ③`checkStarState` 补**四余入庙**（用 `qizheng_miao_table` 单一真源）——紫气在申（其庙）此前恒判「半/40 分」。
 * 2026-11-13-69（B4495）：`diagnosis.scores` **单位统一到 0–100** + 去掉三个假指标
 *   （`?? 80` / 硬编码 `algorithm_confidence: 90` / 无回测时 `event_mapping_quality: 50` ⇒ 改 `null` 未测）；
 *   同时 `synthesisJudgement.conflictResolution` 0/0 不再给吉、`cannotConcludeReason` 区分"无样本"与"低于阈值"（B4494）。
 * 2026-11-13-68（B4490）：`ziweiChart.score` **回填**（引擎哨兵 0 → 用 `calculateOverallScoreBreakdown` 实分；
 *   此前总览/交叉验证/综合分都把它按 0 计）。
 *
 * 2026-11-13-67（B4489）：格局分**单位归一**（七政四余定点 ×100 与 0–100 混算 ⇒ `overallScore` 6/6 恒 98/上等命格）；
 *   归一后综合格局分回到 68–86 有区分度。
 *
 * 2026-11-13-66（B4488）：`domainReports[*].modernInterpretation` 改为**随评级变化**（旧实现是固定话术：
 *   低分/大凶仍写"宽裕/卓越/高度契合"；`证据不足` 统一"暂不作细断"）。
 *
 * 2026-11-13-65（B4486）：`crossSystemReport.temporalEvidence` —— 皇极/六爻的**时序旁证**
 *   （`scope:'temporal-only'`、`scoring:'not-scored'`，不挂域、不计分）。
 *
 * 2026-11-13-64（B4482）：`synthesisJudgement` 无回测样本时不再伪造 60%/C 级 ——
 *   `confidenceScore:null` / `verdictGrade:'未定'` / `canConclude:false`，文案明说"未提供回测样本"。
 *
 * 2026-11-13-63（B4480）：`domains[*].advisoryConsensus` —— 旁证（大定九域）与五系**只降不升**的裁决标签
 *   （`advisory:true`，不改分；五系原值保留在 `fiveSystem`）。
 *
 * 2026-11-13-62（B4478）：六亲星条款（子屬/女屬/兄弟屬…）不再被单字关键词吸进事业/婚姻域；
 *   铁板/邵子域分补 `scoreBasis`（无域内条文时自曝"整体分×0.5 近似"）。
 *
 * 2026-11-13-61（B4477）：`crossSystemReport.domains[*].evidenceRefs` —— 域级**引文锚**（铁板加则/邵子三命，
 *   带条文 ID，只搬运不编造；无条文则该域不产出）。
 *
 * 2026-11-13-60（B4476）：五系一致性不再恒判 `conflict` —— 八字域分由"十神权重(0–18)"改为
 *   **本命相对强度 0–100**（实测 conflict 19/20 → 8/20），`domains[*].bazi.scoreBasis` 写明口径。
 *
 * 2026-11-13-59（B4475）：`crossSystemReport.domains[*].secondaryEvidence` —— 大定九域/奇门用神的**旁证**
 *   （`scoring:'not-scored'`，不改一致性矩阵与评分）。
 *
 * 2026-11-13-58（B4474）：紫微 `ziweiChart.daxian[]` 补 `palaceName/dizhi/mainStars/auxStars/shaStars/brightness`
 *   （纯查表；四化/评分仍只在 `ziwei_dayun_report`，不在此层重算）。
 *
 * 2026-11-13-57（B4473）：紫微 `ziweiJiazhao` **无条件产出**（此前默认飞星盘门控 ⇒ 6/6 恒空，报告导出的
 *   「夹照分析」卡片永远"暂无数据"）。只增论证，计分仍由 `scoringWeights.jiazhao` 决定。
 *
 * 2026-11-13-56（B4459）：**候选点上限 600**（大范围请求抽稀评估，`YIN_MAX_CANDIDATES<=0` 关闭）。
 *
 * 2026-11-13-55（B4458）：`details.dataTrust` 的 OSM 项**并入道路互校**（imagery_only ⇒ medium、
 *   osm_unavailable ⇒ low）——总览与互校此前会互相矛盾（一处说"抓取正常"、另一处说"可能漏判"）。
 *
 * 2026-11-13-54（B4457）：新增 `details.roadCrossValidation`（道路 OSM × 影像交叉校验）。
 *
 * 2026-11-13-53（B4456）：**选脉优先近穴**（实测选中主脉离穴 11,237m，导致 B4452 的收尾因上界不执行）。
 *
 * 2026-11-13-52（B4452）：`dragonRoute.path` **收尾到穴**（旧实现终点距穴 422–1275m，画面呈"脉断在穴前"）。
 *
 * 2026-11-13-50（B4447/B4448）：影像分类器修"绿浊水"（太湖湖心曾判 100% 植被）+ 水系交叉校验分级
 *   （弱信号不再独判"OSM 缺失水体"）。此前 `satelliteWaterCross` 的输入本身是错的。
 *
 * 2026-11-13-49（B4446）：OSM 水系/道路/水体列表增 `distanceFromXueM`（原 `distance` 是**相对分析中心**，
 *   面板显示在穴位卡里易被读成距穴距离；实测汉阳陵同一水体 中心 427m / 距穴 1299m）。
 */
/**
 * B4762 —— bump 到 `2026-11-18-92`：本段在 `yin/index.ts` **新增了报告字段**
 * （B4693b `fortressOutline` / B4705 `curtainSpreadBasis` / B4730 `mountainLayersBasis`），
 * 判据未变但**旧缓存里没有这些字段** —— 不 bump 的话 TTL 内用户仍看旧报告
 * （B4432 的 `audit:cache-bump` 已扩到"形状文件新增字段"这一类，见脚本 `shapeDriftSince`）。
 * B4771 —— bump 到 `2026-11-18-93`：`yin/index.ts` 新增 `details.nineStarDirections`（九星水法八方位，
 * 由 `water_method.buildNineStarDirections()` 复用逐山翻卦表产出）。属**形状变更**（判据未动）——
 * 不 bump 的话 TTL 内旧报告仍是 `undefined`，2D「黄泉九星」图层的九星标注依旧不画。
 *
 * 2026-11-18-94（B4772）：新增 `details.suiLongWater` / `details.yuanChenWater`（随龙水/元辰水，
 *   此前是「引擎无产出端」的幽灵键）。同样是形状变更，不 bump 则 TTL 内旧报告仍不画这两条。
 *
 * 2026-11-22-95（B4858/B4859）：`dragonFeatures.starPeaks[]` 新增 `rangeRadiusM` / `rangeAreaM2`
 *   （星峰"山体范围"，`delineateMountainRange()` 产出），并把范围写进既有 `desc`。
 *   **形状变更**（判据/评分未动）—— 不 bump 的话 TTL 内旧报告里星峰没有范围，
 *   而 `audit:cache-bump` 的 `shapeDriftSince` 会把它判为"改形状却没 bump"。
 *   同批 B4859 只是给 `limit_tiyong.ts` 加 JSDoc 注释（无逻辑改动），一并由本次 bump 覆盖。
 *
 * 2026-11-25-96（B5087）：**判据变更**（不是形状）——三处「守卫分支返回具体结论」改成不判定：
 *   · `water_method.getStageForDirection` 第二 guard：`'长生'`（十二长生第一项=吉位）→ `'无法判定'`；
 *   · `shop_site_extended.inferWaterMouth`：朝向不认识时 `'未'`（会进龙门八局 `waterMouthRange.includes` 参与评分）→ `''`；
 *   · `liunian_feixing.starJiXiong`：星号不在表里 `'凶'` → `'未判定'`。
 *   不 bump ⇒ TTL 内仍会命中**带着假吉位/假水口/假凶星**的旧报告，用户看到的与当前代码不一致。
 */
/**
 * **B5240（2026-11-28）**：`ScoreFactor` 新增 `scoring?: boolean`，并把 5 条恒 0 因子
 * （龙脉长度/龙脉节数/不足方位警告/理想朝向/水系检测）显式标 `scoring: false` + **改了它们的 name**
 * （加「参考/提示/状态，不计分」后缀）——name 会出现在报告与面板里 ⇒ **旧缓存必须失效**。
 */
/**
 * **B5255（2026-11-28）**：砂体朝向 measurement 从原始枚举（`fleeing`/`facing_away`）改为中文
 * （`斜飞`/`反背`）——**报告文本变了**，旧缓存必须失效。
 */
/**
 * **B5334（2026-11-30）**：`dragon_classify.summarizeGorge` 的**用户可见 note** 从
 * 「与 gorgeToken 条文同源分档」改为「与过峡分档条文同源」——报告文本变了，旧缓存必须失效。
 */
/**
 * **B5342（2026-11-30）**：`FullXMSYReport.meta.systemVersion` 由「入参 config（常 {}）」改为
 * **生效配置**（默认 + 入参覆盖）——报告头/完整性页的展示值变了，旧缓存必须失效。
 */
/**
 * **B5346（2026-11-30）**：报告闸门 `userMessage` 去掉内部码 `XMSY_LIMIT_V1_EXPERIMENTAL`
 * ——报告文本变了，旧缓存必须失效。
 */
/**
 * **B5347（2026-11-30）**：冲突审计 `evidenceA/B` 的置信度按量纲归一（不再出现 8600%）——
 * 报告文本变了，旧缓存必须失效。
 */
/**
 * **B5348（2026-11-30）**：羊刃/劫煞/亡神等规则的 `notes` 里 `单源 SANHE_TABLE` → `单源三合表`
 * ——报告文本变了，旧缓存必须失效。
 */
/**
 * **B5349（2026-11-30）**：事件互证文案 `sourceSystems`/`eventType` 中文化
 * （`qizheng(72%)`、`MARRIAGE_CONFLICT@0.40` 不再上屏）——报告文本变了，旧缓存必须失效。
 */
/**
 * **B5350（2026-11-30）**：`rule_executor` 把 `confidenceBase` 统一归一到 0–1
 * （此前 86 被 `*100` 成 8600%、或被 `min(1.0, …)` 夹成 1%）——判据/报告值变了，旧缓存必须失效。
 */
/**
 * **B5351（2026-11-30）**：冲突审计 evidenceA 的「格局名」改用规则规范化文本
 * （不再只显示 `XMSY_VER_067`）——报告文本变了，旧缓存必须失效。
 */
/**
 * B5591/B5593 —— `2026-12-08-108`：择日结果连续两次**形状扩展**：
 * ① `MethodResult.totalCandidates` / `ComprehensiveResult.totalDays`（B5591，面板真实计数）；
 * ② `MethodResult.allCandidates` / `ComprehensiveResult.allCandidates`（B5593，导出完整版用**全部**候选日）。
 * 分数与排序一字未动；按 B4582 口径（形状变化也要进版本）合并 bump 一次。
 */
/**
 * B5648 —— 引擎缓存版本（改判据必须 bump；闸门 `audit_cache_version_bump` 盯这条）。
 *
 * 2026-12-19-109 覆盖：
 * - B5633（392d2e1c9 / dbdd60234）：四视图要素覆盖矩阵基线、祖山链方向修正、
 *   短脉祖山链窗口修正、粗网格案山搜索塌成 0 格、分辨率门槛入报告 —— **改变阴宅评分/要素判定**；
 * - B5645：GEO-01 穴位/分支点吸附改线段投影（2D 显示契约）、MAP-02/03 图层指纹
 *   （只影响"何时重画"，不改结果）、GPU-04 气粒子开关（纯显示）—— 一并带上，避免旧缓存回放旧显示口径。
 *
 * 回滚口径：把版本号退回 108 即回放旧缓存；但 B5633 之后的报告分数会与新版不一致（不可互推）。
 */
/**
 * 2026-12-20-110 覆盖：
 * - B5656：**隧道/下穿不再参与路冲/反弓/环抱判定**（OSM `tunnel` 标签此前在 `OSMRoad` 映射时丢失）。
 *   实测影响：关林 72（veto 2/5）→ **76（veto 0）**；47 座回测 `<60 = 0 ｜ 硬否 = 0`。
 *   这是**判据变化**（不是纯显示），旧缓存必须失效，否则同一地块会回放"隧道反弓"的旧结论。
 */
/**
 * 2026-12-20-111 覆盖（复审 v2 的判据/数值改动）：
 * - MAP-01：折线加密预算重写（末段/拐点不再丢）—— 影响龙脉/水系 3D 几何与高程采样；
 * - NUM-01：阳宅加权分"权重 0 = 关闭"（不再退回 5）+ 单样本高程分位返回 null；
 * - CAL-01：事件回测改为"规则解释分"（未知事件不参与）、出生年取真实日期；
 * - MAP-02/VIS-01/PERF-01 属显示层（指纹/开关/按需取流场），一并带上避免旧缓存回放旧画面。
 */
/**
 * 2026-12-21-112 覆盖：
 * - B5663：高程分位改**中秩**（并列值不再压到区间下沿）——影响"水系是否走谷底"等相对判据；
 * - B5662：事件回测解释度/校准系数语义统一（输出字段与文案变化，不改公式）；
 * - B5664：加密预算诊断（只加统计，不改几何结果）；
 * - B5665：3D 预设（纯显示，不改判据）——一并带上避免旧缓存回放旧口径。
 */
/**
 * 2026-12-21-113 覆盖（用户裁定的三项语义改动）：
 * - B5666：铁板/邵子条文序列覆盖到**出生年+100**（报告内容与 K 线覆盖变化）；
 * - B5667：事件结构化字段（category/direction/status）——计划/否定不参与解释度；
 * - B5668：阳宅五维分离（只加字段，不改 overallScore；但报告结构变化，旧缓存不含新字段）。
 */
/**
 * 2026-12-21-114 覆盖（复审 §03 收口批次）：
 * - B5671：铁板流年新增 requestedId/resolvedId/distance/method/verified（**只加字段，不改分**）；
 *   邵子 getKeIndex/getMinuteBase 对 24:00/60/NaN/小数**抛 RangeError**（合法输入结果不变）；
 * - B5672：紫微闰月注释纠正、皇极月卦语义写清（纯注释/参数名，不改算法）。
 * 旧缓存不含新字段 ⇒ 一并失效。
 */
/**
 * 2026-12-21-115 覆盖：
 * - B5673：七政盘新增 `ephemerisMeta`（时标/框架/历元/来源/口径）——**只加声明字段，不改算法**；
 *   旧缓存不含该字段 ⇒ 读者会以为"没有声明"。
 */
/**
 * 2026-12-21-116 覆盖：
 * - B5675：报告模式/打印端新增阳宅五维表（报告内容变化）；
 * - B5676：生育三项标注为"术数象意指数"（字段+文案变化）；
 * - B5677：紫微 `yearBasis` + 公历缺干支**拒排**（判据行为变化）。
 */
/**
 * 2026-12-21-117 覆盖：
 * - B5678：皇极结果新增 `monthGuaBasis`（月卦语义声明；不改算法）；
 * - B5679：新增事件回测指标模块/CLI（纯函数，不进报告；无缓存依赖）——随版本一起滚，避免口径混淆。
 */
/**
 * 2026-12-21-118 覆盖（复审第二轮）：
 * - B5681：`coordToGridUnclamped` 越界改在舍入前判定（网格边缘高程不再取到界内值）——**影响取样**；
 * - B5682：Terrain3DView 派生层清理/坐标过滤保留原索引/强度与合成语义（显示层，但同批发布）；
 * - B5680：DEM 预算惰性化（不改数值）。
 */
/**
 * 2026-12-21-119 覆盖：
 * - B5681b：边界容差修正（格点落在 maxLng/maxLat 时浮点 3e-14 被误判越界，
 *   实测整块分析退化为 30→2 个要素）——**取样口径修正，必须失效旧缓存**。
 */
export const FS_ENGINE_CACHE_VERSION = '2026-12-21-119';

/**
 * yin 端点专用入参规整：剔除 DEM 大数据（demPresent 0/1 标记 + demHash 内容指纹代替，
 * 防超长 key 序列化拖慢请求；同 bbox+resolution 下不同 DEM 内容/数据源不互相命中），
 * customPassages 注入引擎影响结果 → sha1 摘要入 key（同条文同摘要，不同条文不互相命中）。
 */
export function buildYinCacheKeyBody(input: Record<string, unknown>): Record<string, unknown> {
  /**
   * B3853：**`prefetched` 只入"是否存在"标记，不入内容**。
   *
   * 现场（`/api/health.caches.fengshui`）：`requests 2 / hits 0` —— 命中率恒 0，与 B3789/B3831b 同一类
   * "缓存装了但没生效"。根因：`prefetched` 是**每次请求新拉到的 OSM/NDWI 快照**，
   * 原来整块进 key（`{...rest}`）⇒ 两次分析的快照几乎必然不同 ⇒ key 必然不同 ⇒ 永远 miss，
   * 而一个条目实测 **6.1MB**（384MB 上限只装几十条）。
   *
   * 取舍（诚实记录）：剔除内容后，TTL（10 分钟）内同一地点可能命中"上一次 OSM 快照"的结果。
   * 这是缓存的本义（TTL 内视为同一世界）；DEM 内容指纹 `demHash` 仍保留 ——
   * 换数据源/回退导致的地形差异**照样分桶**（那才是影响结论的主因）。
   * `prefetched` 是否存在的标记仍入 key：两段式请求（Pass1 无快照 / Pass2 有快照）不会互相污染。
   */
  const { dem, customPassages, prefetched, ...rest } = input;
  const body: Record<string, unknown> = {
    ...rest,
    demPresent: dem ? 1 : 0,
    prefetchedPresent: prefetched ? 1 : 0,
  };
  if (dem) {
    body.demHash = demFingerprint(dem);
  }
  if (Array.isArray(customPassages) && customPassages.length > 0) {
    body.customPassagesHash = createHash('sha1').update(stableStringify(customPassages)).digest('hex').slice(0, 16);
  }
  return body;
}

/**
 * B4088 — **缓存旁路开关**（B4087 的遗留）。
 *
 * 起因：想验证「降级是否让分数虚高」需要**同地块两条件**对比，
 * 但服务端 `fengshuiCache` 必然命中 ⇒ 两次结果一模一样，实验做不了。
 *
 * 设计取舍：
 *  - 用 **进程级环境变量** `FS_NO_CACHE=1` 而不是 URL 参数（`?noCache=1`）——
 *    URL 参数会被外部请求滥用（每次绕过缓存 = 每次全量算 5–16s），
 *    而环境变量只能在**部署侧**打开，天然限定"我起个实验实例"这个场景；
 *  - 只在**读**侧旁路（`get` 返回 null），**写**侧照常（实验实例跑完仍能比较缓存效果）；
 *  - 默认关闭，且 `stats()` 里暴露 `bypass` 让 `/api/health` 能看出"这个实例在旁路模式"。
 */
export function isFengshuiCacheBypassed(): boolean {
  return String(process.env.FS_NO_CACHE ?? '') === '1';
}

/**
 * B4222 — **降级报告不许进缓存**（报告自己说"重新分析再定案"，那就必须能真重算）。
 *
 * ## 现场（2026-11-10，47 名墓基线两次连跑）
 * 第一次跑（13/47 取数降级）：`min 61 / median 82 / veto 2`；
 * 紧接着第二次（1/47 降级）：`min 65 / median 85 / veto 0`。
 * 而在这两次之间，我用同一 body 单独复核「关林 / 明康陵」时，拿到的却是**第一次的降级结论**
 * ——因为 `fengshuiCache.set()` 无条件写入，**降级报告被当成正常结果缓存了**。
 *
 * ## 为什么是缺陷（不是"缓存策略可讨论"）
 * B4086 的降级告警原文就写着「建议检查服务端出站通道后**重新分析再定案**」。
 * 只要降级结果在缓存里，用户点"重新分析"就是**毫秒级命中同一份降级报告** ——
 * 建议变成空话，而且用户会以为"重试过还是这样，那就是这块地的问题"。
 * （与 B3767「降级标记是粘的」相反方向的坑：那里怕"降级被洗白"，这里怕"降级被记住"。）
 *
 * ## 判据
 * 读 `results[0].details` 的三个诚实验疫字段（都是引擎自证，不另算）：
 * - `osmDegraded === true`（OSM 部件缺失 → 形煞类判据没参与，B4211）；
 * - `osmTimings.demSynthetic === true`（合成地形，B4043）；
 * - `demSource` 含 `synthetic`（兜底来源，防上一条字段缺失的老报告）。
 * 任一命中 ⇒ **不写缓存**（下次请求照常重算；重算要 5–16s，这是"诚实"的代价）。
 */
export function shouldCacheYinReport(report: unknown): { cache: boolean; reason: string } {
  const det = (report as { results?: Array<{ details?: Record<string, unknown> }> } | null | undefined)
    ?.results?.[0]?.details as Record<string, unknown> | undefined;
  if (!det) return { cache: true, reason: 'no-details（结构异常，不因此改变缓存行为）' };
  if (det.osmDegraded === true) {
    const detail = typeof det.osmDegradedDetail === 'string' ? det.osmDegradedDetail : '';
    return { cache: false, reason: `osmDegraded${detail ? `(${detail})` : ''}` };
  }
  const timings = det.osmTimings as { demSynthetic?: unknown; demSource?: unknown } | undefined;
  if (timings?.demSynthetic === true) return { cache: false, reason: 'demSynthetic' };
  if (typeof timings?.demSource === 'string' && timings.demSource.includes('synthetic')) {
    return { cache: false, reason: `demSource=${timings.demSource}` };
  }
  return { cache: true, reason: 'ok' };
}

/**
 * B4314b —— **"没写缓存"也要计数**。
 *
 * 由来：巡检看到 `hits/req 0/3、条目 2` ⇒ 判定"键不稳定"，但真相是**其中 1 次是降级报告**
 * （B4222：`shouldCacheYinReport()` 判定不入缓存，避免把降级结论长期锁死）。
 * 没有这个计数，"条目少于未命中"这一现象**无法区分**"键不稳定"与"按策略跳过"，
 * 而判据一旦分不清，就会把正常策略报成缺陷（B4309 同族）。
 */
const SKIPPED_WRITES = { degraded: 0 };

/** 记录一次"按策略不写缓存"（目前只有降级报告一种原因）。 */
export function noteCacheWriteSkipped(reason: 'degraded'): void {
  SKIPPED_WRITES[reason] = (SKIPPED_WRITES[reason] ?? 0) + 1;
}

/** 供 `/api/health.caches.fengshui.skippedWrites` 与巡检读取。 */
export function cacheWriteSkippedStats(): { degraded: number } {
  return { ...SKIPPED_WRITES };
}

/** 测试用 */
export function __resetCacheWriteSkippedForTest(): void {
  SKIPPED_WRITES.degraded = 0;
}
