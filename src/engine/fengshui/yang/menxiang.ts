/**
 * 门向/气口分析引擎
 *
 * 分析门的朝向与流年飞星吉凶、门向与宅命盘配合、太极分割判定、门向五行与主人命卦五行关系。
 */

import type { MenXiangResult } from '../types';

// ===== 常量定义 =====

/** 九星吉凶等级 */
const STAR_JIXIONG_MAP: Record<number, { name: string; jixiong: string }> = {
  1: { name: '一白贪狼', jixiong: '生气（吉）' },
  2: { name: '二黑巨门', jixiong: '病符（凶）' },
  3: { name: '三碧禄存', jixiong: '是非（凶）' },
  4: { name: '四绿文曲', jixiong: '文昌（吉）' },
  5: { name: '五黄廉贞', jixiong: '灾煞（大凶）' },
  6: { name: '六白武曲', jixiong: '偏财（吉）' },
  7: { name: '七赤破军', jixiong: '破败（凶）' },
  8: { name: '八白左辅', jixiong: '正财（大吉）' },
  9: { name: '九紫右弼', jixiong: '喜庆（吉）' },
};

/** 二十四山→九宫索引映射 */
const DIRECTION_TO_PALACE: Record<string, number> = {
  '坎': 7, '壬': 7, '子': 7, '癸': 7,
  '艮': 6, '丑': 6, '寅': 6,
  '震': 3, '甲': 3, '卯': 3, '乙': 3,
  '巽': 0, '辰': 0, '巳': 0,
  '离': 1, '丙': 1, '午': 1, '丁': 1,
  '坤': 2, '未': 2, '申': 2,
  '兑': 5, '庚': 5, '酉': 5, '辛': 5,
  '乾': 8, '戌': 8, '亥': 8,
};

/** 二十四山五行属性 */
const MOUNTAIN_WUXING: Record<string, string> = {
  '壬': '水', '子': '水', '癸': '水',
  '丑': '土', '艮': '土', '寅': '木',
  '甲': '木', '卯': '木', '乙': '木',
  '辰': '土', '巽': '木', '巳': '火',
  '丙': '火', '午': '火', '丁': '火',
  '未': '土', '坤': '土', '申': '金',
  '庚': '金', '酉': '金', '辛': '金',
  '戌': '土', '乾': '金', '亥': '水',
};

/** 八卦五行属性 */
const GUA_WUXING: Record<string, string> = {
  '乾': '金', '兑': '金', '离': '火', '震': '木',
  '巽': '木', '坎': '水', '艮': '土', '坤': '土',
};

/** 五行生克关系 */
function getWuxingRelation(a: string, b: string): string {
  const sheng: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  const ke: Record<string, string> = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

  if (a === b) return '比和';
  if (sheng[a] === b) return '生';
  if (sheng[b] === a) return '被生';
  if (ke[a] === b) return '克';
  if (ke[b] === a) return '被克';
  return '无关系';
}

// ===== 辅助函数 =====

/**
 * 获取门所在宫位索引（0-8）
 */
function getDoorPalaceIndex(doorDirection: string): number {
  return DIRECTION_TO_PALACE[doorDirection] ?? -1;
}

/**
 * 获取门的五行属性
 */
function getDoorWuxing(doorDirection: string): string {
  return MOUNTAIN_WUXING[doorDirection] ?? '未知';
}

/**
 * 获取坐山的八卦名称
 */
function getSittingGua(sittingMountain: string): string {
  // 坐山对应的后天八卦
  const map: Record<string, string> = {
    '壬': '坎', '子': '坎', '癸': '坎',
    '丑': '艮', '艮': '艮', '寅': '艮',
    '甲': '震', '卯': '震', '乙': '震',
    '辰': '巽', '巽': '巽', '巳': '巽',
    '丙': '离', '午': '离', '丁': '离',
    '未': '坤', '坤': '坤', '申': '坤',
    '庚': '兑', '酉': '兑', '辛': '兑',
    '戌': '乾', '乾': '乾', '亥': '乾',
  };
  return map[sittingMountain] ?? '未知';
}

// ===== 主函数 =====

/**
 * 门向/气口综合分析
 *
 * @param doorDirection 门向方位（二十四山之一）
 * @param sittingMountain 坐山（二十四山之一）
 * @param facingMountain 朝向（二十四山之一）
 * @param yearFlyingStars 流年飞星九宫数组（9个元素）
 * @param natalChart 宅命盘（包含山星/向星数组）
 * @returns 门向分析结果
 */
