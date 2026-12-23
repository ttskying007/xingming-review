/**
 * 八卦派风水引擎
 *
 * 纯八卦理气：
 * - 坐山八卦属性
 * - 朝向八卦属性
 * - 坐向八卦体用关系（先天八卦为体、后天八卦为用）
 * - 八卦方位吉凶（生气/天医/延年/伏位为吉）
 * - 八卦五行生克
 *
 * 注意：本模块为算法化实现，基于通行八卦理气框架编码。
 * sourceVerification: 'modern_composition'
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';

// ===== 八卦基础 =====

/** 后天八卦（方位序：坎/坤/震/巽/中/乾/兑/艮/离 → 1-9洛书数） */
const HOUTIAN_GUA = ['坎', '坤', '震', '巽', '', '乾', '兑', '艮', '离'] as const;

/** 先天八卦数（乾1兑2离3震4巽5坎6艮7坤8） */
const XIANTIAN_NUM: Record<string, number> = {
  '乾': 1, '兑': 2, '离': 3, '震': 4, '巽': 5, '坎': 6, '艮': 7, '坤': 8,
};

/** 八卦五行 */
const GUA_WUXING: Record<string, string> = {
  '乾': '金', '兑': '金', '离': '火', '震': '木',
  '巽': '木', '坎': '水', '艮': '土', '坤': '土',
};

/** 二十四山 → 八卦（后天） */
/**
 * B3878：**24 山 → 八卦改为从 `constants.ts` 再导出**（真源已上移，用于打断 chunk 环）。
 * 对外接口不变（`import { MOUNTAIN_TO_GUA } from './bagua'` 仍可用），但**新增消费方请直接从 `../constants` 引**，
 * 否则又会把 `fengshui-light` 拉向 `engine-fengshui`。
 */
import { MOUNTAIN_TO_GUA } from '../constants';
export { MOUNTAIN_TO_GUA };


// ===== 八宅游星（八卦派借用） =====

/** 游星表：以坐山卦为伏位，按后天八卦序推算其余七星 */
const YOUXING_ORDER = ['伏位', '生气', '天医', '延年', '绝命', '五鬼', '六煞', '祸害'] as const;

/** 游星吉凶 */
const YOUXING_LUCK: Record<string, 'auspicious' | 'inauspicious' | 'neutral'> = {
  '生气': 'auspicious', '天医': 'auspicious', '延年': 'auspicious', '伏位': 'neutral',
  '绝命': 'inauspicious', '五鬼': 'inauspicious', '六煞': 'inauspicious', '祸害': 'inauspicious',
};

/** 后天八卦宫位序（坎1坤2震3巽4中5乾6兑7艮8离9） */
const HOUTIAN_PALACE: Record<string, number> = {
  '坎': 1, '坤': 2, '震': 3, '巽': 4, '乾': 6, '兑': 7, '艮': 8, '离': 9,
};

