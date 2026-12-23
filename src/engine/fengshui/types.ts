// ===== 流派枚举 =====
import type { LuopanAnalysis } from './luopan_engine';

export type FengshuiSchool =
  | 'bazhai'
  | 'xuankong'
  | 'qimen'
  | 'heluo'
  | 'dayuanyuan'
  | 'jinsuo'
  | 'sanhe'
  | 'fangua'
  | 'luantou'
  | 'xingxiang'
  | 'xingfa'
  | 'yanggong'
  | 'mingli'
  | 'jiangxuankong'
  | 'zhengwuxing'
  | 'jiuxingfeipo'
  | 'nianshantou'
  | 'xingxiu'
  | 'xinsanhe'
  | 'xuankongdagua'
  | 'bagua'
  | 'yangzhai_sanyao_pai'
  | 'sanyuansanhe';

export interface LuopanReading {
  sitting: string;
  facing: string;
  heavenPlate: string;
  earthPlate: string;
  humanPlate: string;
  fenjin: string;
  兼向: boolean;
}

export interface FacingSubstitutionRule {
  original: string;
  substitute: string;
  star: number;
  notes?: string;
  replace?: boolean;
  rule?: string;
  source?: string;
}

export interface XuankongSubstitutionRule extends FacingSubstitutionRule {
  yuanLong: '地元龙' | '天元龙' | '人元龙';
  baseStar: number;
  needsSubstitution: boolean;
}

export interface YinHouseInput {
  latitude: number;
  longitude: number;
  /**
   * B4506 —— **多家庭成员**（用户要求：风水也支持家人的八字/属相）。
   * 只产 `familyFit` 提示，**不参与阴宅评分**（权重需产品裁定）。
   */
  familyMembers?: Array<{ label?: string; birthDateTime?: string; zodiac?: string; gender?: 'male' | 'female' | '男' | '女' }>;
  bbox?: [number, number, number, number];
  resolution?: number;
  facing?: number;
  /**
   * B1198：用户指定的寻龙半径（km）——语义升级为「穴位硬约束」：
   * 龙脉可超出该范围追远（6c 扩界重跑负责来龙去脉），但**龙穴候选必须在圆内**；
   * 穴贴圆边 <0.3km 仍触发 evaluateXuePoint 边界罚分（数据不完整预警）。
   * 缺省=不启用硬约束（向后兼容旧行为）。明堂/四象以穴为中心计算，穴在圆内则天然在范围内。
   */
  searchRadiusKm?: number;
  /**
   * B3287：寻穴范围模式（用户需求④「限定范围寻穴」）——
   * `strict`（缺省）：圆外候选直接排除（B1198 既有硬约束）；
   * `prefer`：圆内优先，圆内无合格穴时允许**就近外扩**取最优，出界距离分级扣分并透明报出
   *   （「尽量靠近范围内」语义）。两种模式均以 même 龙脉/砂水/穴场计算链，仅候选过滤口径不同。
   */
  searchRangeMode?: 'strict' | 'prefer';
  /**
   * B3288：评估模式（用户需求④）——对**既有穴/坟**坐标跑与寻龙点穴**完全相同**的
   *   龙脉/砂水/穴场/外煞计算链，产出「是否合用 + 龙脉有力否 + 冲煞与气场问题 + 优化建议」。
   *   与寻穴并行：寻穴结果照常产出，另附 `details.existingXueEvaluation`。
   */
  evaluatePoint?: {
    /** 待评估坐标 [lat, lng] */
    coord: [number, number];
    /** 朝向（度，0=北顺时针）；缺省 180（朝南） */
    facing?: number;
    /** 朝向扫描步长（度，缺省 45=8 向；0=关闭） */
    facingScanStep?: number;
  };
  /** R2a 外环境手动标注特征词（面板 expandEnvFeatures 产出后注入，接通条文 feature_match/keyword_present） */
  environFeatures?: string[];
  /**
   * DEFER-1：两段式重跑 OSM 复用——第二段（扩展 bbox）可复用第一段已获取的道路/水体，
   * 避免 Overpass 二次网络往返（5-15s）。调用方须确保复用数据覆盖范围足够
   * （扩展中心偏移 < 1.5km 才可安全复用，见 useYinAnalysis computeExpandedBbox 判定）。
   */
  reuseOSM?: {
    roads: import('./dem_client').OSMRoad[];
    waterBodies: import('./dem_client').OSMWaterBody[];
  };
  /** 龙脉重构阶段五：半自动人工校正补丁（拖拽节点/穴位/段修正回流引擎重算） */
  corrections?: Array<import('./yin/vein_contract.ts').CorrectionPatch>;
  /** 阶段五死规则接通：建穴/迁葬年份（玄空元运定盘）；缺省用当前公历年份（developer_note） */
  moveInYear?: number;
}

