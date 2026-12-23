/**
 * 门店选址扩展模块 v1.0 — 龙门八大局 / 五行配色 / 空亡诊断
 *
 * 数据来源：乾坤国宝·龙门八大局体系公开资料中的催财方法论
 *
 * 功能：
 * 1. 龙门八大局（水局布局）- 判断水口方位与坐向的配合
 * 2. 商铺招牌/朝向/五行配色规则JSON化
 * 3. 空亡诊断方法引入门店选址评分
 *
 * 集成到 shop_layout_engine.ts 的评分流程中
 */

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export interface LongmenResult {
  /** 所属局名 */
  juName: string;
  /** 水口方位 */
  waterMouth: string;
  /** 适合的坐向 */
  suitableSittings: string[];
  /** 当前坐向是否匹配 */
  isMatched: boolean;
  /** 得分 0-100 */
  score: number;
  /** 催财方位 */
  wealthDirection: string;
  /** 解释 */
  explanation: string;
}

export interface SignColorResult {
  /** 推荐主色 */
  primaryColor: { name: string; hex: string; wuxing: string };
  /** 推荐辅色 */
  secondaryColor: { name: string; hex: string; wuxing: string };
  /** 忌用色 */
  avoidColors: Array<{ name: string; hex: string; reason: string }>;
  /** 招牌形状建议 */
  signShape: string;
  /** 得分 0-100 */
  score: number;
  /** 解释 */
  explanation: string;
}

export interface KongwangResult {
  /** 是否有空亡 */
  hasKongwang: boolean;
  /** 空亡方位 */
  kongwangDirections: string[];
  /** 空亡类型 */
  kongwangType: 'sitting' | 'facing' | 'both' | 'none';
  /** 影响程度 */
  severity: 'severe' | 'moderate' | 'mild' | 'none';
  /** 得分扣减 */
  scorePenalty: number;
  /** 化解建议 */
  remedy: string;
  /** 解释 */
  explanation: string;
}

export interface ShopSiteExtendedScore {
  longmen: LongmenResult;
  signColor: SignColorResult;
  kongwang: KongwangResult;
  /** 扩展模块总加分/扣分 */
  totalBonus: number;
}

// ═══════════════════════════════════════
// 龙门八大局数据
// ═══════════════════════════════════════

/**
 * 龙门八大局（又名龙门八局、赖布衣水法）
 *
 * 四大水局 × 正/副 = 八局
 * 每局规定水口（去水方）在哪个方位时，对应哪些坐向为旺局。
 *
 * 水局对应：
 * - 金局：水口在丁未坤申庚（向右旋）
 * - 木局：水口在癸丑艮寅甲（向左旋）
 * - 水局：水口在辛戌乾亥壬（向右旋）
 * - 火局：水口在乙辰巽巳丙（向左旋）
 */
