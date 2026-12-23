/**
 * B1981 明通赋·得局朝元批（三命通会·明通赋【东海徐子平撰易水万育吾解】第三段）
 * 语证①（@423606）：「是故得局朝元非富则贵犯垣破局非夭则贫」
 *   （注：局者三合四杂正局之宫……元即本元垣庙如子宫癸朝元丑未巳土朝元之类；
 *    但得其一无冲刑尅破者功名富贵；犯垣如子贵忌丑未尅破午冲破卯刑破；
 *    破局如申子辰忌寅午戌冲破之类大凶）
 * 语证②（@423790）：「得失均兼进退仍复」
 *   （注：得朝犯破此造化之有得有失有进有退……如甲朝垣于寅忌申冲破若有二寅一申二甲一庚亦无害
 *    以甲有力而进也又寅被申冲有亥可救亥字坚盛为福十全）
 * 判据（四柱结构可计算项；飞天禄马/岁运助起沿例不实装）：
 * ①得局——日主五行三合局成（亥卯未/寅午戌/巳酉丑/申子辰四支≥3 或 全三合三支）
 * ②朝元——四柱支含日主五行同气支（如癸见子/甲见卯）且该支无冲刑尅破
 * ③犯垣——朝元支被冲/刑/尅（如子贵忌午冲卯刑丑未尅）
 * ④破局——三合局被对局冲破（申子辰忌寅午戌）
 * 诚实不实装：①飞天禄马格（用星虚成反贵）；②岁运助起何边（须大运流年）；③「为命元则夀为官印则贵
 * 为财则富」分层吉断（定性注记不评总分）；④四杂局（三合四杂细法）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongCyHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongCyReport {
  hits: MingTongCyHit[];
  summary: string | null;
}

const CY_Q1 = '是故得局朝元非富则贵犯垣破局非夭则贫';
const CY_Q2 = '得失均兼进退仍复';

const CY_CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const CY_ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const CY_KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };

// 三合局：五行 → [三支 + 对冲局三支]
const SANHE: Record<string, { ju: string[]; po: string[] }> = {
  木: { ju: ['亥', '卯', '未'], po: ['申', '子', '辰'] },
  火: { ju: ['寅', '午', '戌'], po: ['亥', '卯', '未'] },
  金: { ju: ['巳', '酉', '丑'], po: ['寅', '午', '戌'] },
  水: { ju: ['申', '子', '辰'], po: ['寅', '午', '戌'] },
};
const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const XING: Record<string, string> = { 子: '卯', 卯: '子', 寅: '巳', 巳: '申', 申: '寅', 丑: '戌', 戌: '未', 未: '丑', 辰: '辰', 午: '午', 酉: '酉', 亥: '亥' };

export function assessMingTongChaoYuan(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongCyReport {
  const empty: MingTongCyReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayWu = CY_ZHU[dayGan];

  const hits: MingTongCyHit[] = [];
  // B2454 诚实修复：SANHE 仅木火金水四局（正统三合局无土——土为四库辰戌丑未），
  // 土日主此前 SANHE['土']=undefined → sh.ju 崩溃 → runner catch 静默吞掉整个综合报告（含李虚中断语，b544 接线锁击穿）。
  // 修复：无局五行跳过得局/破局判定（juComplete 恒 false），朝元/犯垣逻辑照常（判据与五行无关，语证同源）。
  const sh = SANHE[dayWu];
  const juCount = sh ? new Set(zhis.filter((z) => sh.ju.includes(z))).size : 0;
  const juComplete = sh !== undefined && juCount === 3;
  // ④破局：对局支冲中局支（如寅冲申子辰局之申——一冲即破）
  const poZhi = sh
    ? zhis.find((z) => sh.po.includes(z) && zhis.some((z2) => CHONG[z] === z2 && sh.ju.includes(z2)))
    : undefined;
  const juBroken = poZhi !== undefined;

  if (juComplete && !juBroken) {
    hits.push({
      rank: '得局',
      verdict: `得局——日主${dayWu}三合局${sh.ju.join('')}三支全（得局非富则贵）`,
      quote: CY_Q1,
    });
  }

  // ②朝元/③犯垣：四柱支含日主同气支（本元）且无冲刑尅破
  const tongQiZhi = zhis.filter((z) => CY_CANG[z] && CY_ZHU[CY_CANG[z]] === dayWu);
  for (const z of tongQiZhi) {
    const chongPo = zhis.some((z2, i) => zhis.indexOf(z) !== i && CHONG[z2] === z);
    const xingPo = zhis.some((z2, i) => zhis.indexOf(z) !== i && XING[z2] === z);
    const kePo = gans.some((g, i) => i !== 2 && CY_KE[CY_ZHU[g]] === dayWu && CY_ZHU[g] === CY_KE[dayWu]);
    if (chongPo || xingPo || kePo) {
      hits.push({
        rank: '犯垣',
        verdict: `犯垣——同气支${z}被${chongPo ? '冲' : xingPo ? '刑' : '尅'}破（犯垣非夭则贫；得半福减）`,
        quote: CY_Q1,
      });
    } else {
      hits.push({
        rank: '朝元',
        verdict: `朝元——同气支${z}无冲刑尅破（本元朝元为命元之助）`,
        quote: CY_Q1,
      });
    }
    break; // 只判首一同气支（避免重复）
  }

  // 得失均兼：局成而又有破支在（一成一败）
  if (juComplete && juBroken) {
    hits.push({
      rank: '得失均兼',
      verdict: `得失均兼——${dayWu}局${sh.ju.join('')}成而${poZhi}破支冲局（一成一败进退仍复）`,
      quote: CY_Q2,
    });
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋朝元篇（定性注记不评总分）：得局/朝元/犯垣/破局/得失均兼';
  return { hits, summary };
}
