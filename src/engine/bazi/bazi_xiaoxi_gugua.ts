/**
 * B1975 消息赋·孤寡批第 4 批（三命通会·通昙子撰集珞琭子赋注收尾段）
 * 语证①（@422153）：「临官逢处人钦敬天马财库为贵命」（注：命犯临官人多钦重天马为妻财论之如甲见巳为妻为财辰为财库可作发财显达命看）
 * 语证②（@422513）：「八孤五墓为僧道破祖飘蓬孤独人」（注：戌南行三位是未未东行三位是辰辰北行三位是丑丑西行三位是戌辰戌丑未四位为孤寡五墓多为破祖孤独飘蓬之人九流之命）
 * 判据（四柱结构可计算项；岁运交互/三元尅害沿例不实装）：
 * ①临官人钦敬——年支或日支为日主临官（临官=禄位，命犯临官人多钦重）
 * ②天马财库入库——日主财星五行之墓库支见于年/日支（如甲木以土为财辰为财库）
 * ③孤寡五墓——四柱地支辰戌丑未≥3（四位孤寡五墓，破祖飘蓬之象）
 * ④孤寡坐空亡旬空（沿注甲子旬中戌亥为空亡六虚——年支坐旬空+四土≥2 并见加重）
 * 诚实不实装：①天马妻宫岁运交互（妻临旺相二运太岁再遇）；②「三元尅害为孤单/真孤神尅妻害子」
 * （尅害若轻入舍命全表）；③僧道判「带官印当膺住持无则只为道行」程度分层；④徐子平注另解。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface XiaoXiGgHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface XiaoXiGgReport {
  hits: XiaoXiGgHit[];
  summary: string | null;
}

const GG_Q1 = '临官逢处人钦敬天马财库为贵命';
const GG_Q2 = '八孤五墓为僧道破祖飘蓬孤独人';

const GG_LU: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};
// 十干财星五行：我克者为财
const GG_WO_KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const GG_ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
// 财星五行墓库（辰戌丑未四库归属：金库丑、木库未、水库辰、火库戌；土随水墓辰）
const GG_MU: Record<string, string> = { 金: '丑', 木: '未', 水: '辰', 火: '戌', 土: '辰' };
// 甲子旬空亡简化：以年支推旬空（甲子旬戌亥空……六旬全表）
const GG_XUN_KONG: Record<string, [string, string]> = {
  子: ['戌', '亥'], 丑: ['戌', '亥'], 寅: ['申', '酉'], 卯: ['申', '酉'],
  辰: ['午', '未'], 巳: ['午', '未'], 午: ['辰', '巳'], 未: ['辰', '巳'],
  申: ['寅', '卯'], 酉: ['寅', '卯'], 戌: ['子', '丑'], 亥: ['子', '丑'],
};

export function assessXiaoXiGugua(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): XiaoXiGgReport {
  const empty: XiaoXiGgReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const zhis = pillars.map((p) => p.zhi);
  const dayWu = GG_ZHU[dayGan];
  const luZhi = GG_LU[dayGan];
  const caiWu = GG_WO_KE[dayWu];
  const caiMu = GG_MU[caiWu];

  const hits: XiaoXiGgHit[] = [];

  // ①临官人钦敬：年支或日支=日主禄位（临官）
  if (zhis[0] === luZhi || zhis[2] === luZhi) {
    hits.push({
      rank: '临官人钦敬',
      verdict: `临官人钦敬——${zhis[0] === luZhi ? '年' : '日'}支${luZhi}坐日主临官（命犯临官人多钦重）`,
      quote: GG_Q1,
    });
  }

  // ②天马财库：年支或日支=日主财星墓库支
  if (zhis[0] === caiMu || zhis[2] === caiMu) {
    hits.push({
      rank: '天马财库',
      verdict: `天马财库——${zhis[0] === caiMu ? '年' : '日'}支${caiMu}为财星（${caiWu}）墓库（甲见辰为财库发财显达之象）`,
      quote: GG_Q1,
    });
  }

  // ③孤寡五墓：四柱地支辰戌丑未≥3
  const siMu = zhis.filter((z) => '辰戌丑未'.includes(z)).length;
  if (siMu >= 3) {
    hits.push({
      rank: '孤寡五墓',
      verdict: `孤寡五墓——四柱地支辰戌丑未见${siMu}位（四位孤寡五墓破祖飘蓬之象）`,
      quote: GG_Q2,
    });
  }

  // ④孤寡坐空亡：年支旬空+四土≥2 并见加重
  const kong = GG_XUN_KONG[zhis[0]];
  const kongHit = kong ? zhis.filter((z, i) => i > 0 && (z === kong[0] || z === kong[1])).length : 0;
  if (kongHit >= 1 && siMu >= 2) {
    hits.push({
      rank: '孤寡坐空亡',
      verdict: `孤寡坐空亡——年支${zhis[0]}旬空${kong![0]}${kong![1]}而柱中再见空亡+四土${siMu}位（六虚并孤寡加重）`,
      quote: GG_Q2,
    });
  }

  if (hits.length === 0) return empty;
  const summary =
    '消息赋孤寡篇（定性注记不评总分）：临官人钦敬/天马财库/孤寡五墓/孤寡坐空亡';
  return { hits, summary };
}
