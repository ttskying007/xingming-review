/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极经世 · 阴阳消长模型
 * 基于邵雍《皇极经世书》十二消息卦阴阳消长量化体系
 *
 * 十二消息卦阴阳消长：
 *   复卦(一阳) → 阳10/阴90，冬至，藏
 *   临卦(二阳) → 阳25/阴75，大寒，藏
 *   泰卦(三阳) → 阳40/阴60，雨水，生
 *   大壮(四阳) → 阳55/阴45，春分，生
 *   夬卦(五阳) → 阳70/阴30，谷雨，长
 *   乾卦(六阳) → 阳90/阴10，小满，长
 *   姤卦(一阴) → 阳85/阴15，夏至，长→收
 *   遁卦(二阴) → 阳70/阴30，大暑，收
 *   否卦(三阴) → 阳55/阴45，处暑，收
 *   观卦(四阴) → 阳35/阴65，秋分，收
 *   剥卦(五阴) → 阳20/阴80，霜降，藏
 *   坤卦(六阴) → 阳10/阴90，小雪，藏
 *
 * 其他52卦按上下卦阴阳爻数插值计算
 */

import {
  HEXAGRAMS,
  HEXAGRAM_MAP,
  type HexagramData,
} from './huangji_hexagrams.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export interface YinyangCycle {
  hexagram: string;          // 卦名
  hexagramNumber: number;    // 卦序
  yinPower: number;          // 阴气值 0-100
  yangPower: number;         // 阳气值 0-100
  balance: '阳盛' | '阴盛' | '阴阳平衡' | '阳极转阴' | '阴极转阳';
  season: string;            // 对应季节/节气
  phase: '生' | '长' | '收' | '藏';
  yangYaoCount: number;      // 阳爻数（0-6）
  yinYaoCount: number;       // 阴爻数（0-6）
  description: string;       // 阴阳消长描述
}

/** 阴阳趋势分析结果 */
export interface YinyangTrendResult {
  trend: string;             // 趋势总结
  transitions: string[];     // 阴阳转换节点
  dominantPhase: string;     // 主导阶段
  averageYang: number;       // 平均阳气值
  averageYin: number;        // 平均阴气值
}

// ═══════════════════════════════════════════
// 常量
// ═══════════════════════════════════════════

const XIANTIAN_ORDER = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'] as const;

/**
 * 八卦阴阳爻数表
 * 先天八卦的三爻（从上到下）：
 *   乾(☰): 阳阳阳 = 3阳0阴
 *   兑(☱): 阴阳阳 = 2阳1阴
 *   离(☲): 阳阴阳 = 2阳1阴
 *   震(☳): 阴阴阳 = 1阳2阴
 *   巽(☴): 阳阳阴 = 2阳1阴
 *   坎(☵): 阴阳阴 = 1阳2阴
 *   艮(☶): 阳阴阴 = 1阳2阴
 *   坤(☷): 阴阴阴 = 0阳3阴
 */
const TRIGRAM_YANG_COUNT: Record<string, number> = {
  '乾': 3, '兑': 2, '离': 2, '震': 1,
  '巽': 2, '坎': 1, '艮': 1, '坤': 0,
};

/** 十二消息卦固定阴阳值 */
interface XiaoxiData {
  yangPower: number;
  yinPower: number;
  season: string;
  phase: '生' | '长' | '收' | '藏';
  balance: YinyangCycle['balance'];
  description: string;
}