export interface YangHouseInput {
  sitting: string;
  facing: string;
  /**
   * B4505 —— **多家庭成员**（用户要求：风水也支持家人的八字/属相）。
   * 只产 `details.familyFit` 提示，**不参与任何流派评分**（权重需产品裁定）。
   */
  familyMembers?: Array<{ label?: string; birthDateTime?: string; zodiac?: string; gender?: 'male' | 'female' | '男' | '女' }>;
  floor?: number;
  moveInYear?: number;
  moveInDate?: string;
  ownerBirthYear?: number;
  ownerBirthMonth?: number;
  ownerBirthDay?: number;
  ownerBirthHour?: number;
  gender?: 'male' | 'female';
  sittingDegree?: number;
  schools?: FengshuiSchool[];
  buildingDescription?: string;
  surroundingDescription?: string;
  floors?: number;
  kinship?: KinshipInfo;
  historicalEvents?: HistoricalEvent[];
  rooms?: RoomInfo[];
  floorCount?: number;
  /** E2.4 形家外环境特征词（面板 OSM 判定后注入，接通条文 feature_match） */
  environFeatures?: string[];
  /**
   * B4072 — 八宅「门主灶」三要的方向（二十四山之一，**可选**）。
   *
   * 现场：`BazhaiGrid` 用 `doorDirection/masterDirection/stoveDirection` 在八宅盘上画「门/主/灶」标记，
   * 而引擎**从不产出**这三个字段（面板读 `details.masterDirection` 恒 undefined）⇒ 盘上**永远只有门位可见**。
   *
   * 处置边界：这里只做**位置标注**的透传，不据此计算吉凶 ——
   * "主卧/灶位在哪个方位算吉"需要具体的判法与依据，本批不臆造（红线：不引入无据改动）。
   */
  doorDirection?: string;
  masterDirection?: string;
  stoveDirection?: string;
}

export interface KinshipInfo {
  masterZodiac?: string;
  spouseZodiac?: string;
  fatherZodiac?: string;
  motherZodiac?: string;
  childrenZodiacs?: string[];
}

export interface HistoricalEvent {
  year: number;
  description: string;
  eventType: string;
  verified?: boolean;
  score?: number;
  grade?: 'A'|'B'|'C'|'D'|'F';
}

export interface RoomInfo {
  name: string;
  direction: string;
  floor?: number;
  purpose?: string;
}

export interface TerrainFeature {
  dragonVein: DragonVein[];
  waterExit: WaterFeature;
  waterEntry: WaterFeature;
  fourSymbols: FourSymbols;
  facingMountain?: MountainFeature;
  tableMountain?: MountainFeature;
  mingTang?: MingTangFeature;
}

export interface DragonVein {
  path: [number, number][];
  /** 完整路径（骨架化前 100m 重采样全路径；供过峡检测/形态分析等需要全路径的计算，渲染用 path 骨架） */
  pathFull?: [number, number][];
  level: 'main' | 'branch' | 'sand';
  name?: string;
  strength: number;
  ridgeContinuity?: number;
  strengthGrade?: '强' | '中' | '弱';
  gorges?: [number, number][];
  /** B4707：过峡来源——`double-drop`（主判据）或 `local-minima`（回退判据）。 */
  gorgeSource?: 'double-drop' | 'local-minima';
  veinType?: '山龙' | '水龙';
  /** 蜿蜒指数（≥1.0；<1.05 近直线，非真龙形态，依《撼龙经》"龙行曲折方为真"） */
  sinuosity?: number;
  /** 合成兜底脉标记（非真实提取，低置信，不参与主脉判定） */
  synthetic?: boolean;
  /** 追踪在分析边界被截断（数据范围不足而非自然收尾，强度已降权） */
  truncated?: boolean;
  /** 路径保真度：平滑后与原始脊线的 RMS 偏差（格；<1 高保真，>1 低保真段渲染端虚线化） */
  pathFidelity?: number;
  /** 末段直连合成标记（limitTurns 末 15% 超限直连收尾时为 true，渲染端虚线提示低置信合成段） */
  pathSynthetic?: boolean;
  /** 过峡束气宽度比（实测最窄处横宽/正常宽度；<0.6 蜂腰，0.6-0.8 束气，>0.8 散漫） */
  gorgeWidthRatio?: number;
  /** 开帐角度（帐臂展开方向偏离主脉穿心垂直方向的角度；中出 0-15°，偏出 15-40°，旁出 >40°） */
  kaizhangAngle?: number;
  /** R15-T1.1 保留制分段（每段内转折数 ≤ maxTurns；续接段渲染端低置信样式；索引基于 vein.path） */
  segments?: { start: number; end: number; continuation?: boolean }[];
  /** R15-T1.1 全部有效转折点明细（>thresholdDeg，供渲染端标注转角度数；索引基于 vein.path） */
  turnPoints?: { index: number; angleDeg: number }[];
  /** R15-T1.1 链式追溯衔接节点（主脉起点上游的祖山级段落，供渲染端标注"链式接续"） */
  chainLinks?: { lat: number; lng: number; elev: number; distance: number }[];
  /** B3383 平洋龙法：落平洋后的藕断丝连/过处如丝/水绕缠护判定（仅平原脉输出） */
  plainDragon?: import('./yin/plain_dragon_law.ts').PlainDragonLaw;
  /** B3385 平原零脉兜底脉：无水系/无汇水峰时的微高地起伏脉（低置信，永不为 main） */
  plainFallback?: boolean;
}