export function analyzeMenXiang(
  doorDirection: string,
  sittingMountain: string,
  facingMountain: string,
  yearFlyingStars: number[],
  natalChart: { mountainStars: number[]; facingStars: number[] },
): MenXiangResult {
  const suggestions: string[] = [];
  const doorPalace = getDoorPalaceIndex(doorDirection);

  // 1. 门向与流年飞星吉凶
  let doorStar = 0;
  let starJiXiong = '未知';
  if (doorPalace >= 0 && doorPalace < yearFlyingStars.length) {
    doorStar = yearFlyingStars[doorPalace];
    const starInfo = STAR_JIXIONG_MAP[doorStar];
    if (starInfo) {
      starJiXiong = `${starInfo.name}——${starInfo.jixiong}`;
    }
  }

  // 流年飞星门向吉凶建议
  if (doorStar === 5) {
    suggestions.push('门向五黄煞，宜悬挂铜铃或六帝古钱化解，避免在门方动土。');
  } else if (doorStar === 2) {
    suggestions.push('门向二黑病符星，宜挂铜葫芦或放置五帝钱化解。');
  } else if (doorStar === 3) {
    suggestions.push('门向三碧是非星，宜挂红色中国结或红色地垫化解。');
  } else if (doorStar === 7) {
    suggestions.push('门向七赤破军星，宜放置蓝色水景或鱼缸化解。');
  } else if (doorStar === 1 || doorStar === 4 || doorStar === 6 || doorStar === 8 || doorStar === 9) {
    suggestions.push(`门纳${STAR_JIXIONG_MAP[doorStar]?.name ?? ''}吉星，门向吉，宜保持门方整洁明亮。`);
  }

  // 2. 门向与宅命盘配合（门为气口，纳何星）
  if (doorPalace >= 0) {
    const natalMountainStar = natalChart.mountainStars[doorPalace] ?? 0;
    const natalFacingStar = natalChart.facingStars[doorPalace] ?? 0;

    // 门纳向星为主（气口看向星）
    if (natalFacingStar === 8 || natalFacingStar === 9 || natalFacingStar === 1) {
      suggestions.push(`门方宅命向星为${STAR_JIXIONG_MAP[natalFacingStar]?.name ?? ''}（旺星），门纳旺气，大吉。`);
    } else if (natalFacingStar === 5) {
      suggestions.push('门方宅命向星为五黄，门纳煞气，需重点化解。');
    } else if (natalFacingStar === 2) {
      suggestions.push('门方宅命向星为二黑病符，门纳病气，宜用铜器化解。');
    }

    // 山星在门方
    if (natalMountainStar === 8 || natalMountainStar === 9) {
      suggestions.push(`门方山星为${STAR_JIXIONG_MAP[natalMountainStar]?.name ?? ''}旺星，主人丁兴旺。`);
    }
  }

  // 3. 太极分割判定（门是否破太极）
  // 门在正中线或四正线上可能破太极
  const taijiIntact = checkTaijiIntact(doorDirection, sittingMountain, facingMountain);
  if (!taijiIntact) {
    suggestions.push('门向位于坐向中轴线上，形成穿心格局（破太极），宜设屏风或玄关化解。');
  }

  // 4. 门向五行与主人命卦五行关系
  const doorWuxing = getDoorWuxing(doorDirection);
  const sittingGua = getSittingGua(sittingMountain);
  const guaWuxing = GUA_WUXING[sittingGua] ?? '未知';
  const wuxingRelation = getWuxingRelation(doorWuxing, guaWuxing);

  if (wuxingRelation === '克') {
    suggestions.push(`门向五行${doorWuxing}克宅卦五行${guaWuxing}，门克宅不利，宜在门口放置通关五行之物。`);
  } else if (wuxingRelation === '被克') {
    suggestions.push(`宅卦五行${guaWuxing}克门向五行${doorWuxing}，宅克门气有损耗，宜补充门方五行。`);
  } else if (wuxingRelation === '生') {
    suggestions.push(`门向五行${doorWuxing}生宅卦五行${guaWuxing}，门生宅吉，气场和谐。`);
  } else if (wuxingRelation === '被生') {
    suggestions.push(`宅卦五行${guaWuxing}生门向五行${doorWuxing}，宅生门有泄气之虞，宜适当补救。`);
  }

  return {
    doorStar,
    starJiXiong,
    taijiIntact,
    wuxingRelation,
    suggestions,
  };
}

/**
 * 太极完整性检查
 *
 * 判断门是否位于坐山朝向中轴线上（即门向=朝向或门向=坐山），
 * 若门正对坐山或正对朝向，则形成穿心格局，太极不完整。
 */
function checkTaijiIntact(
  doorDirection: string,
  sittingMountain: string,
  facingMountain: string,
): boolean {
  // 门向与朝向同宫 → 正常（门在朝向面）
  const doorPalace = getDoorPalaceIndex(doorDirection);
  const sittingPalace = getDoorPalaceIndex(sittingMountain);
  const facingPalace = getDoorPalaceIndex(facingMountain);

  // 门在坐山方（玄武开门）→ 破太极
  if (doorPalace === sittingPalace) return false;

  // 门在朝向方为正门，不视为破太极
  if (doorPalace === facingPalace) return true;

  // 门在中宫线上（四维线）可能影响太极
  // 检查门是否位于四正方位（子午卯酉）且与坐向轴线重合
  const fourCardinals = new Set(['子', '午', '卯', '酉']);
  if (fourCardinals.has(doorDirection)) {
    // 如果坐向也是四正之一且在同一条线上
    if (fourCardinals.has(sittingMountain) && doorPalace === sittingPalace) return false;
  }

  return true;
}
