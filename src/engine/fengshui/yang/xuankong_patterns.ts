/**
 * 玄空飞星格局补全（E2.1）
 *
 * 在 xuankong.ts 已有四大格局（旺山旺向/上山下水/双星到坐/到向）
 * 基础上，补全：
 * - 全盘合十（逐宫山星+向星=10，另检山运/向运合十变体）
 * - 伏吟/反吟（山/向星盘 vs 运盘逐宫相同或相加=10）
 * - 父母三般卦（逐宫山/向/运星同属 147/258/369 一组）
 *
 * 并提供特征标记汇集函数 collectXuankongFeatures：
 * 将格局判定结果映射为 pattern_dsddx / pattern_ssxs / pattern_sxhz /
 * pattern_sxhx / pattern_heshi / pattern_fuyin / pattern_fanyin，
 * 逐宫产出 combo_ms{m}_xs{x} 组合标记 → 注入
 * PassageRuleContext.yangFeatures 后自动接通 genXuankongMethod
 * 条文库的 feature_match 规则评分（零改动条文库）。
 */

import type { FlyingStarChart } from '../types';

// ═══════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════

/** 合十格局检测结果 */
export interface HeShiResult {
  /** 全盘山向合十（逐宫山星+向星=10） */
  shanXiangHeShi: boolean;
  /** 全盘山运合十（逐宫山星+运星=10） */
  shanYunHeShi: boolean;
  /** 全盘向运合十（逐宫向星+运星=10） */
  xiangYunHeShi: boolean;
  /** 合十宫数（山向合十的宫位数，9=全盘） */
  heShiPalaceCount: number;
  description: string;
}

/** 伏吟/反吟检测结果 */
export interface FuyinFanyinResult {
  /** 山星盘伏吟（与运盘逐宫全同） */
  mountainFuyin: boolean;
  /** 向星盘伏吟 */
  facingFuyin: boolean;
  /** 山星盘反吟（与运盘逐宫相加=10） */
  mountainFanyin: boolean;
  /** 向星盘反吟 */
  facingFanyin: boolean;
  description: string;
}

/** 三般卦检测结果 */
export interface SanBanGuaResult {
  /** 父母三般卦（逐宫山/向/运星同属 147/258/369 一组） */
  isSanBanGua: boolean;
  /** 连珠三般卦（逐宫山/向/运星为连续三数，如 123/234） */
  isLianZhu: boolean;
  description: string;
}

/** 扩展格局聚合结果 */
export interface ExtendedPatternsResult {
  heShi: HeShiResult;
  fuyinFanyin: FuyinFanyinResult;
  sanBanGua: SanBanGuaResult;
  /** 格局断语（有格局时非空） */
  notes: string[];
}

/** 四大格局判定结果（与 xuankong.ts checkFourPatterns 同构） */
export interface FourPatternsResult {
  wangShanWangXiang: boolean;
  shangShanXiaShui: boolean;
  shuangXingDaoZuo: boolean;
  shuangXingDaoXiang: boolean;
}

// ═══════════════════════════════════════════
// 格局检测
// ═══════════════════════════════════════════

/**
 * 全盘合十检测
 *
 * 据《紫白诀》"合十数者天地定位之数归元不败"：
 * 逐宫山星+向星=10 为山向合十（恒吉之格，不受时运影响）；
 * 山星+运星=10 / 向星+运星=10 为变体合十格。
 */