const LONGMEN_BA_JU: Array<{
  name: string;
  element: string;
  waterMouthRange: string[];   // 水口可在的二十四山
  bestSittings: string[];      // 最佳坐山
  wealthDir: string;           // 催财方
  description: string;
}> = [
  {
    name: '金局·正局',
    element: '金',
    waterMouthRange: ['丁', '未', '坤'],
    bestSittings: ['巳', '丙', '午', '丁'],
    wealthDir: '西方(庚酉辛)',
    description: '金局正生向，水从丁未坤方出，坐巳丙午丁为得局。主财源广进，适合金融/珠宝/五金行业。',
  },
  {
    name: '金局·副局',
    element: '金',
    waterMouthRange: ['申', '庚', '酉'],
    bestSittings: ['亥', '壬', '子', '癸'],
    wealthDir: '西北(戌乾亥)',
    description: '金局副生向，水从申庚酉方出，坐亥壬子癸为得副局。适合科技/通讯行业。',
  },
  {
    name: '木局·正局',
    element: '木',
    waterMouthRange: ['癸', '丑', '艮'],
    bestSittings: ['申', '庚', '酉', '辛'],
    wealthDir: '东方(甲卯乙)',
    description: '木局正生向，水从癸丑艮方出，坐申庚酉辛为得局。主文昌发秀，适合教育/文创/出版行业。',
  },
  {
    name: '木局·副局',
    element: '木',
    waterMouthRange: ['寅', '甲', '卯'],
    bestSittings: ['巳', '丙', '午', '丁'],
    wealthDir: '东南(辰巽巳)',
    description: '木局副生向，水从寅甲卯方出，坐巳丙午丁为得副局。适合医药/保健行业。',
  },
  {
    name: '水局·正局',
    element: '水',
    waterMouthRange: ['辛', '戌', '乾'],
    bestSittings: ['寅', '甲', '卯', '乙'],
    wealthDir: '北方(壬子癸)',
    description: '水局正生向，水从辛戌乾方出，坐寅甲卯乙为得局。主智慧聪明，适合IT/咨询/服务行业。',
  },
  {
    name: '水局·副局',
    element: '水',
    waterMouthRange: ['亥', '壬', '子'],
    bestSittings: ['申', '庚', '酉', '辛'],
    wealthDir: '西北(戌乾亥)',
    description: '水局副生向，水从亥壬子方出，坐申庚酉辛为得副局。适合物流/运输/贸易行业。',
  },
  {
    name: '火局·正局',
    element: '火',
    waterMouthRange: ['乙', '辰', '巽'],
    bestSittings: ['亥', '壬', '子', '癸'],
    wealthDir: '南方(丙午丁)',
    description: '火局正生向，水从乙辰巽方出，坐亥壬子癸为得局。主旺盛兴隆，适合餐饮/娱乐/美容行业。',
  },
  {
    name: '火局·副局',
    element: '火',
    waterMouthRange: ['巳', '丙', '午'],
    bestSittings: ['寅', '甲', '卯', '乙'],
    wealthDir: '东南(辰巽巳)',
    description: '火局副生向，水从巳丙午方出，坐寅甲卯乙为得副局。适合能源/电力/照明行业。',
  },
];

// ═══════════════════════════════════════
// 五行招牌配色规则
// ═══════════════════════════════════════

/** 行业五行归类 */
/**
 * 行业五行表（`businessType` → 五行）。
 *
 * B4862b —— **面板下拉的 15 项必须全部命中**。此前表里 49 个键偏"书面行业名"
 * （`教育`/`中医`/`出版`/`药材`/`饮料`），而面板给的是**口语名**
 * （`教育培训`/`医疗诊所`/`书店`/`药店`/`茶馆`），15 项里 **9 项落空** ⇒ 全走
 * `guessBusinessWuxing()` 的正则猜测 ⇒ 其中 `零售`/`教育培训`/`超市`/`药店`/`茶馆` 都猜成 **土**
 * （教育与药材本应属木、茶馆属水），而面板默认值恰恰是 `零售` ⇒ **默认门店永远是"土"配色**。
 */
const BUSINESS_WUXING: Record<string, string> = {
  // ── 面板下拉 15 项（`FengshuiStoreLayoutPanel.BUSINESS_TYPES`，逐项对拍，B4862b）──
  '餐饮': '火', '零售': '土', '服装': '木', '美容美发': '火', '医疗诊所': '木',
  '教育培训': '木', '金融': '金', '科技': '水', '珠宝': '金', '花店': '木',
  '书店': '木', '超市': '土', '药店': '木', '茶馆': '水', '其他': '土',
  // ── 细分行业名（书面名，仅保留面板 15 项之外的；表内**不允许重复键**）──
  '银行': '金', '五金': '金', '钢铁': '金',
  '汽车': '金', '机械': '金', '刀具': '金', '律师': '金', '法律': '金',
  '教育': '木', '文创': '木', '出版': '木', '纺织': '木',
  '家具': '木', '中医': '木', '药材': '木', '种植': '木',
  'IT': '水', '物流': '水', '航运': '水', '水产': '水',
  '清洁': '水', '酒吧': '水', '饮料': '水', '旅游': '水', '传媒': '水',
  '美容': '火', '照明': '火', '电子': '火', '能源': '火',
  '加油站': '火', '化工': '火', '烟草': '火', '娱乐': '火', '演艺': '火',
  '房地产': '土', '建筑': '土', '农业': '土', '矿业': '土', '陶瓷': '土',
  '保险': '土', '仓储': '土', '墓地': '土', '宗教': '土', '慈善': '土',
};