const XIAOXI_FIXED: Record<string, XiaoxiData> = {
  '复':   { yangPower: 10, yinPower: 90, season: '冬至', phase: '藏', balance: '阴极转阳', description: '一阳初生于下，阴极而阳生，冬至一阳来复。万物蛰伏之中孕育生机，阴气至极而阳气始萌。' },
  '临':   { yangPower: 25, yinPower: 75, season: '大寒', phase: '藏', balance: '阴盛',     description: '二阳浸长，阳气渐生而阴气尚盛。大寒时节，虽寒意犹浓，阳气已暗中滋长。' },
  '泰':   { yangPower: 40, yinPower: 60, season: '雨水', phase: '生', balance: '阴阳平衡', description: '三阳开泰，天地交泰。阴阳各半而交通，雨水润泽万物，春回大地之象。' },
  '大壮': { yangPower: 55, yinPower: 45, season: '春分', phase: '生', balance: '阳盛',     description: '四阳盛壮，阳气过阴。春分后阳长阴消，万物蓬勃生长，生机盎然。' },
  '夬':   { yangPower: 70, yinPower: 30, season: '谷雨', phase: '长', balance: '阳盛',     description: '五阳决阴，阳气鼎盛。谷雨时节，雨生百谷，万物茂盛，阳气将极。' },
  '乾':   { yangPower: 90, yinPower: 10, season: '小满', phase: '长', balance: '阳极转阴', description: '六阳纯乾，阳气至极。小满时节，物至极盛，阳极而阴生，盛极必衰之理。' },
  '姤':   { yangPower: 85, yinPower: 15, season: '夏至', phase: '长', balance: '阳极转阴', description: '一阴初生于下，阳极而阴生。夏至一阴来姤，阳气虽盛而阴已萌动，长极转收之兆。' },
  '遁':   { yangPower: 70, yinPower: 30, season: '大暑', phase: '收', balance: '阳盛',     description: '二阴浸长，阳气渐退。大暑虽热极，阴气已暗中滋长，阳退阴进之势。' },
  '否':   { yangPower: 55, yinPower: 45, season: '处暑', phase: '收', balance: '阴阳平衡', description: '三阴成否，天地不交。阴阳各半而不通，处暑后暑气渐消，万物收敛。' },
  '观':   { yangPower: 35, yinPower: 65, season: '秋分', phase: '收', balance: '阴盛',     description: '四阴观仰，阴盛阳衰。秋分后阴长阳消，万物肃杀收敛，寒意渐生。' },
  '剥':   { yangPower: 20, yinPower: 80, season: '霜降', phase: '藏', balance: '阴盛',     description: '五阴剥阳，阳气将尽。霜降时节，万物凋零，仅存一阳，剥落衰败之极。' },
  '坤':   { yangPower: 10, yinPower: 90, season: '小雪', phase: '藏', balance: '阴极转阳', description: '六阴纯坤，阴气至极。小雪时节，万物蛰伏，阴极而阳将复，否极泰来之兆。' },
};

/** 按阳爻数（0-6）插值的非消息卦参数 */
interface YangCountParams {
  yangBase: number;   // 阳气基准值
  yinBase: number;    // 阴气基准值
  season: string;     // 对应季节
  phase: '生' | '长' | '收' | '藏';
}

/**
 * 阳爻数→阴阳参数映射（用于非消息卦的插值）
 * 遵循邵雍阴阳消长曲线：
 *   0阳 = 纯阴极 → 对应坤卦附近
 *   1阳 = 一阳初生 → 对应复卦附近
 *   2阳 = 阳气渐长 → 对应临卦附近
 *   3阳 = 阴阳均衡 → 对应泰/否之间
 *   4阳 = 阳气偏盛 → 对应大壮附近
 *   5阳 = 阳气鼎盛 → 对应夬卦附近
 *   6阳 = 纯阳至极 → 对应乾卦附近
 */
const YANG_COUNT_PARAMS: Record<number, YangCountParams> = {
  0: { yangBase: 8,  yinBase: 92, season: '冬',   phase: '藏' },
  1: { yangBase: 20, yinBase: 80, season: '冬末', phase: '藏' },
  2: { yangBase: 35, yinBase: 65, season: '春初', phase: '生' },
  3: { yangBase: 50, yinBase: 50, season: '春秋', phase: '生' },
  4: { yangBase: 62, yinBase: 38, season: '春末', phase: '长' },
  5: { yangBase: 78, yinBase: 22, season: '夏初', phase: '长' },
  6: { yangBase: 92, yinBase: 8,  season: '夏',   phase: '长' },
};

// ═══════════════════════════════════════════
// 核心算法
// ═══════════════════════════════════════════

/**
 * 计算卦的阳爻数
 * @param hex 卦数据
 * @returns 阳爻数（0-6）
 */
function countYangYao(hex: HexagramData): number {
  // B3975：卦名不在八卦阳爻数表 ⇒ 显式报错（旧写法兜 1：未知卦会被当成「阳爻各 1 条」再判阴阳盛衰）
  const upperYang = TRIGRAM_YANG_COUNT[hex.upperTrigram];
  const lowerYang = TRIGRAM_YANG_COUNT[hex.lowerTrigram];
  if (upperYang === undefined || lowerYang === undefined) {
    throw new Error(`阳爻数计算失败：上卦「${hex.upperTrigram}」/下卦「${hex.lowerTrigram}」不在八卦阳爻数表内`);
  }
  return upperYang + lowerYang;
}

/**
 * 判定阴阳平衡状态
 */
function determineBalance(yangPower: number, yinPower: number): YinyangCycle['balance'] {
  const diff = yangPower - yinPower;
  if (Math.abs(diff) <= 8) return '阴阳平衡';
  if (yangPower >= 85) return '阳极转阴';
  if (yinPower >= 85) return '阴极转阳';
  if (yangPower > yinPower) return '阳盛';
  return '阴盛';
}