export interface WaterFeature {
  direction: string;
  distance: number;
  flowType: string;
  path?: [number, number][];
  /** B3104：水体来源类型（OSM 真实水体透传：river/lake/stream/reservoir/canal；DEM 推演水缺省 undefined）——五大水局「聚水局」判定依赖湖/库面状水体 */
  kind?: 'river' | 'lake' | 'stream' | 'reservoir' | 'canal';
  /** B3280：水体数据源分层——'osm'=OSM 实测水系（矢量测绘）；'dem_inferred'=DEM 汇水推演水（低精度数据条件下的补盲源，水上形态判据置信降级） */
  source?: 'osm' | 'dem_inferred';
}

export interface FourSymbols {
  qinglong: SymbolFeature;
  baihu: SymbolFeature;
  zhuque: SymbolFeature;
  xuanwu: SymbolFeature;
  scoringCriteria?: {
    qinglong: string[];
    baihu: string[];
    zhuque: string[];
    xuanwu: string[];
  };
}

export interface SymbolFeature {
  height: number;
  distance: number;
  shape: string;
  score: number;
  notes: string;
  /** 四象砂峰实测方位角（度，可选；B1405 analyzeFourSymbols 回填，明堂夹逼搜索约束依赖此字段） */
  direction?: number;
  /**
   * B4424 —— **该扇区内的最大起伏**（米，不论远近；用于区分"这块本来没有地形"与"有地形但没形成护卫"）。
   *
   * 现场：`detectBaihuGap()` 判"白虎开口"= `白虎分<25 且 (高度≤0 或 >800m)`；
   * 舟山（海岛）白虎方是海 ⇒ 高度 0 ⇒ 5/5 候选全被硬否决（评分 68→40）。
   * 而"本来就没有高差"和"该有砂却没有"是两件事 —— 只有后者才是"开口"。
   */
  sectorMaxRiseM?: number;
}

export interface MountainFeature {
  name?: string;
  direction: string;
  height: number;
  distance: number;
  shape: string;
  position?: [number, number];
  score?: number;
  /** 九星峰形分类（《撼龙经》查形：星名/五行/吉凶/置信度） */
  nineStar?: {
    star: string;
    wuxing: '木' | '土' | '水' | '火' | '金';
    auspicious: boolean;
    description: string;
    confidence: number;
  };
}

export interface MingTangFeature {
  area: number;
  shape: string;
  openness: number;
  /** B2586：明堂融聚中心（findMingTangCenter 搜索结果 grid→经纬）；不可判定时 null */
  center?: [number, number] | null;
}

/**
 * 开帐真形态（R15-T1.2 垂直剖面两翼探测）
 * 沿主脉每点取垂直方向剖面，检测对称的"余气山体"（剖面高程先升后降、两侧极值显著高于主脉谷底）。
 */
export interface CurtainSpreadInfo {
  /** 开帐点（主脉上剖面探测点） */
  pos: [number, number];
  /** 左翼端点（垂直剖面左侧余气山体极值点） */
  leftWing: [number, number];
  /** 右翼端点（垂直剖面右侧余气山体极值点） */
  rightWing: [number, number];
  /** 两翼端点水平距离（米） */
  width: number;
  /** 出脉格：中出（穿心，最贵）/左出/右出 */
  aspect: '中出' | '左出' | '右出';
  /** 出口段地理方位角（度，0=北顺时针；开帐点→主脉出口段方向，供渲染端画方向箭头） */
  exitBearing?: number;
  /** 穿心方向地理方位角（度，0=北顺时针；=局部龙脉走向，出脉格判定的基准轴） */
  axisBearing?: number;
  /** B2606 出脉偏角（度）：出口段与穿心轴夹角，<25=中出（穿心）——《人子须知》L476「脉不穿心」假龙判据量化 */
  exitAngleDeg?: number;
  /** B2606 迎送检测（《人子须知》L476「穿心而无迎送」假龙判据）：送=出口段两侧伴行山体，迎=出口段前方横拦山体 */
  yingSong?: { song: '双侧' | '单侧' | '无'; ying: boolean; note: string };
}

/**
 * 过峡形态细分（R15-T1.3 垂直剖面形态判定）
 * 在原有"双降阈值"过峡检测基础上，对每个过峡点做垂直剖面 ±halfSpan 格，
 * 依谷宽比（半高线收窄度）与峰形分类：蜂腰/鹤膝/串珠/崩洪/一般。
 */
export interface GorgeMorphInfo {
  /** 过峡点坐标 [lat, lng] */
  pos: [number, number];
  /** 过峡高程差（前后窗口最高点 - 峡底，米） */
  elevDiff: number;
  /** 形态：蜂腰（谷窄）/鹤膝（峡中起节）/串珠（双峰夹峡）/崩洪（大降宽谷）/一般 */
  morph: '蜂腰' | '鹤膝' | '串珠' | '崩洪' | '一般';
  /** 谷宽比（两侧半高线距中心格数之和 / 剖面半宽×2，0~1，越小越窄） */
  waistRatio?: number;
  /** 形态依据描述（供 popup 展示） */
  desc: string;
}

/**
 * 束气脱卸评估（R15-T1.3）
 * 以束气点→穴位的沿脉距离与高差判定脱卸是否有效（距离过短/过长或高差不足则束气作用减弱）。
 */