/** 五行生旺配色方案 */
const WUXING_SIGN_COLORS: Record<string, {
  best: Array<{ name: string; hex: string }>;
  good: Array<{ name: string; hex: string }>;
  avoid: Array<{ name: string; hex: string; reason: string }>;
  shape: string;
}> = {
  '金': {
    best: [{ name: '白色', hex: '#FFFFFF' }, { name: '银色', hex: '#C0C0C0' }, { name: '金色', hex: '#FFD700' }],
    good: [{ name: '黄色', hex: '#DAA520' }, { name: '米色', hex: '#F5DEB3' }], // 土生金
    avoid: [{ name: '红色', hex: '#DC143C', reason: '火克金' }, { name: '紫色', hex: '#800080', reason: '火克金' }],
    shape: '圆形/弧形（金形圆）',
  },
  '木': {
    best: [{ name: '绿色', hex: '#228B22' }, { name: '青色', hex: '#00CED1' }, { name: '翠色', hex: '#2E8B57' }],
    good: [{ name: '黑色', hex: '#1A1A1A' }, { name: '蓝色', hex: '#000080' }], // 水生木
    avoid: [{ name: '白色', hex: '#FFFFFF', reason: '金克木' }, { name: '银色', hex: '#C0C0C0', reason: '金克木' }],
    shape: '长方形/竖条形（木形直）',
  },
  '水': {
    best: [{ name: '黑色', hex: '#1A1A1A' }, { name: '深蓝', hex: '#000080' }, { name: '灰色', hex: '#696969' }],
    good: [{ name: '白色', hex: '#FFFFFF' }, { name: '银色', hex: '#C0C0C0' }], // 金生水
    avoid: [{ name: '黄色', hex: '#DAA520', reason: '土克水' }, { name: '棕色', hex: '#8B4513', reason: '土克水' }],
    shape: '波浪形/不规则曲线（水形曲）',
  },
  '火': {
    best: [{ name: '红色', hex: '#DC143C' }, { name: '紫色', hex: '#800080' }, { name: '橙色', hex: '#FF8C00' }],
    good: [{ name: '绿色', hex: '#228B22' }, { name: '青色', hex: '#00CED1' }], // 木生火
    avoid: [{ name: '黑色', hex: '#1A1A1A', reason: '水克火' }, { name: '蓝色', hex: '#000080', reason: '水克火' }],
    shape: '三角形/尖顶形（火形尖）',
  },
  '土': {
    best: [{ name: '黄色', hex: '#DAA520' }, { name: '棕色', hex: '#8B4513' }, { name: '米色', hex: '#F5DEB3' }],
    good: [{ name: '红色', hex: '#DC143C' }, { name: '紫色', hex: '#800080' }], // 火生土
    avoid: [{ name: '绿色', hex: '#228B22', reason: '木克土' }, { name: '青色', hex: '#00CED1', reason: '木克土' }],
    shape: '方形/正方形（土形方）',
  },
};

// ═══════════════════════════════════════
// 空亡数据与算法
// ═══════════════════════════════════════

/**
 * 空亡（坐空朝空）诊断
 *
 * 原理：罗盘每山15度，当指南针落在两山交界的空隙（约1.5度）时为"骑缝"空亡。
 * 严格空亡：坐山或向山落在天干四维的交接线上。
 *
 * B2741② 口径校正（真罗盘基准：子山正中=0°，山界=7.5°+15k）：
 *   · KONGWANG_LINES 旧表整体偏 -7.5°（把山中心 345/0/15… 误当交界线）→ 已全表 +7.5°
 *   · MAJOR_KONGWANG_DEGREES 旧表 [0,45,…] 为山中心 → 改卦宫分界 22.5°+45k
 *   · 坐山中心对照：壬345 子0 癸15 丑30 艮45 寅60 甲75 卯90 … 亥330
 *
 * 二十四山空亡对照：
 * 甲子旬空：戌亥
 * 甲戌旬空：申酉
 * 甲申旬空：午未
 * 甲午旬空：辰巳
 * 甲辰旬空：寅卯
 * 甲寅旬空：子丑
 */

