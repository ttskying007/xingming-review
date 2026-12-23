/**
 * 流年神煞引擎
 *
 * 核心功能：
 * 1. 太岁方位：年支所在方位映射到24山
 * 2. 岁破方位：太岁对冲
 * 3. 三煞方位：年支三合局对冲
 * 4. 力士方位：岁前/岁后固定方位
 * 5. 桃花位：年支三合局长生对冲
 * 6. 五黄方位：流年五黄飞临方位
 * 7. 十二流年神煞：太岁/太阳/丧门/太阴/官符/死符/岁破/龙德/白虎/福德/吊客/病符
 * 8. 向煞/坐煞：三煞方与坐向关系判定
 */

import type { LiunianShenshaResult } from '../types';
import {
  TWENTY_FOUR_MOUNTAINS,
  SANSHA_DIRECTIONS,
  TAOHUA_DIRECTIONS,
  TWELVE_LIUNIAN_SHENSHA_ORDER,
  TWELVE_LIUNIAN_SHENSHA_JIXIONG,
} from '../constants';
import { getLiunianData, getGanZhiForYear, calcYearFlyingStar } from './liunian_data';

/**
 * B3900：十二流年神煞的吉凶查表（**三态**）。
 * 表与名称对不上时返回 `undetermined`（渲染为"吉凶未定"，不参与凶向着色），
 * 而不是旧写法的 `|| 'xiong'` —— 后者等于"缺数据给凶"，属于缺数据落成具体结论。
 */
export function liunianShenshaType(name: string): 'ji' | 'xiong' | 'undetermined' {
  const v = (TWELVE_LIUNIAN_SHENSHA_JIXIONG as Record<string, string>)[name];
  return v === 'ji' || v === 'xiong' ? v : 'undetermined';
}

// ===== 内部辅助 =====

/** 地支在24山中的索引 */
const DIZHI_MOUNTAIN_INDEX: Record<string, number> = {
  '子': 1, '丑': 3, '寅': 5, '卯': 7, '辰': 9, '巳': 11,
  '午': 13, '未': 15, '申': 17, '酉': 19, '戌': 21, '亥': 23,
};

/** 对冲方位（24山中相差12位） */
function oppositeIndex(idx: number): number {
  return (idx + 12) % 24;
}

/** 力士方位：太岁前一位（所有年支统一取太岁前一山） */
function lishiFang(dizhi: string): string {
  const taisuiIdx = DIZHI_MOUNTAIN_INDEX[dizhi];
  if (taisuiIdx === undefined) return '';
  // 力士 = 太岁前一位（顺行方向下一山）
  const idx = (taisuiIdx + 2) % 24;
  return TWENTY_FOUR_MOUNTAINS[idx];
}

/** 飞星路径对应的24山方位（中→乾→兑→艮→离→坎→坤→震→巽） */
const FLY_PATH_DIRECTIONS = ['中', '西北', '西', '东北', '南', '北', '西南', '东', '东南'];
const FLY_PATH_MOUNTAINS = ['中', '戌', '酉', '丑', '午', '子', '未', '卯', '巽'];

/** 计算五黄方位 */
function wuhuangPosition(year: number): { direction: string; palace: number } {
  const centerStar = calcYearFlyingStar(year);
  // 五黄=5，计算5飞到哪个宫位
  const flyOrder = [5, 6, 7, 8, 9, 1, 2, 3, 4];
  const offset = (5 - centerStar + 9) % 9;
  return {
    direction: FLY_PATH_DIRECTIONS[offset],
    palace: flyOrder[offset],
  };
}

/** 从干支解析地支 */
function extractDiZhi(ganZhi: string): string {
  return ganZhi.length >= 2 ? ganZhi[1] : '';
}

/** 从干支解析天干 */
function extractTianGan(ganZhi: string): string {
  return ganZhi.length >= 2 ? ganZhi[0] : '';
}

// ===== 主函数 =====

/**
 * 流年神煞综合分析
 *
 * @param yearGanZhi 流年干支（如"甲子"）
 * @param sittingMountain 坐山（24山之一）
 * @param facingMountain 朝向（24山之一）
 * @param year 公历年份（可选，用于补充计算）
 * @returns 流年神煞分析结果
 */
