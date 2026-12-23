/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 六甲空亡系统 (Bazi Kongwang — Six Jia Emptiness Engine)
 *
 * 六甲空亡查法：
 *   以日柱干支确定所属旬首，旬内十干配十支，余下二支即为空亡。
 *   甲子旬 → 空亡 戌亥   甲戌旬 → 空亡 申酉
 *   甲申旬 → 空亡 午未   甲午旬 → 空亡 辰巳
 *   甲辰旬 → 空亡 寅卯   甲寅旬 → 空亡 子丑
 *
 * 空亡对格局的影响：
 *   - 用神落空亡 → 力量减半
 *   - 忌神落空亡 → 凶力减弱
 *   - 年柱空亡 → 祖业无靠
 *   - 月柱空亡 → 兄弟缘薄
 *   - 日柱空亡 → 婚姻不顺（日柱本身不空，此处指日支所藏十神空亡）
 *   - 时柱空亡 → 子女缘薄
 *
 * 解救空亡：
 *   - 大运/流年地支与空亡支六合 → 合可解空
 *   - 大运/流年地支与空亡支六冲 → 冲可激起（部分派别）
 *   - 大运/流年天干透出空亡支所藏主气 → 透出解空
 */

import {
  type BaziChart,
  type PillarData,
  getTenGod,
  ZHI_CANG_GAN,
  getGanzhiEmpty,
} from './bazi_engine.ts';
import { TIANGAN, BRANCHES as DIZHI, CLASH_MAP } from '../constants.ts';
import { FIVE_ELEMENTS } from './ganzhi.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

/** 空亡影响条目 */
export interface KongwangEffect {
  pillar: string;           // 年/月/日/时
  element: string;          // 落空的藏干或十神
  impact: string;           // 影响描述
  severity: 'high' | 'medium' | 'low';
  mitigation?: string;      // 解救方法（逢合/逢冲可解）
}

/** 各柱是否落空亡 */
export interface PillarKongwang {
  year: boolean;
  month: boolean;
  day: boolean;
  hour: boolean;
}

/** 空亡计算总结果 */
export interface KongwangResult {
  xunName: string;             // 所属旬名（如"甲子旬"）
  kongwangBranches: string[];  // 空亡地支（固定2个）
  pillarKongwang: PillarKongwang;
  effects: KongwangEffect[];   // 空亡影响列表
}

/** 解救状态 */
export interface KongwangResolution {
  resolved: boolean;
  method: string;        // 解救方式描述
  resolvedBranches: string[];  // 被解救的空亡支
  remainingBranches: string[]; // 仍空亡的支
}

// ═══════════════════════════════════════════
// 基础数据表
// ═══════════════════════════════════════════

/** 六甲旬首 → 空亡地支（B1871 起为全引擎单源表：piancai_lun/yangren_lun 均自此 import） */
export const XUN_KONGWANG: Record<string, string[]> = {
  '甲子': ['戌', '亥'],
  '甲戌': ['申', '酉'],
  '甲申': ['午', '未'],
  '甲午': ['辰', '巳'],
  '甲辰': ['寅', '卯'],
  '甲寅': ['子', '丑'],
};

/** 六十甲子序（单源：B1871 自 bazi_yangren_lun B1863 别名链收敛） */
export const JIAZI60_KW =
  '甲子乙丑丙寅丁卯戊辰己巳庚午辛未壬申癸酉甲戌乙亥丙子丁丑戊寅己卯庚辰辛巳壬午癸未甲申乙酉丙戌丁亥戊子己丑庚寅辛卯壬辰癸巳甲午乙未丙申丁酉戊戌己亥庚子辛丑壬寅癸卯甲辰乙巳丙午丁未戊申己酉庚戌辛亥壬子癸丑甲寅乙卯丙辰丁巳戊午己未庚申辛酉壬戌癸亥';

/**
 * B1871 旬空单源派生：六十甲子序号（0-59）→ 旬空双支。
 * 与 getGanzhiEmpty 同式（旬首地支序+10/+11），供以 idx 检索的消费点
 * （bazi_yangren_lun 禄忌线/建禄煞并论）替代本地复制表。
 */
export function kongwangOfIdx60(idx60: number): [string, string] {
  if (idx60 < 0 || idx60 > 59) return ['', ''];
  const gIdx = idx60 % 10;
  const zIdx = idx60 % 12;
  const headZhi = (zIdx - gIdx + 12) % 12;
  return [DIZHI[(headZhi + 10) % 12], DIZHI[(headZhi + 11) % 12]];
}

/** 地支六合：合可解空（B737 收敛单源 constants.ts，B640/B716 延伸） */
import { LIU_HE as LIUHE_MAP } from '../constants.ts';

/** 四柱名称映射 */
const PILLAR_NAMES: Record<string, string> = {
  year: '年柱',
  month: '月柱',
  day: '日柱',
  hour: '时柱',
};

/** 各柱空亡传统断语 */
const PILLAR_KONGWANG_MEANING: Record<string, string> = {
  year: '年柱空亡：祖业无靠，早年离家，与祖上缘薄',
  month: '月柱空亡：兄弟缘薄，手足无助，青年运蹇',
  day: '日柱空亡：夫妻缘薄，婚姻多波折，中年孤独',
  hour: '时柱空亡：子女缘薄，晚年孤寂，子息艰难',
};

// ═══════════════════════════════════════════
// 核心函数
// ═══════════════════════════════════════════

/**
 * 确定日柱所属旬名
 * 方法：日干在十天干中的序号与日支在十二地支中的序号，
 * 推算旬首（甲X），即找到该旬起始的甲+地支组合。
 */
