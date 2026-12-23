/**
 * B3005：紫微流年干支立春界判定（自 ziwei_yearly_strength.ts 拆出）。
 * 依赖仅 ephemeris-light（astro_ephemeris）+ app-core（constants），
 * 零 ziwei 引擎内部依赖——BaziPanel 等八字侧轻消费方经此文件取
 * resolveLiunianGanZhi 不再连带 engine-ziwei 全家（774KB）。
 */
import { getJulianDayFromUtc, sunApparentLongitudeDeg } from '../astro_ephemeris.ts';
import { TIANGAN, BRANCHES } from '../constants.ts';

/**
 * B487：紫微流年干支立春界判定（与 natal 层八字口径对齐）
 * - 无 refMonth：整年聚合语境，返回公历年干支（adjusted=false，调用方需自行标注口径）
 * - 有 refMonth/refDay：按当日北京时间正午太阳黄经判定，黄经∈[270,315) 且月份≤2 月 →
 *   立春前，年干支回退一年（复用 bazi_engine B420 修正版判定，防 3 月下旬绕回）
 * - B496：refYear 为「判定日期所在公历年」（默认=year）。跨年窗场景（如农历腊月窗≈
 *   次年 1 月）传 refYear=year+1，避免把次年 1 月误判为本年 1 月而错误回退。
 */
export function resolveLiunianGanZhi(
  year: number,
  refMonth?: number,
  refDay?: number,
  refYear?: number,
): { gan: string; zhi: string; ganZhi: string; adjusted: boolean } {
  let yearNum = year;
  let adjusted = false;
  if (refMonth != null) {
    const judgeYear = refYear ?? year;
    const day = refDay ?? 15;
    const jdAstro = getJulianDayFromUtc(new Date(Date.UTC(judgeYear, refMonth - 1, day, 4, 0, 0)));
    const sunLong = sunApparentLongitudeDeg(jdAstro);
    if (sunLong < 315 && sunLong >= 270 && refMonth <= 2) {
      yearNum = judgeYear - 1;
      adjusted = true;
    }
  }
  const gan = TIANGAN[(((yearNum - 4) % 10) + 10) % 10];
  const zhi = BRANCHES[(((yearNum - 4) % 12) + 12) % 12];
  return { gan, zhi, ganZhi: gan + zhi, adjusted };
}