/**
 * 根据上下卦位置微调阴阳值
 * 上卦偏阳位（天位），下卦偏阴位（地位）
 * 上卦阳多则阳更盛，下卦阳多则阳根基厚
 */
function calcPositionalModifier(hex: HexagramData): { yangMod: number; yinMod: number } {
  // B3975：同上 —— 缺表即报错（位置微调是 ±7 的量级，不是可以“当 1”的东西）
  const upperYang = TRIGRAM_YANG_COUNT[hex.upperTrigram];
  const lowerYang = TRIGRAM_YANG_COUNT[hex.lowerTrigram];
  if (upperYang === undefined || lowerYang === undefined) {
    throw new Error(`阴阳位势计算失败：上卦「${hex.upperTrigram}」/下卦「${hex.lowerTrigram}」不在八卦阳爻数表内`);
  }

  // 上卦阳多 → 阳气上浮（表面阳盛），+yangMod
  // 下卦阳多 → 阳气下沉（根基阳厚），+yinMod（阴中藏阳）
  const yangMod = Math.round((upperYang - lowerYang) * 2.5); // ±7
  const yinMod = -yangMod;

  return { yangMod, yinMod };
}

/**
 * 判定节气/季节（非消息卦用通用季节）
 */
function refineSeasonForPosition(
  baseSeason: string,
  upperTrigram: string,
  lowerTrigram: string,
): string {
  // 上下卦方位参考
  const dirMap: Record<string, string> = {
    '乾': '西北', '兑': '正西', '离': '正南', '震': '正东',
    '巽': '东南', '坎': '正北', '艮': '东北', '坤': '西南',
  };

  // B3922：卦名查不到 ⇒ 空串（旧写法落"中"，那是把"中心"当方位用；空串会走下方的 baseSeason 兜底，
  // 语义是"该卦不参与方位判季"，而不是"它在中央"）
  const upperDir = dirMap[upperTrigram] ?? '';
  const lowerDir = dirMap[lowerTrigram] ?? '';

  // 方位关联季节
  const dirSeason: Record<string, string> = {
    '正东': '春', '东南': '春夏', '正南': '夏', '西南': '夏秋',
    '正西': '秋', '西北': '秋冬', '正北': '冬', '东北': '冬春',
  };

  const s1 = dirSeason[upperDir] ?? baseSeason;
  const s2 = dirSeason[lowerDir] ?? baseSeason;

  if (s1 === s2) return s1;
  return `${s1}交${s2}`;
}

/**
 * 生成非消息卦的阴阳消长描述
 */
function buildNonXiaoxiDescription(
  hex: HexagramData,
  yangCount: number,
  yinCount: number,
  yangPower: number,
  yinPower: number,
  balance: YinyangCycle['balance'],
  season: string,
  phase: string,
): string {
  const balanceText: Record<string, string> = {
    '阳盛': '阳气盛于阴，刚健有力，宜积极进取。',
    '阴盛': '阴气盛于阳，柔顺含藏，宜守势待时。',
    '阴阳平衡': '阴阳均势，刚柔并济，宜中庸守正。',
    '阳极转阴': '阳气至极将转，盛极必衰，宜适可而止。',
    '阴极转阳': '阴气至极将转，否极泰来，宜蓄势待发。',
  };

  return `「${hex.name}」卦含${yangCount}阳爻${yinCount}阴爻，` +
    `阳气${yangPower}分、阴气${yinPower}分，${balance}之象。` +
    `应于${season}，属${phase}之阶段。` +
    `${balanceText[balance] || ''}`;
}

// ═══════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════

/**
 * 获取任意卦的阴阳消长周期数据
 *
 * @param hexagramName 卦名
 * @returns YinyangCycle 阴阳消长数据
 */
