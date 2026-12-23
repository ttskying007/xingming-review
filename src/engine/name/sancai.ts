/**
 * 三才配置（天人地三格五行组合吉凶）
 *
 * 数字尾数对应五行：
 * 1/2属木，3/4属火，5/6属土，7/8属金，9/0属水
 *
 * 三才=天格+人格+地格的五行组合，共5×5×5=125种组合。
 * 五行相生为吉，相克为凶。
 *
 * 相生关系：木生火→火生土→土生金→金生水→水生木
 * 相克关系：木克土→土克水→水克火→火克金→金克木
 */

import type { LuckLevel } from './math81';

export interface SancaiEntry {
  tian: string; // 天格五行
  ren: string; // 人格五行
  di: string; // 地格五行
  config: string; // 如"木-火-土"
  luck: LuckLevel;
  analysis: string;
}

const ELEMENTS = ['木', '火', '土', '金', '水'];

/**
 * 五行相生关系
 * 木生火，火生土，土生金，金生水，水生木
 */
function isSheng(a: string, b: string): boolean {
  const shengMap: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  return shengMap[a] === b;
}

/**
 * 五行相克关系
 * 木克土，土克水，水克火，火克金，金克木
 */
function isKe(a: string, b: string): boolean {
  const keMap: Record<string, string> = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };
  return keMap[a] === b;
}

/**
 * 判断三才组合吉凶
 * 规则：
 * 1. 连续相生（天→人→地全相生）为大吉
 * 2. 两两相生为吉
 * 3. 无相克或有相生有相克为半吉
 * 4. 有相克为凶
 * 5. 全相克为大凶
 */
function judgeSancaiLuck(tian: string, ren: string, di: string): { luck: LuckLevel; analysis: string } {
  const tianRen = isSheng(tian, ren); // 天格生人格
  const renDi = isSheng(ren, di); // 人格生地格
  const tianDi = isSheng(tian, di); // 天格生地格（跳格）

  const tianRenKe = isKe(tian, ren); // 天格克人格
  const renDiKe = isKe(ren, di); // 人格克地格
  const tianDiKe = isKe(tian, di); // 天格克地格

  // 被生关系（人格受到天格之生，地格受到人格之生）
  const renShengByTian = isSheng(tian, ren);
  const diShengByRen = isSheng(ren, di);

  const allSame = tian === ren && ren === di;

  if (allSame) {
    if (tian === '木') return { luck: 'luck', analysis: '三才皆木，木性向上，性情正直，但过于刚强，易折。' };
    if (tian === '火') return { luck: 'luck', analysis: '三才皆火，火性炎上，热情奔放，但易冲动，需修身养性。' };
    if (tian === '土') return { luck: 'luck', analysis: '三才皆土，土性厚重，信实可靠，但过于保守，缺乏创新。' };
    if (tian === '金') return { luck: 'luck', analysis: '三才皆金，金性坚刚，果断刚毅，但过于刚硬，易伤他人。' };
    if (tian === '水') return { luck: 'luck', analysis: '三才皆水，水性柔顺，智慧灵动，但意志不坚，易随波逐流。' };
  }

  // 连续相生：天→人→地
  if (tianRen && renDi) {
    return { luck: 'great_luck', analysis: `三才${tian}-${ren}-${di}连续相生，${tian}生${ren}，${ren}生${di}，气势流畅，福泽深厚，主一生顺遂、贵人相助、家道兴旺。` };
  }

  // 反向连续相生：地→人→天
  if (isSheng(ren, tian) && isSheng(di, ren)) {
    return { luck: 'great_luck', analysis: `三才${tian}-${ren}-${di}逆生，${di}生${ren}，${ren}生${tian}，根基稳固，晚年发达，主先苦后甜、晚景大吉。` };
  }

  // 人格被天地双生
  if (renShengByTian && isSheng(di, ren)) {
    return { luck: 'great_luck', analysis: `三才${tian}-${ren}-${di}，天地皆生人格，为人得长辈与下属之助，事业顺遂、人缘极佳。` };
  }

  // 人格生天地
  if (isSheng(ren, tian) && renDi) {
    return { luck: 'luck', analysis: `三才${tian}-${ren}-${di}，人格生天地，为人付出型，乐于助人，但自身劳碌，需注意保养。` };
  }

  // 两处相生一平
  const shengCount = [tianRen, renDi, tianDi, isSheng(ren, tian), isSheng(di, ren), isSheng(di, tian)].filter(Boolean).length;
  const keCount = [tianRenKe, renDiKe, tianDiKe, isKe(ren, tian), isKe(di, ren), isKe(di, tian)].filter(Boolean).length;

  if (shengCount >= 2 && keCount === 0) {
    return { luck: 'luck', analysis: `三才${tian}-${ren}-${di}，五行相生为主，性情温和，处事圆融，运程平稳向上。` };
  }

  if (shengCount >= 1 && keCount <= 1) {
    return { luck: 'half', analysis: `三才${tian}-${ren}-${di}，五行有生有克，吉凶参半，需注意人际关系与身心健康。` };
  }

  if (keCount >= 2) {
    return { luck: 'bad', analysis: `三才${tian}-${ren}-${di}，五行相克较多，性情急躁，人际关系紧张，易生波折，需修身养性。` };
  }

  if (tianRenKe && renDiKe) {
    return { luck: 'great_bad', analysis: `三才${tian}-${ren}-${di}连续相克，${tian}克${ren}，${ren}克${di}，气势阻滞，多灾多难，须谨慎行事。` };
  }

  return { luck: 'half', analysis: `三才${tian}-${ren}-${di}，五行关系一般，运程平稳，需自身努力方可有成。` };
}

