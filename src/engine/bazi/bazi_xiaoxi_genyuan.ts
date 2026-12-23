/**
 * B1969 消息赋·根源批第 1 批（三命通会·消息赋【珞琭子注育吾子解】flat @401191 起段）
 * 语证①：「或若生逢休败之地早岁孤穷老遇建旺之乡临年偃蹇若乃初凶后吉以源浊而流清始吉终凶类根甘而裔苦」
 * 语证②：「观乎萌兆察以其原根在苗先实从花后」（注：以胎为根以月为苗以日为花以时为实）
 * 判据（四柱结构可计算项；年运交互沿例不实装）：
 * ①源浊流清（初凶后吉）——年柱无根帮扶弱（休败）而日时通根身旺（老遇建旺）
 * ②根甘裔苦（始吉终凶）——年柱通根得生扶（根甘）而日时二柱皆无帮扶（裔苦）
 * ③根在苗先——胎元/年柱有贵气根（年支主气生或同日主=根基有源）
 * ④实从花后——时柱帮扶日主（时干印比或时支藏印比=果实归局）
 * 诚实不实装：胎元干支精确推排（胎月归属沿例不实装）；「三兽门宗/律吕宫商五虎」禽兽分野；
 * 「冬逢炎热夏草遭霜/阴鼠栖氷神龟宿火」变通异类句；徐子平注另解。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface XiaoXiHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface XiaoXiReport {
  hits: XiaoXiHit[];
  summary: string | null;
}

const XX_Q1 =
  '或若生逢休败之地早岁孤穷老遇建旺之乡临年偃蹇若乃初凶后吉以源浊而流清始吉终凶类根甘而裔苦';
const XX_Q2 = '观乎萌兆察以其原根在苗先实从花后';

const XX_CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const XX_ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const XX_SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };

export function assessXiaoXiGenyuan(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): XiaoXiReport {
  const empty: XiaoXiReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayWu = XX_ZHU[dayGan];

  // 支帮扶判定：支藏主气同我（比劫根）或生我（印根）
  const zhiBang = (z: string) => {
    const w = XX_ZHU[XX_CANG[z]];
    return w === dayWu || XX_SHENG[w] === dayWu;
  };
  // 干帮扶判定：干生我（印）或同我（比劫）
  const ganBang = (g: string) => XX_SHENG[XX_ZHU[g]] === dayWu || XX_ZHU[g] === dayWu;

  const yearBang = ganBang(gans[0]) || zhiBang(zhis[0]);
  const dayZhiBang = zhiBang(zhis[2]);
  const hourBang = ganBang(gans[3]) || zhiBang(zhis[3]);

  const hits: XiaoXiHit[] = [];

  // ①源浊流清：年柱无帮扶（源浊）而日支或时柱有根帮扶（流清）
  if (!yearBang && (dayZhiBang || hourBang)) {
    hits.push({
      rank: '源浊流清',
      verdict: '源浊流清（初凶后吉）——年柱无根帮扶而日时通根得助，早岁孤穷老遇建旺之象',
      quote: XX_Q1,
    });
  }

  // ②根甘裔苦：年柱有帮扶（根甘）而日时皆无帮扶（裔苦）
  if (yearBang && !dayZhiBang && !hourBang) {
    hits.push({
      rank: '根甘裔苦',
      verdict: '根甘裔苦（始吉终凶）——年柱得根得助而日时皆无帮扶，防年建旺临老偃蹇之象',
      quote: XX_Q1,
    });
  }

  // ③根在苗先：年支主气生我或同我（根基有源）
  const yW = XX_ZHU[XX_CANG[zhis[0]]];
  if (yW === dayWu || XX_SHENG[yW] === dayWu) {
    hits.push({
      rank: '根在苗先',
      verdict: '根在苗先——年支主气帮扶日主（根基有源），观萌兆察其原之象',
      quote: XX_Q2,
    });
  }

  // ④实从花后：时柱帮扶日主（时干印比或时支藏印比）
  if (hourBang) {
    hits.push({
      rank: '实从花后',
      verdict: '实从花后——时柱帮扶日主（果实归局），以胎为根以月为苗以日为花以时为实',
      quote: XX_Q2,
    });
  }

  if (hits.length === 0) return empty;
  const summary =
    '消息赋根源批（定性注记不评总分）：源浊流清/根甘裔苦/根在苗先/实从花后';
  return { hits, summary };
}