export interface TuoxieInfo {
  /** 束气点沿龙脉到穴位的距离（米） */
  distM: number;
  /** 束气点与穴位的高差（米，正=束气点更高） */
  dropM: number;
  /** 脱卸是否有效（沿脉距离 100~2000m 且高差 5~400m） */
  valid: boolean;
  desc: string;
}

/**
 * 龙法七要单项（R15-T1.5）
 * 《地理人子须知》龙法提纲：得脉/乘气/识意/审变/知势/看星/察咽 七项逐条判定，
 * 每项映射既有引擎能力输出 { ok, score, evidence, desc }。
 */
export interface SevenEssentialsItem {
  /** 七要名 */
  key: '得脉' | '乘气' | '识意' | '审变' | '知势' | '看星' | '察咽';
  /** 该项是否成立（score >= 0.5） */
  ok: boolean;
  /** 0~1 强度分 */
  score: number;
  /** 数据依据（供 hover/popup 展示，如"脉气强度 72/100"） */
  evidence: string;
  /** 判定说明（古籍映射） */
  desc: string;
}

/** 龙法七要总评（R15-T1.5，≥5/7 得脉） */
export interface SevenEssentialsResult {
  items: SevenEssentialsItem[];
  /** 得项数 */
  passedCount: number;
  /** 总项数（恒 7） */
  total: number;
  /** 是否得脉（≥5/7） */
  passed: boolean;
}

/**
 * 入首五格（R15-T1.4）
 * 以入首段（approach 末端段）走向与穴位坐向夹角分类：近平行=直入、近垂直=横入、
 * 高差大=飞入、反复折返=游入、回环=回入。分类优先级：飞入 > 游入 > 回入 > 横入 > 直入。
 */
export interface ApproachPatternInfo {
  /** 直入/横入/飞入/游入/回入 */
  pattern: '直入' | '横入' | '飞入' | '游入' | '回入';
  /** 分类依据描述（供 popup 展示） */
  desc: string;
  /** 入首段与坐向夹角（度，0=平行，90=垂直） */
  angleDeg: number;
  /** 入首段首尾高差（米，入首起点→穴位，>dropThreshold 判定飞入） */
  elevDrop: number;
  /** 入首段内显著折返次数（≥2 判定游入） */
  turnCount: number;
  /** 累计回环角（度，有符号转向累计绝对值，≥120 判定回入） */
  loopAngle: number;
  /** 判定置信度 0-1 */
  confidence: number;
}

/**
 * 水口砂单类条目（R15-T1.6）
 * 水口六类：罗星（水口内独立峰）/ 罗城（水口外环列）/ 华表（双峰对峙夹水）/ 北辰（水中大石孤立）/ 捍门（两岸对山夹锁）/ 鱼袋（低矮印台）
 */
export interface WaterMouthSand {
  /** 六类名称 */
  type: '罗星' | '罗城' | '华表' | '北辰' | '捍门' | '鱼袋';
  /** 代表位置（经纬度） */
  pos: [number, number];
  /** 距穴位距离（米） */
  distM: number;
  /** 距水口距离（米） */
  distFromGateM: number;
  /** 形态依据描述（供 popup 展示） */
  desc: string;
}

/**
 * 星峰分类条目（R15-T1.8 杨公九星+五星）
 * 九星（贪巨禄文廉武破辅弼）按峰形几何分类，附 81 变体映射；五星=金木水火土峰形（《雪心赋》"金圆木直水波火尖土方"）。
 * 供少祖山/父山/祖山标记旁显示星名徽章与五星色点。
 */
export interface StarPeakInfo {
  /** 山峰角色：祖山/少祖山/父山/朝山/案山 */
  peakType: '祖山' | '少祖山' | '父山' | '朝山' | '案山';
  /** 峰顶坐标 [lat, lng] */
  pos: [number, number];
  /** 九星名（贪狼/巨门/禄存/文曲/廉贞/武曲/破军/左辅/右弼） */
  star: string;
  /** 81 变体名（若命中，如"顿笏"贪狼之变；形态意象归纳供徽章展示） */
  variant?: string;
  /** 五星峰形（金木水火土） */
  wuxing: '金' | '木' | '水' | '火' | '土';
  /** 吉凶（吉星：贪巨武辅弼；凶星：破禄廉文） */
  auspicious: boolean;
  /** 分类置信度 0~1 */
  confidence: number;
  /**
   * B4858 —— 山体范围（`delineateMountainRange`：从峰顶 8 方向追踪至反向坡/出界）。
   * 此前**只有星名与形态描述**，读者无法判断"这是一个小土包还是一整座山"。
   * 缺省 = 未计算（不是 0，避免"半径 0 米"被当成事实）。
   */
  rangeRadiusM?: number;
  /** 山体面积估计（㎡，8 方向半径按多边形估算；与 `rangeRadiusM` 同批产出） */
  rangeAreaM2?: number;
  /** 形态依据描述（供 popup 展示） */
  desc: string;
}

/**
 * 龙之四格（R15-T1.8）
 * 龙身枝脚对称性：《地理人子须知》四格——梧桐（左右枝脚对称齐整）/芍药（枝脚同向顺延）/蒹葭（一侧多一侧少）/杨柳（枝脚长短不齐）。
 */