/**
 * 生成全部125种三才配置
 */
function generateSancaiTable(): Map<string, SancaiEntry> {
  const table = new Map<string, SancaiEntry>();
  for (const tian of ELEMENTS) {
    for (const ren of ELEMENTS) {
      for (const di of ELEMENTS) {
        const config = `${tian}-${ren}-${di}`;
        const { luck, analysis } = judgeSancaiLuck(tian, ren, di);
        table.set(config, { tian, ren, di, config, luck, analysis });
      }
    }
  }
  return table;
}

const SANCAI_TABLE = generateSancaiTable();

/**
 * 数理尾数转五行
 * 1/2属木，3/4属火，5/6属土，7/8属金，9/0属水
 */
export function strokesToElement(strokes: number): string {
  const last = strokes % 10;
  if (last === 1 || last === 2) return '木';
  if (last === 3 || last === 4) return '火';
  if (last === 5 || last === 6) return '土';
  if (last === 7 || last === 8) return '金';
  return '水';
}

/**
 * 获取三才配置
 */
export function getSancaiConfig(tianStrokes: number, renStrokes: number, diStrokes: number): SancaiEntry {
  const tian = strokesToElement(tianStrokes);
  const ren = strokesToElement(renStrokes);
  const di = strokesToElement(diStrokes);
  const config = `${tian}-${ren}-${di}`;
  return SANCAI_TABLE.get(config) || {
    tian, ren, di, config,
    luck: 'half' as LuckLevel,
    analysis: `${config}配置，暂无详细分析。`,
  };
}

/**
 * 五行颜色映射
 */
export const ELEMENT_COLORS: Record<string, string> = {
  '木': '#4caf50',
  '火': '#ff5722',
  '土': '#ff9800',
  '金': '#cfd8dc',
  '水': '#2196f3',
};

/**
 * 五行图标映射
 */
export const ELEMENT_ICONS: Record<string, string> = {
  '木': '🌳',
  '火': '🔥',
  '土': '🏔️',
  '金': '⚔️',
  '水': '🌊',
};
