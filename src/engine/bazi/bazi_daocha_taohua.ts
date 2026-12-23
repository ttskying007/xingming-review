/**
 * B1785 倒插桃花——《三命通会》咸池四位专论（L101800+ 段）：
 * 「倒插桃花色更鲜，日时月里反朝年……如卯人见寅午戌月日时，
 *   酉人见申子辰月日时反朝于年谓之倒插桃花」。
 * 判据（结构化）：月/日/时三支**均属同一三合局**（groupKey 单源），
 * 且该局咸池位（SANHE_TABLE.taohua 单源）== 年支 →「月日时反朝于年」成立。
 * 诚实登记：歌诀断语「风流倜傥/性巧贤不贤」不展开，中性注记；
 * 岁煞支（咸池在日时两重恶死）属断语推演，仅登记结构命中。
 */
import { SANHE_TABLE, groupKey } from './shensha_calc.ts';

export interface DaochaTaohuaResult {
  hit: boolean;
  yearZhi: string;
  reversedJu: string; // 反朝的三合局名（如「寅午戌」）
  pillars: string[]; // 命中的柱（月/日/时）
  detail: string;
}

export function assessDaochaTaohua(
  yearZhi: string,
  monthZhi: string,
  dayZhi: string,
  hourZhi: string
): DaochaTaohuaResult {
  const empty: DaochaTaohuaResult = { hit: false, yearZhi, reversedJu: '', pillars: [], detail: '' };
  if (!yearZhi || !monthZhi || !dayZhi || !hourZhi) return empty;
  const mk = groupKey(monthZhi);
  if (!mk) return empty;
  const dk = groupKey(dayZhi);
  const hk = groupKey(hourZhi);
  if (mk !== dk || mk !== hk) return empty; // 月日时须同局
  const xianchi = SANHE_TABLE.taohua[mk];
  if (xianchi !== yearZhi) return empty; // 局咸池须反朝年支
  const juName = { 申: '申子辰', 寅: '寅午戌', 巳: '巳酉丑', 亥: '亥卯未' }[mk] ?? mk;
  const detail = `倒插桃花（${juName}局咸池${xianchi}反朝年支，月日时${monthZhi}${dayZhi}${hourZhi}同局反朝）`;
  return { hit: true, yearZhi, reversedJu: juName, pillars: [monthZhi, dayZhi, hourZhi], detail };
}