export function getYinyangCycle(hexagramName: string): YinyangCycle {
  const hex = HEXAGRAM_MAP[hexagramName];
  if (!hex) {
    // 找不到卦名时返回默认值
    return {
      hexagram: hexagramName,
      hexagramNumber: 0,
      yinPower: 50,
      yangPower: 50,
      balance: '阴阳平衡',
      season: '不详',
      phase: '生',
      yangYaoCount: 3,
      yinYaoCount: 3,
      description: `未找到卦「${hexagramName}」的数据。`,
    };
  }

  // 检查是否为十二消息卦
  const xiaoxiData = XIAOXI_FIXED[hex.name];
  if (xiaoxiData) {
    const yangCount = countYangYao(hex);
    return {
      hexagram: hex.name,
      hexagramNumber: hex.number,
      yinPower: xiaoxiData.yinPower,
      yangPower: xiaoxiData.yangPower,
      balance: xiaoxiData.balance,
      season: xiaoxiData.season,
      phase: xiaoxiData.phase,
      yangYaoCount: yangCount,
      yinYaoCount: 6 - yangCount,
      description: xiaoxiData.description,
    };
  }

  // 非消息卦：按阳爻数插值 + 上下卦位置微调
  const yangCount = countYangYao(hex);
  const yinCount = 6 - yangCount;
  const params = YANG_COUNT_PARAMS[yangCount] || YANG_COUNT_PARAMS[3];

  // 位置微调
  const { yangMod, yinMod } = calcPositionalModifier(hex);

  // 计算最终阴阳值
  let yangPower = Math.max(0, Math.min(100, params.yangBase + yangMod));
  let yinPower = Math.max(0, Math.min(100, params.yinBase + yinMod));

  // 确保阴阳和约等于100（允许小幅偏差，保持自然感）
  const total = yangPower + yinPower;
  if (total !== 100) {
    const ratio = 100 / total;
    yangPower = Math.round(yangPower * ratio);
    yinPower = 100 - yangPower;
  }

  const balance = determineBalance(yangPower, yinPower);
  const season = refineSeasonForPosition(params.season, hex.upperTrigram, hex.lowerTrigram);
  const phase = params.phase;

  const description = buildNonXiaoxiDescription(
    hex, yangCount, yinCount, yangPower, yinPower, balance, season, phase,
  );

  return {
    hexagram: hex.name,
    hexagramNumber: hex.number,
    yinPower,
    yangPower,
    balance,
    season,
    phase,
    yangYaoCount: yangCount,
    yinYaoCount: yinCount,
    description,
  };
}

/**
 * 分析一组卦的阴阳消长趋势
 *
 * @param hexagrams 卦名数组（按时序排列）
 * @returns 趋势分析文字
 */
export function analyzeYinyangTrend(hexagrams: string[]): string {
  if (hexagrams.length === 0) return '无卦象数据可供分析。';

  const cycles = hexagrams.map(name => getYinyangCycle(name));
  const avgYang = Math.round(cycles.reduce((s, c) => s + c.yangPower, 0) / cycles.length);
  const avgYin = 100 - avgYang;

  const lines: string[] = [];
  lines.push(`═══ 阴阳消长趋势分析（${cycles.length}卦） ═══`);
  lines.push(`平均阳气：${avgYang}分 | 平均阴气：${avgYin}分`);

  // 判定整体阴阳态势
  if (avgYang >= 65) {
    lines.push('整体态势：阳气偏盛，刚健有力，运势偏向积极进取。');
  } else if (avgYang >= 45) {
    lines.push('整体态势：阴阳相对均衡，刚柔并济，运势平稳中庸。');
  } else {
    lines.push('整体态势：阴气偏盛，柔顺含藏，运势偏向守势蓄积。');
  }

  // 找出阴阳转换节点
  const transitions: string[] = [];
  for (let i = 1; i < cycles.length; i++) {
    const prev = cycles[i - 1];
    const curr = cycles[i];
    const yangDiff = curr.yangPower - prev.yangPower;

    if (Math.abs(yangDiff) >= 20) {
      const direction = yangDiff > 0 ? '阳长阴消' : '阴长阳消';
      transitions.push(
        `「${prev.hexagram}」→「${curr.hexagram}」：${direction}剧变` +
        `（阳气${prev.yangPower}→${curr.yangPower}，变化${yangDiff > 0 ? '+' : ''}${yangDiff}分）`,
      );
    }

    // 检测极端转换
    if (prev.balance === '阳极转阴' && curr.yangPower < prev.yangPower) {
      transitions.push(`在「${prev.hexagram}」处阳极转阴，阳气由盛转衰。`);
    }
    if (prev.balance === '阴极转阳' && curr.yangPower > prev.yangPower) {
      transitions.push(`在「${prev.hexagram}」处阴极转阳，阳气由衰转盛。`);
    }
  }

  if (transitions.length > 0) {
    lines.push(`\n阴阳转换节点（${transitions.length}处）：`);
    for (const t of transitions) {
      lines.push(`  · ${t}`);
    }
  } else {
    lines.push('\n阴阳转换平稳，无剧烈变化节点。');
  }

  // 阶段分布统计
  const phaseCounts: Record<string, number> = { '生': 0, '长': 0, '收': 0, '藏': 0 };
  for (const c of cycles) {
    phaseCounts[c.phase] = (phaseCounts[c.phase] || 0) + 1;
  }
  const dominantPhase = Object.entries(phaseCounts).sort((a, b) => b[1] - a[1])[0];
  lines.push(`\n阶段分布：生${phaseCounts['生']}卦 · 长${phaseCounts['长']}卦 · 收${phaseCounts['收']}卦 · 藏${phaseCounts['藏']}卦`);
  lines.push(`主导阶段：「${dominantPhase[0]}」（${dominantPhase[1]}卦）`);

  return lines.join('\n');
}