/** 由坐山卦推算八宫游星（简化大游年法） */
function computeYouxing(sittingGua: string): Record<string, string> {
  // 大游年歌诀（八宅派通行版本）
  // 以坐山卦为伏位，其余7卦按变化爻数分配游星
  const guaList = ['坎', '坤', '震', '巽', '乾', '兑', '艮', '离'];
  const sitIdx = guaList.indexOf(sittingGua);
  if (sitIdx < 0) return {};

  // 大游年变化规则（基于卦爻变化数）
  // 0爻变=伏位, 1爻变(下)=生气, 2爻变(中)=天医, 3爻变=延年,
  // 1爻变(上)=绝命, 2爻变(上下)=五鬼, 1爻变(中)=六煞, 2爻变(中下)=祸害
  const guaBinary: Record<string, [number, number, number]> = {
    '坎': [0, 1, 0], '坤': [0, 0, 0], '震': [0, 0, 1], '巽': [1, 1, 0],
    '乾': [1, 1, 1], '兑': [1, 1, 0], '艮': [1, 0, 0], '离': [1, 0, 1],
  };

  // 修正：使用通行大游年歌诀（B502 逐字对拍《入地眼》游星歌修譲：原坤/震/巽/乾/兑/艮/离七行
  // 卦序错位，致巽乾=绝命等吉凶反断；修正后 28 对卦际星名对称不变量全成立）
  // 星序固定 ['伏位','生气','天医','延年','绝命','五鬼','六煞','祸害']，下列为各宅卦对应卦序
  const DAYOU_NIAN: Record<string, string[]> = {
    '坎': ['坎', '巽', '震', '离', '坤', '艮', '乾', '兑'],
    '坤': ['坤', '艮', '兑', '乾', '坎', '巽', '离', '震'],
    '震': ['震', '离', '坎', '巽', '兑', '乾', '艮', '坤'],
    '巽': ['巽', '坎', '离', '震', '艮', '坤', '兑', '乾'],
    '乾': ['乾', '兑', '艮', '坤', '离', '震', '坎', '巽'],
    '兑': ['兑', '乾', '坤', '艮', '震', '离', '巽', '坎'],
    '艮': ['艮', '坤', '乾', '兑', '巽', '坎', '震', '离'],
    '离': ['离', '震', '巽', '坎', '乾', '兑', '坤', '艮'],
  };

  const order = DAYOU_NIAN[sittingGua] || guaList;
  const result: Record<string, string> = {};
  for (let i = 0; i < order.length && i < YOUXING_ORDER.length; i++) {
    result[order[i]] = YOUXING_ORDER[i];
  }
  return result;
}

// ===== 五行生克 =====

const WUXING_SHENG: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
const WUXING_KE: Record<string, string> = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

function wuxingRelation(a: string, b: string): string {
  if (a === b) return '比和';
  if (WUXING_SHENG[a] === b) return '生出';
  if (WUXING_SHENG[b] === a) return '受生';
  if (WUXING_KE[a] === b) return '克出';
  if (WUXING_KE[b] === a) return '受克';
  return '无明确关系';
}

// ===== 体用关系 =====

/** 先天八卦为体、后天八卦为用：评估体用配合 */
function evaluateTiYong(sittingGua: string, facingGua: string): { score: number; notes: string[] } {
  const notes: string[] = [];
  let score = 0;

  const sitXiantian = XIANTIAN_NUM[sittingGua] || 0;
  const sitHoutian = HOUTIAN_PALACE[sittingGua] || 0;
  const facXiantian = XIANTIAN_NUM[facingGua] || 0;
  const facHoutian = HOUTIAN_PALACE[facingGua] || 0;

  // 体数（先天）与用数（后天）的关系
  const tiSum = sitXiantian + facXiantian;
  const yongSum = sitHoutian + facHoutian;

  // 先天数合十为吉
  if (tiSum === 10) {
    score += 10;
    notes.push('坐向先天数合十，体卦圆满');
  }
  // 后天数合十为吉
  if (yongSum === 10) {
    score += 8;
    notes.push('坐向后天数合十，用卦圆满');
  }

  // 五行体用
  const sitWx = GUA_WUXING[sittingGua] || '土';
  const facWx = GUA_WUXING[facingGua] || '土';
  const rel = wuxingRelation(sitWx, facWx);
  notes.push(`坐山${sittingGua}(${sitWx}) 与 朝向${facingGua}(${facWx}) 五行关系：${rel}`);
  if (rel === '比和') { score += 10; }
  else if (rel === '生出') { score += 5; }
  else if (rel === '受生') { score += 8; }
  else if (rel === '克出') { score -= 3; }
  else if (rel === '受克') { score -= 10; }

  return { score, notes };
}

// ===== 主分析 =====