export function checkHeShi(chart: FlyingStarChart): HeShiResult {
  let sxCount = 0;
  let syCount = 0;
  let xyCount = 0;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const ms = chart.mountainStars[r][c];
      const fs = chart.facingStars[r][c];
      const ps = chart.periodStars[r][c];
      if (ms + fs === 10) sxCount++;
      if (ms + ps === 10) syCount++;
      if (fs + ps === 10) xyCount++;
    }
  }
  const shanXiangHeShi = sxCount === 9;
  const shanYunHeShi = syCount === 9;
  const xiangYunHeShi = xyCount === 9;

  let description: string;
  if (shanXiangHeShi) {
    description = '全盘山向合十：逐宫山星+向星皆=10，归元不败，恒吉之格（《紫白诀》"合十数者天地定位之数归元不败"）';
  } else if (shanYunHeShi) {
    description = '全盘山运合十：逐宫山星+运星皆=10，主人丁归元，吉格';
  } else if (xiangYunHeShi) {
    description = '全盘向运合十：逐宫向星+运星皆=10，主财运归元，吉格';
  } else if (sxCount >= 3) {
    description = `部分合十：${sxCount}宫山向合十（非全盘，力量递减）`;
  } else {
    description = '无合十格局';
  }

  return { shanXiangHeShi, shanYunHeShi, xiangYunHeShi, heShiPalaceCount: sxCount, description };
}

/**
 * 伏吟/反吟检测
 *
 * 伏吟：山星盘（或向星盘）与运盘逐宫完全相同，主哭泣呻吟、慢性疾病；
 * 反吟：与运盘逐宫相加=10，主反复、突发灾祸。
 * 据沈氏玄空学"伏吟反吟祸不轻"。
 */
export function checkFuyinFanyin(chart: FlyingStarChart): FuyinFanyinResult {
  let mSame = 0, fSame = 0, mTen = 0, fTen = 0;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const ps = chart.periodStars[r][c];
      const ms = chart.mountainStars[r][c];
      const fs = chart.facingStars[r][c];
      if (ms === ps) mSame++;
      if (fs === ps) fSame++;
      if (ms + ps === 10) mTen++;
      if (fs + ps === 10) fTen++;
    }
  }
  const mountainFuyin = mSame === 9;
  const facingFuyin = fSame === 9;
  const mountainFanyin = mTen === 9;
  const facingFanyin = fTen === 9;

  const parts: string[] = [];
  if (mountainFuyin) parts.push('山星盘伏吟（与运盘逐宫全同），主人丁呻吟困顿');
  if (facingFuyin) parts.push('向星盘伏吟，主财运停滞呻吟');
  if (mountainFanyin) parts.push('山星盘反吟（与运盘逐宫合十），主人丁反复灾祸');
  if (facingFanyin) parts.push('向星盘反吟，主财运反复破败');

  return {
    mountainFuyin, facingFuyin, mountainFanyin, facingFanyin,
    description: parts.length > 0
      ? `${parts.join('；')}（沈氏"伏吟反吟祸不轻"，宜静不宜动）`
      : '无伏吟反吟',
  };
}

/**
 * 三般卦检测
 *
 * 父母三般卦：逐宫山/向/运星同属 {1,4,7}/{2,5,8}/{3,6,9} 一组；
 * 连珠三般卦：逐宫山/向/运星为连续三数（123/234/.../912）。
 * 皆为通贯三元之气的特殊吉格。
 */
export function checkSanBanGua(chart: FlyingStarChart): SanBanGuaResult {
  const groupOf = (n: number): number => (n - 1) % 3; // 147→0, 258→1, 369→2
  let parentOk = true;
  let lianzhuOk = true;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const ms = chart.mountainStars[r][c];
      const fs = chart.facingStars[r][c];
      const ps = chart.periodStars[r][c];
      // 父母三般卦：三星互不相同且同组（同余3）
      if (!(groupOf(ms) === groupOf(fs) && groupOf(fs) === groupOf(ps)
        && ms !== fs && fs !== ps && ms !== ps)) {
        parentOk = false;
      }
      // 连珠三般卦：排序后为连续三数（含 9-1-2 回环）
      const sorted = [ms, fs, ps].sort((a, b) => a - b);
      const isConsecutive = (sorted[1] === sorted[0] + 1 && sorted[2] === sorted[1] + 1)
        || (sorted[0] === 1 && sorted[1] === 2 && sorted[2] === 9)   // 912
        || (sorted[0] === 1 && sorted[1] === 8 && sorted[2] === 9);  // 891
      if (!isConsecutive) lianzhuOk = false;
      if (!parentOk && !lianzhuOk) break;
    }
    if (!parentOk && !lianzhuOk) break;
  }

  return {
    isSanBanGua: parentOk,
    isLianZhu: lianzhuOk,
    description: parentOk
      ? '父母三般卦：逐宫山向运三星同属147/258/369一组，通贯三元之气，特殊吉格'
      : lianzhuOk
        ? '连珠三般卦：逐宫山向运三星连续相生，通贯三元，吉格'
        : '无三般卦格局',
  };
}