export interface DragonPatternInfo {
  /** 四格名 */
  pattern: '梧桐' | '芍药' | '蒹葭' | '杨柳';
  /** 左侧枝脚数量（沿龙脉垂直剖面左翼检测） */
  leftCount: number;
  /** 右侧枝脚数量 */
  rightCount: number;
  /** 左侧枝脚平均延伸长度（米） */
  leftAvgLen: number;
  /** 右侧枝脚平均延伸长度（米） */
  rightAvgLen: number;
  /** 判定依据描述（供 popup 展示） */
  desc: string;
  /** 置信度 0~1 */
  confidence: number;
}

/**
 * 三势三落（R15-T1.8）
 * 三势=沿脉分初/中/末三段之势（首尾高差升降）；三落=落脉方向（左落/右落/中落，相对穴位坐向线）。
 */
export interface SanShiSanLuoInfo {
  /** 三势分段结果（初势发祖→中势中行→末势止穴） */
  sanShi: { section: '初势' | '中势' | '末势'; trend: '升' | '平' | '降'; elevDrop: number }[];
  /** 三落：中落（正入）/左落/右落 */
  sanLuo: '左落' | '右落' | '中落';
  /** 判定依据描述 */
  desc: string;
}

/**
 * 官鬼禽曜单类条目（R15-T1.7）
 * 龙气余发四类：官星（穴前余气缓坡峰）/ 鬼星（穴后撑托峰）/ 禽星（水口中低峰石）/ 曜星（龙虎砂外扬支脚）
 * 依据：《葬书》"官鬼禽曜，四者皆气之馀"——穴前余气发露为官，穴后托者为鬼，水口镇者为禽，砂端扬者为曜。
 */
export interface GuanGuiQinYaoItem {
  /** 四类名称 */
  kind: '官星' | '鬼星' | '禽星' | '曜星';
  /** 代表位置（经纬度） */
  pos: [number, number];
  /** 距穴位距离（米） */
  distM: number;
  /** 形态依据描述（供 popup 展示） */
  desc: string;
}

/**
 * 寻龙主线要素（沿线序列标注，pathIndex 升序 = 太祖→结穴）
 */
export interface DragonRouteFeature {
  /** 要素类型 */
  key: 'taizu' | 'shaozu' | 'fumu' | 'bohuan' | 'guoxia' | 'kaizhang' | 'suqi' | 'rushou' | 'sanluo' | 'xue';
  /** 显示名（如 太祖/少祖/父母山/剥换1/过峡2/开帐/束气/入首/三落/结穴） */
  label: string;
  /** 经纬度 */
  pos: [number, number];
  /** 在整形+抽稀后主脉路径上的最近点索引（太祖端→穴端递增） */
  pathIndex: number;
  /** 依据/说明（popup 展示） */
  detail?: string;
}

/**
 * 龙势十二型（《撼龙经》义理 paraphrase）：
 * 吉：生/强/顺/旺/平/伏；凶：死/弱/退/衰/逸/懒/惧。
 * 依据既有形态指标映射，注释标注 paraphrase（不臆造经典原文）。
 */
export interface DragonShiInfo {
  /** 十二型名 */
  shi: string;
  /** 吉凶组 */
  group: '吉' | '凶';
  /** 置信度 0-1 */
  confidence: number;
  /** 判定依据（指标证据链，供 UI popup） */
  evidence: string[];
}

/**
 * 寻龙主线信息（主脉选择 + 整形 + 抽稀 + 龙势 + 沿线序列）
 */
export interface DragonRouteInfo {
  /** 被选为主线的龙脉标识（无 name 时省略） */
  selectedVeinId?: string;
  /** 选择理由 */
  reason: string;
  /** 综合评分 0-100 */
  score: number;
  /** 整形+抽稀后主脉路径（太祖端→穴端 单向，无折返） */
  path: [number, number][];
  /**
   * B4452 —— 原路线终点与主穴的距离（米）。
   * 实测 3 个地块为 `1275 / 422 / 649`（旧实现**没有收尾到穴**，画面呈"脉断在穴前"）。
   */
  endGapM?: number;
  /** B4452：是否已补接穴位点（间距 ≤3km 时补；>3km 不强接，只留 `endGapM`） */
  endGapFilled?: boolean;
  /** 有效转折点（>25°，索引基于 path） */
  turnPoints?: { index: number; angleDeg: number }[];
  /** 龙势十二型 */
  shi?: DragonShiInfo;
  /** 沿线要素序列（按 pathIndex 升序 = 太祖→结穴） */
  chain?: DragonRouteFeature[];
  /** 原主脉强度（展示用） */
  strength?: number;
}