/**
 * 批量获取所有64卦的阴阳消长数据
 * @returns 64卦完整阴阳周期
 */
export function getAllYinyangCycles(): YinyangCycle[] {
  return HEXAGRAMS.map(hex => getYinyangCycle(hex.name));
}

/**
 * 获取指定卦的阴阳消长详细分析（含建议）
 */
export function getYinyangAnalysis(hexagramName: string): YinyangCycle & {
  advice: string;
  healthNote: string;
  timingAdvice: string;
} {
  const cycle = getYinyangCycle(hexagramName);

  // 根据阴阳状态给出建议
  let advice: string;
  let healthNote: string;
  let timingAdvice: string;

  if (cycle.balance === '阳盛') {
    advice = '阳气旺盛，宜积极进取、开拓事业，但需防过刚则折，刚中宜含柔。';
    healthNote = '阳气偏旺，注意防上火、肝火旺盛，宜清淡饮食、静心养神。';
    timingAdvice = '适合在上午（阳气升发时）处理重要事务，下午宜收敛。';
  } else if (cycle.balance === '阴盛') {
    advice = '阴气旺盛，宜守势蓄积、修身养性，不宜冒进，静待阳生之时。';
    healthNote = '阴气偏旺，注意防寒保暖、脾胃养护，宜温补饮食。';
    timingAdvice = '适合在午时（阳气最盛时）处理重要事务，早晚宜静养。';
  } else if (cycle.balance === '阴阳平衡') {
    advice = '阴阳均衡，宜中庸守正、刚柔并济，诸事皆可从容应对。';
    healthNote = '阴阳调和，身心平衡，宜保持规律作息、适度运动。';
    timingAdvice = '全天运势均衡，任何时段皆宜行事，顺应自然节奏即可。';
  } else if (cycle.balance === '阳极转阴') {
    advice = '阳极将转阴，盛极必衰之象。宜适可而止、功成身退，防过亢有悔。';
    healthNote = '阳极转阴之际，注意心脑血管养护，防过劳伤身。';
    timingAdvice = '宜在盛势尚存时果断收尾，不宜拖延至阴气渐长之时。';
  } else {
    // 阴极转阳
    advice = '阴极将转阳，否极泰来之象。宜蓄势待发、积极准备迎接转机。';
    healthNote = '阴极转阳之际，注意养精蓄锐、补充元气，为阳气回升做准备。';
    timingAdvice = '黎明前的黑暗，宜耐心等待，待阳气回升后果断行动。';
  }

  return {
    ...cycle,
    advice,
    healthNote,
    timingAdvice,
  };
}

/**
 * 比较两卦之间的阴阳消长变化
 */
export function compareYinyangCycles(hexA: string, hexB: string): {
  cycleA: YinyangCycle;
  cycleB: YinyangCycle;
  yangDiff: number;
  yinDiff: number;
  trend: string;
} {
  const cycleA = getYinyangCycle(hexA);
  const cycleB = getYinyangCycle(hexB);

  const yangDiff = cycleB.yangPower - cycleA.yangPower;
  const yinDiff = cycleB.yinPower - cycleA.yinPower;

  let trend: string;
  if (yangDiff > 15) {
    trend = `由「${hexA}」到「${hexB}」阳气显著增长（+${yangDiff}），阴消阳长之势。`;
  } else if (yangDiff < -15) {
    trend = `由「${hexA}」到「${hexB}」阳气显著衰退（${yangDiff}），阳消阴长之势。`;
  } else if (Math.abs(yangDiff) <= 5) {
    trend = `由「${hexA}」到「${hexB}」阴阳变化微小，气运平稳过渡。`;
  } else {
    trend = `由「${hexA}」到「${hexB}」阳气小幅${yangDiff > 0 ? '增长' : '衰退'}（${yangDiff > 0 ? '+' : ''}${yangDiff}），渐变之势。`;
  }

  return { cycleA, cycleB, yangDiff, yinDiff, trend };
}