/** 线位空亡（骑缝空亡）的判定 */
const KONGWANG_LINES: Array<{
  mountain1: string;
  mountain2: string;
  degreeLine: number;
  description: string;
}> = [
  { mountain1: '壬', mountain2: '子', degreeLine: 352.5, description: '壬子交界' },
  { mountain1: '子', mountain2: '癸', degreeLine: 7.5, description: '子癸交界' },
  { mountain1: '癸', mountain2: '丑', degreeLine: 22.5, description: '癸丑交界' },
  { mountain1: '丑', mountain2: '艮', degreeLine: 37.5, description: '丑艮交界' },
  { mountain1: '艮', mountain2: '寅', degreeLine: 52.5, description: '艮寅交界' },
  { mountain1: '寅', mountain2: '甲', degreeLine: 67.5, description: '寅甲交界' },
  { mountain1: '甲', mountain2: '卯', degreeLine: 82.5, description: '甲卯交界' },
  { mountain1: '卯', mountain2: '乙', degreeLine: 97.5, description: '卯乙交界' },
  { mountain1: '乙', mountain2: '辰', degreeLine: 112.5, description: '乙辰交界' },
  { mountain1: '辰', mountain2: '巽', degreeLine: 127.5, description: '辰巽交界' },
  { mountain1: '巽', mountain2: '巳', degreeLine: 142.5, description: '巽巳交界' },
  { mountain1: '巳', mountain2: '丙', degreeLine: 157.5, description: '巳丙交界' },
  { mountain1: '丙', mountain2: '午', degreeLine: 172.5, description: '丙午交界' },
  { mountain1: '午', mountain2: '丁', degreeLine: 187.5, description: '午丁交界' },
  { mountain1: '丁', mountain2: '未', degreeLine: 202.5, description: '丁未交界' },
  { mountain1: '未', mountain2: '坤', degreeLine: 217.5, description: '未坤交界' },
  { mountain1: '坤', mountain2: '申', degreeLine: 232.5, description: '坤申交界' },
  { mountain1: '申', mountain2: '庚', degreeLine: 247.5, description: '申庚交界' },
  { mountain1: '庚', mountain2: '酉', degreeLine: 262.5, description: '庚酉交界' },
  { mountain1: '酉', mountain2: '辛', degreeLine: 277.5, description: '酉辛交界' },
  { mountain1: '辛', mountain2: '戌', degreeLine: 292.5, description: '辛戌交界' },
  { mountain1: '戌', mountain2: '乾', degreeLine: 307.5, description: '戌乾交界' },
  { mountain1: '乾', mountain2: '亥', degreeLine: 322.5, description: '乾亥交界' },
  { mountain1: '亥', mountain2: '壬', degreeLine: 337.5, description: '亥壬交界' },
];

/** 大空亡方位（天干四维中间界线） */
// B2741②：大空亡=八卦宫界（坎艮/艮震/…宫分界线）=22.5°+45k——旧表 [0,45,…] 误标山中心，
// 致正向坐山（宫中心 0/45/…附近 0.5° 内）被误判大空亡（用户反馈「正向误判犯空亡」根因之一）。
const MAJOR_KONGWANG_DEGREES = [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5];

// ═══════════════════════════════════════
// 主分析函数
// ═══════════════════════════════════════

/**
 * 龙门八大局评估
 * @param sitting 坐山（二十四山）
 * @param facing 朝向（二十四山）
 * @param waterMouthDir 水口方位（二十四山），如不知可传null
 * @param businessType 商业类型
 */
export function analyzeLongmenJu(
  sitting: string,
  facing: string,
  waterMouthDir: string | null,
  businessType?: string
): LongmenResult {
  // 如果没有水口信息，基于朝向推断最可能的水局
  const effectiveWaterMouth = waterMouthDir || inferWaterMouth(facing);

  let bestMatch: typeof LONGMEN_BA_JU[0] | null = null;
  let bestScore = 0;

  for (const ju of LONGMEN_BA_JU) {
    let score = 0;

    // 水口匹配
    if (ju.waterMouthRange.includes(effectiveWaterMouth)) {
      score += 50;
    }

    // 坐山匹配
    if (ju.bestSittings.includes(sitting)) {
      score += 40;
    }

    // 行业五行匹配
    if (businessType) {
      const bizWuxing = BUSINESS_WUXING[businessType];
      if (bizWuxing === ju.element) score += 10;
      // 生我也加分
      const shengMap: Record<string, string> = { '金': '土', '木': '水', '水': '金', '火': '木', '土': '火' };
      if (bizWuxing === shengMap[ju.element]) score += 5;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = ju;
    }
  }

  if (!bestMatch) {
    return {
      juName: '未匹配',
      waterMouth: effectiveWaterMouth,
      suitableSittings: [],
      isMatched: false,
      score: 30,
      wealthDirection: '',
      explanation: '当前坐向与水口组合未能匹配任何龙门局，建议调整朝向或改善水口方位。',
    };
  }

  const isMatched = bestMatch.bestSittings.includes(sitting) && bestMatch.waterMouthRange.includes(effectiveWaterMouth);

  return {
    juName: bestMatch.name,
    waterMouth: effectiveWaterMouth,
    suitableSittings: bestMatch.bestSittings,
    isMatched,
    score: bestScore,
    wealthDirection: bestMatch.wealthDir,
    explanation: isMatched
      ? `${bestMatch.name}得局！${bestMatch.description}。催财方位在${bestMatch.wealthDir}，宜在此方设置水景或收银台。`
      : `接近${bestMatch.name}格局，但坐向未完全匹配。${bestMatch.description}`,
  };
}