export interface DragonVeinFeatures {
  ancestorMountain?: [number, number];
  /** 少祖山（traceAncestors 逆向追溯产出，供寻龙序列②标注） */
  lesserAncestorMountain?: [number, number];
  parentMountain?: [number, number];
  gorge?: [number, number];
  /** 过峡形态细分（R15-T1.3 蜂腰/鹤膝/串珠/崩洪/一般） */
  gorgeMorphs?: GorgeMorphInfo[];
  /** 束气脱卸评估（R15-T1.3 沿脉距离与高差有效性） */
  tuoxie?: TuoxieInfo;
  /** 开帐（R15-T1.2 升格为两翼形态对象，含出脉格；向后兼容：旧单点数组仍可读 pos） */
  curtainSpread?: CurtainSpreadInfo | [number, number];
  approach?: [number, number][];
  /** 入首五格分类（R15-T1.4 直/横/飞/游/回） */
  approachPattern?: ApproachPatternInfo;
  /** 龙法七要（R15-T1.5 得脉/乘气/识意/审变/知势/看星/察咽） */
  sevenEssentials?: SevenEssentialsResult;
  constriction?: [number, number];
  fortress?: [number, number][];
  /** B4693：罗城覆盖度（度）。判据要求 ≥270° 才判罗城，实测山地 225–255° ⇒ 常态"未合"；
   *  这里如实透出覆盖度，供面板/审计说明"为什么没有罗城"，而不是静默为空。 */
  fortressCoverageDeg?: number;
  /** B4693b：180–270° 的候选屏障轮廓（"罗城未合"的虚线依据；达 270° 时用 `fortress`）。 */
  fortressOutline?: [number, number][];
  /** B4704：龙格未定时的原因（主脉太短 / 左右枝脚合计不足 / 具体计数）。 */
  dragonPatternBasis?: string;
  /** B4705：开帐（两翼展布）未检出时的诊断：最小需要多高的两翼抬升（或"始终无对称两翼"）。 */
  curtainSpreadBasis?: string;
  /** B4706：过峡未检出时的诊断：降到 5m 门槛能否成立（区分"没低谷"与"落差不够阈值"）。 */
  gorgeBasis?: string;
  /** 水口砂六类（R15-T1.6 罗星/罗城/华表/北辰/捍门/鱼袋） */
  waterMouthSands?: WaterMouthSand[];
  /** 官鬼禽曜四类（R15-T1.7 官星/鬼星/禽星/曜星，龙气余发） */
  guanGuiQinYao?: GuanGuiQinYaoItem[];
  /** 星峰分类（R15-T1.8 杨公九星+五星，祖山/少祖山/父山/朝山/案山徽章） */
  starPeaks?: StarPeakInfo[];
  /** 龙之四格（R15-T1.8 梧桐/芍药/蒹葭/杨柳，龙身枝脚对称性色带） */
  dragonPattern?: DragonPatternInfo;
  /** 三势三落（R15-T1.8 初/中/末势 + 左/右/中落箭头） */
  sanShiSanLuo?: SanShiSanLuoInfo;
  /** 寻龙主线（主脉提取+防折返整形+抽稀+龙势十二型+沿线要素序列） */
  dragonRoute?: DragonRouteInfo;
}

export interface XuePoint {
  coordinates: [number, number];
  score: number;
  /** B3287：范围优先模式下该穴出界距离（米）；圆内或 strict 模式缺省 */
  outOfRangeM?: number;
  scores: {
    dragon: number;
    sand: number;
    water: number;
    xue: number;
    facing: number;
  };
  features: TerrainFeature;
  notes: string;
  luopan?: LuopanAnalysis;
  guaPosition?: string;
  dragonFeatures?: DragonVeinFeatures;
  ancestorChain?: {
    type: '少祖山' | '父山' | '祖山';
    position: { lat: number; lng: number };
    elevation: number;
    distance: number;
    /** 无明确起伏点时由分段最高点降级推断（低置信） */
    inferred?: boolean;
  }[];
  sanheResult?: {
    score: number;
    entryStage: string;
    exitStage: string;
    notes: string;
  };
  xueType?: string;
  /** 结穴处坡度（度，isTerrainSuitable 3×3差分），用于判断结穴位置是否坦平 */
  terrainSlope?: number;
  /** 九穴形判定（窝/钳/乳/突/平阳等，《地理五诀》） */
  xueShape?: string;
  /** 穴形判定置信度 0-1 */
  xueShapeConfidence?: number;
  /** 乐山富信息（含未找到时的原因说明，阶段五批3 展示补齐） */
  leShanDetail?: { found: boolean; position?: [number, number]; direction?: string; height?: number; distance?: number; shape?: string; score?: number; reason?: string };
  /** 鬼山富信息（含未找到时的原因说明） */
  guiShanDetail?: { found: boolean; position?: [number, number]; direction?: string; height?: number; distance?: number; shape?: string; score?: number; reason?: string };
  /** 案/朝/乐/鬼山层级识别结果 */
  mountainLayers?: unknown;
  /** 倒杖十二法判定（《葬法倒杖》放棺之法） */
  daozhang?: {
    method: string;
    reason: string;
    confidence: number;
    approachSlope: number;
    distToVein: number;
  };
  /** B1421：兼向分金断语（《二十四山罗经》verified_original，仅 advisory 不计分；正线缺省） */
  fenjinAdvisory?: {
    tag: string;
    text: string;
    passageId: string;
    source: string;
    sourceVerification: string;
    disclaimer: string;
  };
  wuxingValidation?: {
    sittingMountain: string;
    facingMountain: string;
    sittingWuxing: string;
    facingWuxing: string;
    relation: '相生' | '相克' | '比和';
    sittingYuan: '地元龙' | '天元龙' | '人元龙';
    facingYuan: '地元龙' | '天元龙' | '人元龙';
    isSameYuan: boolean;
    isChuGua: boolean;
    scoreAdjustment: number;
    notes: string;
  };
  /** 评分明细（五维因子分解） */
  scoreBreakdowns?: {
    dragon?: import('./yin/point_selection').ScoreBreakdown;
    sand?: import('./yin/point_selection').ScoreBreakdown;
    water?: import('./yin/point_selection').ScoreBreakdown;
    xue?: import('./yin/point_selection').ScoreBreakdown;
    facing?: import('./yin/point_selection').ScoreBreakdown;
  };
  /** 水形检测结果（反弓/环抱等） */
  waterShapes?: import('./yin/water_method').WaterShapeResult[];
  /** 形煞/风险标注（路反弓、路直冲等，OSM 矢量参与评分时填入） */
  pitfalls?: string[];
  /** 结构化外煞明细（穿心/天斩/凹风/路冲分级/向不合龙等，供前端 ⚠️ 标注） */
  shaDetected?: import('./yin/point_selection').ShaDetected[];
  /** 硬否决信息（格局有破时由 selectBestXuePoints 降档标注） */
  veto?: {
    vetoed: boolean;
    reasons: string[];
    /** B4425：每条否决的「实测值 + 阈值」，便于判断判据是否过严（不改判据本身） */
    details?: { reason: string; detail: string }[];
  };
  /**
   * B4040：硬否决**降档前**的五维加权分（`score` 被 `min(score,40)` 压制后仍要能看出高低）。
   * 只用来说明「为什么 score 是 40 而分项看着更高」，不参与硬否决本身的判定。
   */
  rawWeightedScore?: number;
  /**
   * B4040：评分链路 —— 分项加权 → 各项调整（外煞/帐中对称）→ 底线抬分 → 最终分。
   * 用途：让「score 与分项对不上」可被解释，而不是让读者以为算错了。
   */
  scoreExplanation?: {
    weightedBase: number;
    adjustments: Array<{ kind: string; points: number }>;
    floor?: { from: number; to: number; reason: string };
    /** `evaluateXuePoint` 阶段的最终分（**不含** `selectBestXuePoints` 的硬否决降档） */
    final: number;
  };
}