/**
 * 扩展格局聚合检测（合十 + 伏吟反吟 + 三般卦）
 */
export function analyzeExtendedPatterns(chart: FlyingStarChart): ExtendedPatternsResult {
  const heShi = checkHeShi(chart);
  const fuyinFanyin = checkFuyinFanyin(chart);
  const sanBanGua = checkSanBanGua(chart);

  const notes: string[] = [];
  if (heShi.shanXiangHeShi || heShi.shanYunHeShi || heShi.xiangYunHeShi) {
    notes.push(heShi.description);
  }
  if (fuyinFanyin.mountainFuyin || fuyinFanyin.facingFuyin
    || fuyinFanyin.mountainFanyin || fuyinFanyin.facingFanyin) {
    notes.push(fuyinFanyin.description);
  }
  if (sanBanGua.isSanBanGua || sanBanGua.isLianZhu) {
    notes.push(sanBanGua.description);
  }

  return { heShi, fuyinFanyin, sanBanGua, notes };
}

// ═══════════════════════════════════════════
// 特征标记汇集
// ═══════════════════════════════════════════

/**
 * 汇集玄空特征标记（供 PassageRuleContext.yangFeatures 注入）
 *
 * 标记命名与 genXuankongMethod.ts 条文库 feature_match 规则对齐：
 * - pattern_dsddx 到山到向（旺山旺向）
 * - pattern_ssxs  上山下水
 * - pattern_sxhz / pattern_sxhx 双星到坐/到向
 * - pattern_heshi 全盘合十（含变体）
 * - pattern_fuyin / pattern_fanyin 伏吟/反吟
 * - pattern_sanban 三般卦（预留，条文库可后续补充）
 * - combo_ms{m}_xs{x} 逐宫山向星组合（如 combo_ms2_xs5 二五交加）
 */
export function collectXuankongFeatures(
  chart: FlyingStarChart,
  fourPatterns?: FourPatternsResult,
  extended?: ExtendedPatternsResult,
): string[] {
  const features = new Set<string>();

  // 四大格局标记
  if (fourPatterns) {
    if (fourPatterns.wangShanWangXiang) features.add('pattern_dsddx');
    if (fourPatterns.shangShanXiaShui) features.add('pattern_ssxs');
    if (fourPatterns.shuangXingDaoZuo) features.add('pattern_sxhz');
    if (fourPatterns.shuangXingDaoXiang) features.add('pattern_sxhx');
  }

  // 扩展格局标记
  const ext = extended ?? analyzeExtendedPatterns(chart);
  if (ext.heShi.shanXiangHeShi || ext.heShi.shanYunHeShi || ext.heShi.xiangYunHeShi) {
    features.add('pattern_heshi');
  }
  if (ext.fuyinFanyin.mountainFuyin || ext.fuyinFanyin.facingFuyin) {
    features.add('pattern_fuyin');
  }
  if (ext.fuyinFanyin.mountainFanyin || ext.fuyinFanyin.facingFanyin) {
    features.add('pattern_fanyin');
  }
  if (ext.sanBanGua.isSanBanGua || ext.sanBanGua.isLianZhu) {
    features.add('pattern_sanban');
  }

  // 逐宫山向星组合标记（combo_ms{m}_xs{x}）
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      features.add(`combo_ms${chart.mountainStars[r][c]}_xs${chart.facingStars[r][c]}`);
    }
  }

  return Array.from(features);
}