/**
 * 商铺招牌五行配色分析
 * @param businessType 行业类型
 * @param ownerFavorable 命主喜用五行
 * @param facing 店铺朝向
 */
export function analyzeSignColors(
  businessType: string,
  ownerFavorable: string[],
  facing: string
): SignColorResult {
  // 确定行业五行
  const bizWuxing = BUSINESS_WUXING[businessType] || guessBusinessWuxing(businessType);
  const colorScheme = WUXING_SIGN_COLORS[bizWuxing] || WUXING_SIGN_COLORS['土'];

  // 综合命主喜用和行业五行
  let primaryWuxing = bizWuxing;
  if (ownerFavorable.length > 0 && ownerFavorable[0] !== bizWuxing) {
    // 如果命主喜用与行业五行不同，取生行业五行的那个
    const shengMap: Record<string, string> = { '金': '土', '木': '水', '水': '金', '火': '木', '土': '火' };
    if (ownerFavorable.includes(shengMap[bizWuxing])) {
      primaryWuxing = shengMap[bizWuxing]; // 用生的那个作为辅色
    }
  }

  const primaryColor = colorScheme.best[0];
  const secondaryColor = colorScheme.good[0] || colorScheme.best[1];

  // 计算配色得分
  let score = 70;
  if (ownerFavorable.includes(bizWuxing)) score += 15; // 喜用与行业同
  if (ownerFavorable.includes(primaryWuxing)) score += 10;

  return {
    primaryColor: { ...primaryColor, wuxing: bizWuxing },
    secondaryColor: { ...secondaryColor, wuxing: primaryWuxing },
    avoidColors: colorScheme.avoid,
    signShape: colorScheme.shape,
    score: Math.min(100, score),
    explanation: `行业属${bizWuxing}，招牌宜用${primaryColor.name}为主（${bizWuxing}行本色），${secondaryColor.name}为辅（生旺${bizWuxing}）。`
      + `招牌形状建议${colorScheme.shape}。忌用${colorScheme.avoid.map(c => c.name).join('、')}（${colorScheme.avoid[0]?.reason}）。`,
  };
}

/**
 * 空亡诊断
 * @param sittingDegree 坐山精确度数
 * @param facingDegree 朝向精确度数（= sittingDegree + 180）
 * @param sitting 坐山名称
 */
