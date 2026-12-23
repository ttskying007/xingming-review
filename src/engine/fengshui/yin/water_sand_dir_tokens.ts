/**
 * B1404：水法二十四方位 + 砂法方位 token（genWaterDir 48 条 / genSandDir 48 条）
 *
 * 接通口径（developer_note）：
 * - water_from_XX：waterEntry.direction ∈ 二十四山单字（DEM 汇水推演实测，osm_water_features mountainOf(dirDeg)）
 *   且 flowType !== '无'（无水兜底占位对象 direction='子' 为假数据，不产防伪激活）。基线 +5（条文「有情弯环则吉直冲则凶」，
 *   弯环/直冲修饰无独立数据源，取方向匹配基线分）。
 * - water_exit_XX：waterExit.direction 同上，基线 -3（去水宜关锁，方向匹配基线分）。
 * - sand_at_XX：①朝山（facingMountain）/案山（tableMountain）实测 direction（degreeToMountain(bearing)）→ 该山有砂；
 *   ②四象砂（B1405 回填：analyzeFourSymbols 对青龙/白虎/朱雀/玄武搜索到异于穴点的峰值时回填实测方位角）→ degreeToMountain 换山名。
 *   同山去重；四象未搜索到峰值（direction 缺省）不产（诚实缺省）。
 *
 * - no_sand_XX：B1406 起恢复产出（相对无砂口径，developer_note，原 yin/index.ts 旧内联逻辑同源）：
 *   存在实测砂位时，24 山排除砂位的余位记 no_sand（余位无观测砂≠全无砂）；无任何实测砂位时不产。
 * - 四象无峰值扇区（bestHeight=0，峰位未离开穴点）：direction 缺省不产。
 */
import type { TerrainFeature } from '../types.ts';
import { degreeToMountain } from './terrain.ts';

/**
 * B1406：无砂方位补集（相对无砂口径，developer_note）：存在实测砂位时，
 * 24 山排除砂位的余位记 no_sand（余位无观测砂≠全无砂）。
 * @param sandAtShans 实测砂位二十四山集合（去重后）
 */
export function produceNoSandTokens(sandAtShans: Iterable<string>): string[] {
  const s = new Set(sandAtShans);
  if (s.size === 0) return [];
  return S24.filter(shan => !s.has(shan)).map(shan => `no_sand_${shan}`);
}

/** 二十四山（与 degreeToMountain 输出值域一致） */
const S24 = ['子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙',
  '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥', '壬'] as const;

export function produceWaterDirTokens(tf: TerrainFeature | null | undefined): string[] {
  const toks: string[] = [];
  if (!tf) return toks;
  const { waterEntry, waterExit } = tf;
  if (waterEntry && waterEntry.flowType !== '无' && (S24 as readonly string[]).includes(waterEntry.direction)) {
    toks.push(`water_from_${waterEntry.direction}`);
  }
  if (waterExit && waterExit.flowType !== '无' && (S24 as readonly string[]).includes(waterExit.direction)) {
    toks.push(`water_exit_${waterExit.direction}`);
  }
  return toks;
}

export function produceSandDirTokens(tf: TerrainFeature | null | undefined): string[] {
  const toks: string[] = [];
  if (!tf) return toks;
  const push = (degOrShan?: string | number) => {
    if (degOrShan === undefined) return;
    const shan = typeof degOrShan === 'number' ? degreeToMountain(degOrShan) : degOrShan;
    if (!(S24 as readonly string[]).includes(shan)) return;
    const tok = `sand_at_${shan}`;
    if (!toks.includes(tok)) toks.push(tok);
  };
  const { facingMountain, tableMountain, fourSymbols } = tf;
  push(facingMountain?.direction);
  push(tableMountain?.direction);
  // B1405：四象实测砂峰方位角 → 二十四山
  if (fourSymbols) {
    for (const sf of [fourSymbols.qinglong, fourSymbols.baihu, fourSymbols.zhuque, fourSymbols.xuanwu]) {
      if (sf && typeof sf.direction === 'number') push(sf.direction);
    }
  }
  return toks;
}