export function getXunName(dayGan: string, dayZhi: string): string {
  const gIdx = TIANGAN.indexOf(dayGan);
  const zIdx = DIZHI.indexOf(dayZhi);
  if (gIdx === -1 || zIdx === -1) return '';
  // 旬首地支 = (日支序号 - 日干序号 + 12) % 12
  const xunZhiIdx = (zIdx - gIdx + 12) % 12;
  return '甲' + DIZHI[xunZhiIdx];
}

/**
 * 计算空亡
 * @param chart BaziChart 排盘数据
 * @param xiElements 喜用神五行（可选，用于判断用神/忌神落空亡）
 * @param jiElements 忌神五行（可选）
 * @returns KongwangResult
 */
export function calculateKongwang(
  chart: BaziChart,
  xiElements: string[] = [],
  jiElements: string[] = []
): KongwangResult {
  const dayGan = chart.day.gan;
  const dayZhi = chart.day.zhi;

  // 1. 确定所属旬
  const xunName = getXunName(dayGan, dayZhi);

  // 2. 取空亡地支
  const kongwangBranches = getGanzhiEmpty(dayGan, dayZhi);

  // 3. 判定各柱是否落空亡
  const pillarKongwang: PillarKongwang = {
    year: kongwangBranches.includes(chart.year.zhi),
    month: kongwangBranches.includes(chart.month.zhi),
    day: false,  // 日柱地支本身不可能空亡（日柱决定空亡）
    hour: kongwangBranches.includes(chart.hour.zhi),
  };

  // 4. 生成影响列表
  const effects: KongwangEffect[] = [];
  const pillarKeys: Array<'year' | 'month' | 'day' | 'hour'> = ['year', 'month', 'day', 'hour'];

  for (const key of pillarKeys) {
    if (!pillarKongwang[key]) continue;
    const pillar = chart[key] as PillarData;
    const pillarName = PILLAR_NAMES[key];
    const zhi = pillar.zhi;

    // 藏干落空
    const cangs = ZHI_CANG_GAN[zhi] || [];
    const cangDescs = cangs.map(cg => {
      const god = getTenGod(dayGan, cg);
      return `${cg}(${god})`;
    });

    // 基础影响
    const baseImpact = PILLAR_KONGWANG_MEANING[key] || `${pillarName}空亡`;

    // 十神落空加重描述
    const tenGodEffects: string[] = [];
    for (const cg of cangs) {
      const god = getTenGod(dayGan, cg);
      const cgElement = FIVE_ELEMENTS[cg as keyof typeof FIVE_ELEMENTS] || '';

      // 用神落空
      if (xiElements.includes(cgElement)) {
        tenGodEffects.push(`${god}(${cg})为用神落空亡，力量减半，${pillarName}所主之事难成`);
      }
      // 忌神落空
      if (jiElements.includes(cgElement)) {
        tenGodEffects.push(`${god}(${cg})为忌神落空亡，凶力减弱，${pillarName}所主之凶减轻`);
      }
    }

    // 严重度判定
    let severity: 'high' | 'medium' | 'low' = 'medium';
    if (key === 'year' || key === 'hour') severity = 'medium';
    if (key === 'month') severity = 'high'; // 月柱空亡影响提纲
    // 用神落空加重
    if (tenGodEffects.some(e => e.includes('用神'))) severity = 'high';
    // 忌神落空减轻
    if (tenGodEffects.length > 0 && tenGodEffects.every(e => e.includes('忌神'))) severity = 'low';

    // 解救提示
    const heBranch = LIUHE_MAP[zhi];
    const chongBranch = CLASH_MAP[zhi];
    const mitigationParts: string[] = [];
    if (heBranch) mitigationParts.push(`逢${heBranch}（六合）可解空`);
    if (chongBranch) mitigationParts.push(`逢${chongBranch}（六冲）可激起`);

    effects.push({
      pillar: key,
      element: cangDescs.join('、') || zhi,
      impact: tenGodEffects.length > 0
        ? `${baseImpact}；${tenGodEffects.join('；')}`
        : baseImpact,
      severity,
      mitigation: mitigationParts.length > 0 ? mitigationParts.join('；') : undefined,
    });
  }

  return {
    xunName: xunName + '旬',
    kongwangBranches,
    pillarKongwang,
    effects,
  };
}

/**
 * 计算空亡对评分的修正系数
 * 用于 bazi_scoring.ts 整合
 * - 用神落空亡：合冲刑害分 × 0.5（力量减半）
 * - 忌神落空亡：凶分 × 0.5（凶力减弱，即扣分减半）
 * - 无空亡：返回 1.0
 *
 * @param kongwangResult 空亡计算结果
 * @param xiElements 喜用神五行
 * @param jiElements 忌神五行
 * @returns 修正系数 (0.5 ~ 1.0)
 */
export function getKongwangScoreModifier(
  kongwangResult: KongwangResult,
  xiElements: string[],
  jiElements: string[]
): { yongshenModifier: number; jishenModifier: number } {
  let yongshenKongwang = false;
  let jishenKongwang = false;

  for (const effect of kongwangResult.effects) {
    if (effect.impact.includes('用神落空亡')) {
      yongshenKongwang = true;
    }
    if (effect.impact.includes('忌神落空亡')) {
      jishenKongwang = true;
    }
  }

  return {
    yongshenModifier: yongshenKongwang ? 0.5 : 1.0,
    jishenModifier: jishenKongwang ? 0.5 : 1.0,
  };
}