export function diagnoseKongwang(
  sittingDegree: number,
  facingDegree: number,
  sitting: string
): KongwangResult {
  const tolerance = 1.5; // 空亡判定容差（度）
  const kongwangDirs: string[] = [];
  let sittingKongwang = false;
  let facingKongwang = false;

  // 检查坐山是否骑缝
  for (const line of KONGWANG_LINES) {
    const diff = Math.abs(normalizeAngle(sittingDegree - line.degreeLine));
    if (diff <= tolerance) {
      sittingKongwang = true;
      kongwangDirs.push(`坐山${line.description}`);
    }
    const facingDiff = Math.abs(normalizeAngle(facingDegree - line.degreeLine));
    if (facingDiff <= tolerance) {
      facingKongwang = true;
      kongwangDirs.push(`向山${line.description}`);
    }
  }

  // 检查大空亡
  let isMajorKongwang = false;
  for (const deg of MAJOR_KONGWANG_DEGREES) {
    if (Math.abs(normalizeAngle(sittingDegree - deg)) <= 0.5) {
      isMajorKongwang = true;
      sittingKongwang = true;
      kongwangDirs.push(`坐山大空亡(${deg}度线)`);
    }
  }

  const kongwangType: KongwangResult['kongwangType'] =
    (sittingKongwang && facingKongwang) ? 'both' :
    sittingKongwang ? 'sitting' :
    facingKongwang ? 'facing' : 'none';

  const severity: KongwangResult['severity'] =
    isMajorKongwang ? 'severe' :
    kongwangType === 'both' ? 'severe' :
    kongwangType === 'sitting' ? 'moderate' :
    kongwangType === 'facing' ? 'mild' : 'none';

  const scorePenalty =
    severity === 'severe' ? -30 :
    severity === 'moderate' ? -15 :
    severity === 'mild' ? -5 : 0;

  let remedy = '';
  if (severity !== 'none') {
    remedy = isMajorKongwang
      ? '大空亡严重，建议重新立向。如无法改动，可在坐山方安置泰山石敢当，配合安忍水化解。'
      : sittingKongwang
      ? '坐山骑缝空亡，建议微调坐向1-2度避开交界线。或在坐方放置铜制靠山石。'
      : '向山骑缝，建议大门方位微调。或在门口两侧安置石狮稳住气口。';
  }

  return {
    hasKongwang: kongwangType !== 'none',
    kongwangDirections: kongwangDirs,
    kongwangType,
    severity,
    scorePenalty,
    remedy,
    explanation: kongwangType === 'none'
      ? `坐${sitting}山度数${sittingDegree.toFixed(1)}度，未犯空亡，坐向纯正。`
      : `${kongwangDirs.join('、')}。${severity === 'severe' ? '大凶' : '中凶'}，${remedy}`,
  };
}

/**
 * 综合评估门店选址扩展维度
 */
export function evaluateShopSiteExtended(
  sitting: string,
  facing: string,
  sittingDegree: number,
  businessType: string,
  ownerFavorable: string[],
  waterMouthDir?: string | null,
): ShopSiteExtendedScore {
  const facingDegree = (sittingDegree + 180) % 360;

  const longmen = analyzeLongmenJu(sitting, facing, waterMouthDir || null, businessType);
  const signColor = analyzeSignColors(businessType, ownerFavorable, facing);
  const kongwang = diagnoseKongwang(sittingDegree, facingDegree, sitting);

  const totalBonus = (longmen.score - 50) * 0.3 + (signColor.score - 50) * 0.2 + kongwang.scorePenalty;

  return { longmen, signColor, kongwang, totalBonus };
}

// ═══════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════

function inferWaterMouth(facing: string): string {
  // 根据朝向推断最可能的水口（一般在朝向的左前方或右前方）
  const mountains = [
    '壬', '子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳',
    '丙', '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥',
  ];
  const facingIdx = mountains.indexOf(facing);
  /**
   * B5087 —— 朝向不认识时**不许给一个具体地支**（旧写 `return '未'`）。
   * `'未'` 会进 `waterMouthRange.includes(...)` 参与龙门八局评分，也会直接显示成「水口：未」。
   * 返回空串 ⇒ 不参与匹配（`includes('')` 恒 false），面板据空串可辨“未判定”。
   */
  if (facingIdx === -1) return '';
  // 水口一般在向的左前方3-5个山位
  const waterIdx = (facingIdx + 4) % 24;
  return mountains[waterIdx];
}

function guessBusinessWuxing(businessType: string): string {
  // 模糊匹配
  if (/金|银|铁|钢|铜|刀|车|机/.test(businessType)) return '金';
  if (/木|花|草|布|衣|书|纸|医/.test(businessType)) return '木';
  if (/水|酒|奶|饮|渔|洗|泳|运/.test(businessType)) return '水';
  if (/火|电|灯|油|烤|炸|美|演/.test(businessType)) return '火';
  if (/土|石|沙|房|建|农|矿|保/.test(businessType)) return '土';
  /**
   * B4862b —— 兜底仍是土（保持历史行为），但**调用方要知道"这是猜的"**：
   * `analyzeSignColors` 会把它记进 `inferredWuxing: true`，面板/建议据此提示。
   * 未收录的行业名请补进 `BUSINESS_WUXING`（面板下拉已逐项覆盖）。
   */
  return '土';
}

function normalizeAngle(angle: number): number {
  while (angle > 180) angle -= 360;
  while (angle < -180) angle += 360;
  return angle;
}