function analyzeBagua(sitting: string, facing: string): {
  score: number; details: Record<string, unknown>; auspicious: string[]; inauspicious: string[]; notes: string[];
} {
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  const notes: string[] = [];
  let score = 50;

  /**
   * B3857：**非法山名不许静默变成"坎/离"**。
   *
   * 原来 `MOUNTAIN_TO_GUA[sitting] || '坎'` —— 一旦上层给的不是 24 山（例如传"北"/"180"/空串，
   * 或者改过罗盘取值口径），结果会**悄悄按坎宅算**，报告照样出、分照样打，没有任何痕迹
   * （与 B3753「降级不许写成 error 级别」同一类：**降级必须可见**）。
   * 现在：能解析就用解析值；不能解析则**保留兜底但把两次兜底都记进 notes**，
   * 并透出 `unresolvedSitting/unresolvedFacing`（面板/审计能看到"这一盘其实没解析出坐向"）。
   */
  const sittingResolved = MOUNTAIN_TO_GUA[sitting];
  const facingResolved = MOUNTAIN_TO_GUA[facing];
  const sittingGua = sittingResolved || '坎';
  const facingGua = facingResolved || '离';
  const unresolvedSitting = !sittingResolved;
  const unresolvedFacing = !facingResolved;
  if (unresolvedSitting || unresolvedFacing) {
    notes.push(
      `⚠ 坐向山名未能解析为八卦（坐「${sitting}」${unresolvedSitting ? '→ 兜底坎' : ''}` +
        `${unresolvedFacing ? `；向「${facing}」→ 兜底离` : ''}）—— 请检查传入的是否为 24 山名`,
    );
  }
  notes.push(`坐山「${sitting}」→ ${sittingGua}卦，朝向「${facing}」→ ${facingGua}卦`);

  // 游星分布
  const youxing = computeYouxing(sittingGua);
  notes.push('游星分布（大游年法）：');
  for (const [gua, star] of Object.entries(youxing)) {
    const luck = YOUXING_LUCK[star];
    notes.push(`  ${gua}宫：${star}${luck === 'auspicious' ? '（吉）' : luck === 'inauspicious' ? '（凶）' : ''}`);
    if (luck === 'auspicious') auspicious.push(`${gua}方（${star}，吉）`);
    else if (luck === 'inauspicious') inauspicious.push(`${gua}方（${star}，凶）`);
  }

  // 体用关系
  const tiyong = evaluateTiYong(sittingGua, facingGua);
  score += tiyong.score;
  notes.push(...tiyong.notes);

  // 朝向游星吉凶
  const facingStar = youxing[facingGua] || '未知';
  const facingLuck = YOUXING_LUCK[facingStar];
  if (facingLuck === 'auspicious') {
    score += 10;
    auspicious.push(`朝向${facingGua}卦为${facingStar}（吉星临门）`);
  } else if (facingLuck === 'inauspicious') {
    score -= 8;
    inauspicious.push(`朝向${facingGua}卦为${facingStar}（凶星临门）`);
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    details: {
      sittingGua, facingGua,
      // B3857：透出"坐向山名是否解析成功"（false ⇒ 上面的卦是兜底值，审计/面板可据此提示）
      unresolvedSitting,
      unresolvedFacing,
      sittingWuxing: GUA_WUXING[sittingGua],
      facingWuxing: GUA_WUXING[facingGua],
      youxing,
      tiyongRelation: wuxingRelation(GUA_WUXING[sittingGua] || '土', GUA_WUXING[facingGua] || '土'),
    },
    auspicious, inauspicious, notes,
  };
}

// ===== 插件导出 =====

export const baguaPlugin: FengshuiSchoolPlugin = {
  school: 'bagua',
  name: '八卦派',
  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    const sitting = yangInput.sitting || '子';
    const facing = yangInput.facing || '午';
    const result = analyzeBagua(sitting, facing);

    return {
      school: 'bagua',
      schoolName: '八卦派',
      score: result.score,
      details: result.details,
      auspicious: result.auspicious,
      inauspicious: result.inauspicious,
      recommendations: result.notes,
      // 八卦派为通行框架算法化实现
      sourceVerification: 'modern_composition',
    };
  },
};
