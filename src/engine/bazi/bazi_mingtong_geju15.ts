/**
 * B2011 明通赋·格局十五篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第十七段·化格真假/贪合忘官/四偏格/拱贵拱禄/官印暗合）
 * 语证①（@430760）：「化之真者名公巨卿化之假者孤儿异姓」（注：甲己见巳未得地/丙辛见卯失地/戊癸见午得地）
 * 语证②（@431060）：「亦有贪合忘官如丁日见二三壬字丁独壬众一人不能胜众乃污合之士」（注）
 * 语证③（@431180）：「甲曲直丙炎上官高尅妻而不富戊从革庚润下职重嗣少而自贫」（注：甲亥卯未曲直/丙寅午戌炎上/戊巳酉丑从革/庚申子辰润下皆偏党福禄不全）
 * 语证④（@431590）：「拱贵拱禄为将相忌刑冲填实之凶」（注：癸卯庚申戊辰戊午拱巳禄/辛丑辛丑甲寅甲子有丑字填实却以辛为正官论/寅字冲申为冲开则拱不成）
 * 语证⑤（@431860）：「官印暗合天地其贵可知」（注：甲用辛官丙盛能暗合辛未为官用癸为印戊旺能暗合癸丑为印）
 * 判据（四柱结构可计算项·严格口径）：
 * ①化格真假——日干与邻干五合：柱见化神旺/库支→真化；柱无化神旺库支或见日干败地（丙卯例）→假化注记
 * ②贪合忘官——丁日+壬≥2（丁独壬众污合）
 * ③四偏格——甲日+亥卯未全（曲直）/丙日+寅午戌全（炎上）/戊日+巳酉丑全（从革）/庚日+申子辰全（润下）
 * ④拱贵拱禄——日支时支隔一位夹拱+拱字（日干禄支或天乙贵支）不在柱（填实破）+日时不互冲（冲开破）
 * ⑤官印暗合——甲日+辛官透+丙透（丙辛暗合护官）或甲日+癸印透+戊透（戊癸暗合护印）
 * 诚实不实装：①「乙庚入金局兼木自旺文仁武义双全/戊癸得火旺更水独旺」双条件细法；②「丁壬水火既济鱼水和同」意象评语；③注列命例推演（甲辰戊辰己巳辛未/戊申庚申癸亥戊午/壬子丁未丁巳丁未年支子冲出午/壬辰戊申己未己巳）；④福德隐藏（天月德/天乙在支）细法；⑤「四正合出辰戌丑未官禄」壬癸日四字全变通格。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongGj15Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongGj15Report {
  hits: MingTongGj15Hit[];
  summary: string | null;
}

const Q1 = '化之真者名公巨卿化之假者孤儿异姓';
const Q2 = '如丁日见二三壬字丁独壬众一人不能胜众';
const Q3 = '甲曲直丙炎上官高尅妻而不富戊从革庚润下职重嗣少而自贫';
const Q4 = '拱贵拱禄为将相忌刑冲填实之凶';
const Q5 = '官印暗合天地其贵可知';

// 五合→化神五行
const HE_HUA: Record<string, string> = {
  甲: '土', 己: '土', 乙: '金', 庚: '金', 丙: '水', 辛: '水', 丁: '木', 壬: '木', 戊: '火', 癸: '火',
};
// 化神旺/库支（真化得地证据）
const HUA_DI: Record<string, string[]> = {
  土: ['辰', '戌', '丑', '未', '巳', '午'],
  金: ['申', '酉', '丑', '巳'],
  水: ['亥', '子', '辰', '申'],
  木: ['寅', '卯', '未', '亥'],
  火: ['巳', '午', '寅', '戌'],
};
// 日干败地（失地证据，注例：丙火败于卯）
const BAI_DI: Record<string, string> = { 甲: '子', 乙: '午', 丙: '卯', 丁: '酉', 戊: '卯', 己: '酉', 庚: '午', 辛: '子', 壬: '巳', 癸: '巳' };
// 日干禄支（拱禄判）
const LU_ZHI: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
// 天乙贵人支（拱贵判）
const TIAN_YI: Record<string, string[]> = {
  甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'], 乙: ['子', '申'], 己: ['子', '申'],
  丙: ['亥', '酉'], 丁: ['亥', '酉'], 壬: ['卯', '巳'], 癸: ['卯', '巳'], 辛: ['午', '寅'],
};
const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };

export function assessMingTongGeJu15(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongGj15Report {
  const empty: MingTongGj15Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const zhiSet = new Set(zhis);
  const ganSet = new Set(gans);
  const dayZhi = zhis[2];
  const shiZhi = zhis[3];

  const hits: MingTongGj15Hit[] = [];

  // ①化格真假：日干五合邻干（月干/时干；隔位不合）+合字须独一（合字≥2则众不能胜乃污合不化）
  const hePartners = gans.filter((g, i) => (i === 1 || i === 3) && g !== dayGan && HE_HUA[g] === HE_HUA[dayGan]);
  const heAll = gans.filter((g, i) => i !== 2 && g !== dayGan && HE_HUA[g] === HE_HUA[dayGan]);
  if (HE_HUA[dayGan] && hePartners.length === 1 && heAll.length === 1) {
    const hua = HE_HUA[dayGan];
    const hasHuaDi = HUA_DI[hua].some((z) => zhiSet.has(z));
    const hasBaiDi = zhiSet.has(BAI_DI[dayGan]);
    if (hasHuaDi && !hasBaiDi) {
      hits.push({
        rank: '化格真',
        verdict: `化格真——${dayGan}日五合化${hua}+柱见${hua}旺库支（得地）不犯败地（化之真者名公巨卿）`,
        quote: Q1,
      });
    } else if (!hasHuaDi || hasBaiDi) {
      hits.push({
        rank: '化格假',
        verdict: `化格假——${dayGan}日五合化${hua}${hasBaiDi ? '+犯日干败地' : '+柱无化神旺库支'}（化之假者孤儿异姓；如丙辛合见卯为失地）`,
        quote: Q1,
      });
    }
  }

  // ②贪合忘官：丁日+壬≥2
  if (dayGan === '丁') {
    const renCount = gans.filter((g) => g === '壬').length;
    if (renCount >= 2) {
      hits.push({
        rank: '贪合忘官',
        verdict: `贪合忘官——丁日+壬字${renCount}透（丁独壬众一人不能胜众）乃污合之士无所卓立`,
        quote: Q2,
      });
    }
  }

  // ③四偏格：曲直/炎上/从革/润下
  const PIAN: Record<string, { name: string; set: string[] }> = {
    甲: { name: '曲直', set: ['亥', '卯', '未'] },
    丙: { name: '炎上', set: ['寅', '午', '戌'] },
    戊: { name: '从革', set: ['巳', '酉', '丑'] },
    庚: { name: '润下', set: ['申', '子', '辰'] },
  };
  if (PIAN[dayGan] && PIAN[dayGan].set.every((z) => zhiSet.has(z))) {
    hits.push({
      rank: `四偏格·${PIAN[dayGan].name}`,
      verdict: `四偏格·${PIAN[dayGan].name}——${dayGan}日+${PIAN[dayGan].set.join('')}三支全（偏党之局官高克妻不富/职重嗣少自贫）`,
      quote: Q3,
    });
  }

  // ④拱贵拱禄：日时夹拱+拱字不在柱+不互冲
  if (Math.abs(zhis.indexOf(dayZhi) - zhis.indexOf(shiZhi)) === 1 || dayZhi !== shiZhi) {
    // 日支与时支为四柱第 3/4 支，天然相邻位；夹拱=两支间隔一位（地支序差 2）
    const order = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const d = dayZhi, s = shiZhi;
    const di = order.indexOf(d), si = order.indexOf(s);
    if (Math.abs(di - si) === 2) {
      const mid = order[(di + si) / 2];
      const lu = LU_ZHI[dayGan];
      const tianYi = TIAN_YI[dayGan] || [];
      if (!zhiSet.has(mid) && (mid === lu || tianYi.includes(mid)) && CHONG[d] !== s) {
        hits.push({
          rank: mid === lu ? '拱禄' : '拱贵',
          verdict: `${mid === lu ? '拱禄' : '拱贵'}——日支${d}+时支${s}夹拱${mid}（${mid === lu ? `${dayGan}禄在${mid}` : `${dayGan}天乙贵在${mid}`}）+柱无${mid}填实+日时不互冲（忌刑冲填实之凶）`,
          quote: Q4,
        });
      }
    }
  }

  // ⑤官印暗合：甲日+辛官透+丙透 / 甲日+癸印透+戊透
  if (dayGan === '甲') {
    if (ganSet.has('辛') && ganSet.has('丙')) {
      hits.push({
        rank: '官印暗合·护官',
        verdict: '官印暗合·护官——甲日+辛官透+丙食神透（丙辛暗合辛官有护官星不伤）天地其贵可知',
        quote: Q5,
      });
    } else if (ganSet.has('癸') && ganSet.has('戊')) {
      hits.push({
        rank: '官印暗合·护印',
        verdict: '官印暗合·护印——甲日+癸印透+戊财透（戊癸暗合癸印有护福德隐藏）',
        quote: Q5,
      });
    }
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋格局十五篇（定性注记不评总分）：化格真假/贪合忘官/四偏格/拱贵拱禄/官印暗合';
  return { hits, summary };
}