export function analyzeLiunianShensha(
  yearGanZhi: string,
  sittingMountain: string,
  facingMountain: string,
  year?: number,
): LiunianShenshaResult {
  const dizhi = extractDiZhi(yearGanZhi);
  const actualYear = year || new Date().getFullYear();

  // 1. 太岁方位
  const taisuiIdx = DIZHI_MOUNTAIN_INDEX[dizhi];
  const taisuiMountain = taisuiIdx !== undefined ? TWENTY_FOUR_MOUNTAINS[taisuiIdx] : dizhi;
  const taisui = {
    direction: taisuiMountain,
    mountain: taisuiMountain,
    severity: 5, // 太岁为年中至尊，动土大忌
  };

  // 2. 岁破方位
  const suipoIdx = taisuiIdx !== undefined ? oppositeIndex(taisuiIdx) : 0;
  const suipoMountain = TWENTY_FOUR_MOUNTAINS[suipoIdx] || '';
  const suipo = {
    direction: suipoMountain,
    mountain: suipoMountain,
  };

  // 3. 三煞方位
  const sanshaInfo = SANSHA_DIRECTIONS[dizhi];
  const sansha = sanshaInfo
    ? { direction: sanshaInfo.direction, mountains: sanshaInfo.mountains, type: sanshaInfo.type }
    : { direction: '未知', mountains: [], type: '未知' };

  // 4. 力士方位
  const lishi = { direction: lishiFang(dizhi) };

  // 5. 桃花位
  const taohuaMountain = TAOHUA_DIRECTIONS[dizhi] || '';
  const taohua = {
    direction: taohuaMountain,
    mountain: taohuaMountain,
  };

  // 6. 五黄方位
  const wuhuangInfo = wuhuangPosition(actualYear);
  const wuhuang = {
    direction: wuhuangInfo.direction,
    palace: wuhuangInfo.palace,
  };

  // 7. 十二流年神煞
  const twelveShensha: LiunianShenshaResult['twelveShensha'] = [];
  const startIdx = taisuiIdx !== undefined ? taisuiIdx : 0;

  const unresolvedShensha: string[] = [];
  for (let i = 0; i < TWELVE_LIUNIAN_SHENSHA_ORDER.length; i++) {
    const name = TWELVE_LIUNIAN_SHENSHA_ORDER[i];
    const mountainIdx = (startIdx + i * 2) % 24;
    const mountain = TWENTY_FOUR_MOUNTAINS[mountainIdx];
    // B3900：查不到吉凶 ⇒ **undetermined**（旧写法 `|| 'xiong'` 会把"表与名称对不上"直接渲染成凶）
    const type = liunianShenshaType(name);
    if (type === 'undetermined') unresolvedShensha.push(name);

    twelveShensha.push({
      name,
      direction: mountain,
      mountain,
      type,
    });
  }

  // 8. 向煞/坐煞判定
  let xiangSha: LiunianShenshaResult['xiangSha'] = null;
  let zuoSha: LiunianShenshaResult['zuoSha'] = null;

  if (sansha.mountains.length > 0) {
    // 向煞：朝向在三煞方
    const facingInSansha = sansha.mountains.includes(facingMountain);
    if (facingInSansha) {
      xiangSha = {
        isSha: true,
        description: `朝向${facingMountain}落入流年三煞方（${sansha.mountains.join('、')}），为向煞，主灾祸`,
      };
    } else {
      xiangSha = {
        isSha: false,
        description: `朝向${facingMountain}不在三煞方，无向煞之患`,
      };
    }

    // 坐煞：坐山在三煞方
    const sittingInSansha = sansha.mountains.includes(sittingMountain);
    if (sittingInSansha) {
      zuoSha = {
        isSha: true,
        description: `坐山${sittingMountain}落入流年三煞方（${sansha.mountains.join('、')}），为坐煞，主不安`,
      };
    } else {
      zuoSha = {
        isSha: false,
        description: `坐山${sittingMountain}不在三煞方，无坐煞之患`,
      };
    }
  }

  return {
    taisui,
    suipo,
    sansha,
    lishi,
    taohua,
    wuhuang,
    twelveShensha,
    unresolvedShensha,
    xiangSha,
    zuoSha,
  };
}

/**
 * 从公历年份自动推算流年神煞
 *
 * @param year 公历年份
 * @param sittingMountain 坐山
 * @param facingMountain 朝向
 * @returns 流年神煞分析结果
 */
export function analyzeLiunianShenshaByYear(
  year: number,
  sittingMountain: string,
  facingMountain: string,
): LiunianShenshaResult {
  const { ganzhi } = getGanZhiForYear(year);
  return analyzeLiunianShensha(ganzhi, sittingMountain, facingMountain, year);
}
