/**
 * B1971 消息赋·贵地批第 2 批（三命通会·消息赋【珞琭子注育吾子解】+ 通昙子撰集珞琭子赋注十干歌诀）
 * 语证①（@401305）：「以干为禄向背定其贫富以支为命详逆顺以循环」（注：甲禄在寅遇丑则谓之向见卯则谓之背…向禄则生背禄则死）
 * 语证②（@421830）：「六甲生人在寅月建禄不富无差别」（注：正月建丙寅是生月带禄为尅妻絶嗣贫贱之命…禄马妻子皆絶不为贵气）
 * 语证③（@421947）：「乙人辛多酉月生鬼旺身衰带疾侵」（注：乙人见辛为干头见鬼名为七煞乙人见酉身居白虎无气之地又遇七煞尅身）
 * 判据（四柱结构可计算项；岁运交互沿例不实装）：
 * ①向禄（贫富向背）——年支/日支为日主禄位或禄前一辰（向禄则生）
 * ②背禄——年支/日支为禄位对冲（背禄则死之象）
 * ③建禄不富——月支=日主禄位（建禄格基象：生月带禄贵气打折，沿注「禄马妻子皆絶」）
 * ④七煞侵身带疾——月支主气克我（煞地）且干头再见七煞透出（乙人辛多酉月之象，泛化十干）
 * 诚实不实装：①「禄前一辰曰羊刃禄后一辰曰禄库」细节分层；②词舘学堂/魁星神童（待神煞批）；
 * ③「临官逢处人钦敬天马财库」妻财宫位论；④「八孤五墓为僧道」（孤寡五墓全表）；⑤岁运交互句。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface XiaoXiGdHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface XiaoXiGdReport {
  hits: XiaoXiGdHit[];
  summary: string | null;
}

const GD_Q1 = '以干为禄向背定其贫富以支为命详逆顺以循环';
const GD_Q2 = '六甲生人在寅月建禄不富无差别';
const GD_Q3 = '乙人辛多酉月生鬼旺身衰带疾侵';

const GD_LU: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};
const GD_CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const GD_ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const GD_KE_WO: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };
const GD_CHONG: Record<string, string> = {
  子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅',
  卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
};

export function assessXiaoXiGuidi(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): XiaoXiGdReport {
  const empty: XiaoXiGdReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayWu = GD_ZHU[dayGan];
  const luZhi = GD_LU[dayGan];
  const isYang = (g: string) => '甲丙戊庚壬'.includes(g);

  const hits: XiaoXiGdHit[] = [];

  // ①向禄：年支或日支=日主禄位（向禄则生贫富向背之正向）
  if (zhis[0] === luZhi || zhis[2] === luZhi) {
    const pos = zhis[0] === luZhi ? '年支' : '日支';
    hits.push({
      rank: '向禄',
      verdict: `向禄——${pos}${luZhi}为日主禄位（向禄则生），以干为禄向背定其贫富之正向`,
      quote: GD_Q1,
    });
  }

  // ②背禄：年支或日支=禄位对冲（背禄则死之象）
  const chongLu = GD_CHONG[luZhi];
  const beiIdx = zhis.findIndex((z, i) => (i === 0 || i === 2) && z === chongLu);
  if (beiIdx >= 0) {
    const pos = beiIdx === 0 ? '年支' : '日支';
    hits.push({
      rank: '背禄',
      verdict: `背禄——${pos}${chongLu}冲日主禄位${luZhi}（背禄则死之象）`,
      quote: GD_Q1,
    });
  }

  // ③建禄不富：月支=日主禄位（生月带禄，沿注禄马妻子皆絶不为贵气）
  if (zhis[1] === luZhi) {
    hits.push({
      rank: '建禄不富',
      verdict: `建禄不富——月支${luZhi}为日主建禄（生月带禄贵气打折，禄马妻子皆絶之象）`,
      quote: GD_Q2,
    });
  }

  // ④七煞侵身带疾：月支主气克我（煞地）且年/时干再透七煞（乙人辛多酉月之象泛化）
  const mw = GD_ZHU[GD_CANG[zhis[1]]];
  const shaWu = GD_KE_WO[dayWu];
  const shaGan = gans.find(
    (g, i) => i !== 2 && isYang(g) === isYang(dayGan) && GD_ZHU[g] === shaWu,
  );
  if (mw === shaWu && shaGan) {
    hits.push({
      rank: '七煞侵身带疾',
      verdict: `七煞侵身带疾——月支${zhis[1]}主气克我成煞地且干头${shaGan}再透七煞（鬼旺身衰带疾之象）`,
      quote: GD_Q3,
    });
  }

  if (hits.length === 0) return empty;
  const summary =
    '消息赋贵地篇（定性注记不评总分）：向禄/背禄/建禄不富/七煞侵身带疾';
  return { hits, summary };
}