export interface FlyingStarPalace {
  position: string;
  direction: string;
  periodStar: number;
  mountainStar: number;
  facingStar: number;
  baseStar: number;
  originalPeriodStar?: number;
}

export interface FlyingStarChart {
  period: number;
  sitting: string;
  facing: string;
  periodStars: number[][];
  mountainStars: number[][];
  facingStars: number[][];
  isReplacement: boolean;
  replacementDetails?: {
    mountainOriginal: number;
    mountainSubstitute: number;
    facingOriginal: number;
    facingSubstitute: number;
  };
  palaces?: FlyingStarPalace[];
}

export interface BazhaiChart {
  houseType: 'east4' | 'west4';
  ownerType: 'east4' | 'west4';
  isMatch: boolean;
  stars: Record<string, string>;
  auspicious: string[];
  inauspicious: string[];
  /** B2742：命卦游年星分布（方位→星名；以命卦起游年，《八宅明镜》以命为主口径）
   *  旧仅宅卦单口径，门主灶建议对命宅不配者不可信——双口径并陈后由消费者选择/对照 */
  mingGuaStars?: Record<string, string>;
  /** B2742：命卦名（坎艮震巽乾兑艮离），供建议文案标注口径 */
  mingGuaName?: string;
  /** B3902：八卦→宫位表里查不到的卦（正常为空；非空说明表与卦名失配，对应宫位被跳过而非落'中宫'） */
  unresolvedPalaces?: string[];
}

/**
 * B5668（用户裁定·五维分离）—— 每个流派的**五项分离**：
 * 方向 / 强度 / 数据完整度 / 来源等级 / 流派冲突。分数本身不删，但不再承担这五个语义。
 */
export interface SchoolDimension {
  school: string;
  schoolName: string;
  score: number;
  /** 有效权重（0 = 用户关闭/未配置） */
  weight: number;
  /** 方向：由吉/凶条目推断（无条目 ⇒ unknown，不默认中性） */
  direction: 'auspicious' | 'inauspicious' | 'mixed' | 'unknown';
  /** 规则强度（派生：|score-50|/50×100；只表示离中性多远，不是概率） */
  strength: number;
  /** 数据完整度：有明细与吉凶条目=complete；只有其一=partial；都没有=missing */
  dataCompleteness: 'complete' | 'partial' | 'missing';
  /** 来源等级（沿用 sourceVerification；缺失=unknown） */
  sourceLevel: FengshuiSourceVerification | 'unknown';
  /** 与哪些流派方向相反（mixed 不算） */
  conflictWith: string[];
}

export interface FengshuiReport {
  type: 'yin' | 'yang';
  timestamp: string;
  input: YinHouseInput | YangHouseInput;
  /** 4.4 山龙/平原龙识别：分析完成后立即标注（报告顶层，供 UI 醒目标识） */
  terrainType?: 'mountain' | 'hilly' | 'flat';
  results: SchoolResult[];
  overallScore?: number;
  ancientReferences?: string[];
  /** B807 注记：仅阴宅路径产出（yin/index.ts）；阳宅引擎不填，前端勿按阳宅报告消费 */
  ancientScoringCriteria?: AncientScoringCriteria;
  sourceVerification?: FengshuiSourceVerification;
  /** 条文驱动规则触发的证据链 */
  passageEvidence?: import('./passage_rule_engine').PassageEvidence[];
  /** 条文规则对总分的净调整 */
  passageScoreAdjustment?: number;
  /** B5668：五维分离（只阳宅填充；不改变 overallScore） */
  schoolDimensions?: SchoolDimension[];
  /**
   * B4505：**坐山 × 家庭成员属相**的冲煞提示（advisory，**不进 overallScore**）。
   * 干维坐山 ⇒ `level:'unjudged'`（不硬判，B3864 口径）。
   */
  familyFit?: import('../family_members.ts').FamilySittingFit;
  /** B807 注记：全链路幽灵键——引擎不产出、citation_resolver.ts 为零调用死代码（休眠不擅改，登记待办） */
  structuredCitations?: unknown[];
}

export interface SchoolResult {
  school: FengshuiSchool;
  schoolName: string;
  score: number;
  details: Record<string, unknown>;
  auspicious: string[];
  inauspicious: string[];
  recommendations: string[];
  passages?: string[];
  structuredCitations?: StructuredCitation[];
  sourceVerification?: FengshuiSourceVerification;
}

export interface FengshuiSchoolPlugin {
  school: FengshuiSchool;
  name: string;
  analyze(input: YangHouseInput | YinHouseInput): SchoolResult;
}

export type FengshuiSourceVerification =
  | 'verified_original'
  | 'paraphrased'
  | 'inferred'
  | 'modern_composition'
  | 'systematic_extrapolation';

export interface AncientScoringCriteria {
  dragon?: { references: string[]; description: string };
  sand?: { references: string[]; description: string };
  water?: { references: string[]; description: string };
  xue?: { references: string[]; description: string };
  facing?: { references: string[]; description: string };
}

export interface LiunianShenshaResult {
  taisui: { direction: string; mountain: string; severity: number };
  suipo: { direction: string; mountain: string };
  sansha: { direction: string; mountains: string[]; type: string };
  lishi: { direction: string };
  taohua: { direction: string; mountain: string };
  wuhuang: { direction: string; palace: number };
  // B3900：`type` 增第三态 `undetermined` —— 表里查不到名字时**不许默认判凶**（缺数据不产生结论）
  twelveShensha: Array<{ name: string; direction: string; mountain: string; type: 'ji' | 'xiong' | 'undetermined' }>;
  /** B3900：吉凶表里查不到的神煞名（正常应为空；非空说明表与 `TWELVE_LIUNIAN_SHENSHA_ORDER` 失配） */
  unresolvedShensha: string[];
  xiangSha: { isSha: boolean; description: string } | null;
  zuoSha: { isSha: boolean; description: string } | null;
}

export interface ShaItem {
  name: string;
  direction: string;
  mountain: string;
  severity: number;
  description: string;
}

export interface BusshaResult {
  yearSha: ShaItem[];
  monthSha?: ShaItem[];
  daySha?: ShaItem[];
  hourSha?: ShaItem[];
  fangSha: Array<{ name: string; palace: number; stars: number[]; severity: number }>;
  /** B3903：方杀计算的跳过原因（正常为空）。旧写法 `palaceStars[p] || 5` 把"算不出"当成**五黄**，
   *  而 `FANGSHA_COMBOS` 里三条含 5（二五杀/祝融杀/伏吟杀）⇒ 会凭空产出"大凶"方杀 */
  unresolvedFangsha?: string[];
  dieSha: Array<{ location: string; shaList: string[]; combinedSeverity: number; description: string }>;
  totalRiskScore: number;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
}

export interface LiunianFeixingResult {
  yearPalaces: Array<{ palace: number; yearStar: number; mountainStar: number; facingStar: number; combo: string; ji_xiong: string }>;
  shouShanChuSha: { shanOk: boolean; xiangOk: boolean; description: string };
  shuaiChongLin: Array<{ palace: number; star: number; description: string }>;
  wangXingDaoXiang: { isActive: boolean; description: string };
  tongGongSha: Array<{ name: string; palace: number; severity: number; description: string }>;
}

export interface WaishaResult {
  identified: Array<{ name: string; direction: string; severity: number; description: string }>;
  totalRisk: number;
  riskLevel: 'low' | 'medium' | 'high';
}

export interface MenXiangResult {
  doorStar: number;
  starJiXiong: string;
  taijiIntact: boolean;
  wuxingRelation: string;
  suggestions: string[];
}

export interface MonthlyShaResult {
  anjianSha: { active: boolean; palace: number };
  jianfengSha: { active: boolean; palace: number };
  monthStarConflicts: Array<{ palace: number; stars: number[] }>;
}

// ===== 结构化古籍引用 =====
export interface StructuredCitation {
  sourceBook: string;
  chapter?: string;
  originalText: string;
  modernExplanation?: string;
  relevanceReason: string;
  sourceVerification: FengshuiSourceVerification;
}

// ===== 风水古籍条文接口 =====
export interface FengshuiPassage {
  id: string;
  text: string;
  source: string;
  chapter?: string;
  sourceUrl?: string;
  sourceVerification: FengshuiSourceVerification;
  keywords?: string[];
  school?: FengshuiSchool;
}
