/**
 * B2293：渊海子平《六亲捷要歌》+《论父/母/兄弟姊妹/妻妾/子息》语证实装（docs/gj/txt/yuanhai_ziping.txt @17876+）
 * 判据：十神出现频次（年月时干+四支藏干，getTenGod）+ Wangshuai4D.total（身旺>=55/身弱<45）
 * + 日支藏干（坐下财官）+ 旬空（kongwangOfIdx60）。频次口径诚实标注同 B2291。
 * 诚实不装：夫妇相刑值退神（退神神煞未备）、印临桃花沐浴母外情（桃花位未核）、
 * 见庚剋兄见辛伤弟（六亲十神逐字映射日干限定）、杀临阳刃剋子（阳刃宫位联动复杂，归 yangren 域）。
 */
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine.ts';
import { JIAZI60_KW, kongwangOfIdx60 } from './bazi_kongwang.ts';

export interface LiuqinNote {
  domain: string;
  verse: string;
  verdict: string;
  quote: string;
}

export interface LiuqinInput {
  wsTotal: number;
  dayGan: string;
  pillars: Array<{ gan: string; zhi: string }>;
}

const Q = {
  J1: '分禄须伤主馈人比肩重叠损严亲',
  B1: '甲乙寅卯既多则兄弟姊妹夺财不和争斗是非',
  J2: '食神有寿妻多子',
  J3: '偏官多女少麒麟',
  J4: '乘旺伤官嗣必绝',
  J5: '中和印綬自荣身',
  F1: '偏财是父乃印綬之官星也',
  F2: '或临死绝冲刑之地主剋父也不然主离异不睦或疾病残伤',
  M1: '遇己丑未主剋母',
  M2: '如印长生主母慈淑寿长益和子母',
  W3: '日下月下坐财官主妻多内助更得妻财',
  W4: '偏财得位妾胜于妻',
  W5: '财多身弱妻反胜夫',
  W6: '财命有气妻妾和顺是得妻力',
  W7: '日坐空亡难为妻妾',
  W8: '官杀重见妻招干蛊可畏',
};

export function assessLiuqinJieyao(inp: LiuqinInput): LiuqinNote[] {
  const out: LiuqinNote[] = [];
  const { wsTotal, dayGan, pillars } = inp;
  if (!pillars || pillars.length < 4) return out;
  const stems = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const hidden: string[] = [];
  for (const p of pillars) for (const cg of ZHI_CANG_GAN[p.zhi] ?? []) hidden.push(cg);
  const cnt = (names: string[]) => {
    let n = 0;
    for (const g of [...stems, ...hidden]) if (names.includes(getTenGod(dayGan, g))) n++;
    return n;
  };
  const bi = cnt(['比肩', '劫财']);
  const shi = cnt(['食神']);
  const shang = cnt(['伤官']);
  const sha = cnt(['七杀']);
  const yin = cnt(['正印', '偏印']);
  const zhengCai = cnt(['正财']);
  const pianCai = cnt(['偏财']);
  const cai = zhengCai + pianCai;
  const guan = cnt(['正官', '七杀']);
  const strong = wsTotal >= 55;
  const weak = wsTotal < 45;
  const FQ = '（频次口径）';

  if (bi >= 3) {
    out.push({ domain: '兄弟/亲缘', verse: '比肩重叠', verdict: `比劫出现${bi}次——比肩重叠损严亲${FQ}`, quote: Q.J1 });
  }
  if (bi >= 4) {
    out.push({ domain: '兄弟', verse: '比劫夺财', verdict: `比劫${bi}次而财星${cai}次——兄弟姊妹夺财不和争斗是非${FQ}`, quote: Q.B1 });
  }
  if (shi >= 2) {
    out.push({ domain: '子息', verse: '食神有寿', verdict: `食神出现${shi}次——食神有寿妻多子${FQ}`, quote: Q.J2 });
  }
  if (sha >= 3) {
    out.push({ domain: '子息', verse: '偏官多女', verdict: `七杀出现${sha}次——偏官多女少麒麟${FQ}`, quote: Q.J3 });
  }
  if (shang >= 4) {
    out.push({ domain: '子息', verse: '伤官乘旺', verdict: `伤官出现${shang}次——乘旺伤官嗣必绝${FQ}`, quote: Q.J4 });
  }
  if (yin >= 2 && yin < 4) {
    out.push({ domain: '自身', verse: '印绶中和', verdict: `印星出现${yin}次（有而不旺）——中和印绶自荣身${FQ}`, quote: Q.J5 });
  }
  if (pianCai <= 1 && bi >= 3) {
    out.push({ domain: '父', verse: '偏财被劫', verdict: `偏财（父星）${pianCai}次而比劫${bi}次——比劫争夺父星，主剋父/离异不睦或疾病残伤${FQ}`, quote: Q.F2 });
  }
  if (pianCai >= 4) {
    out.push({ domain: '父', verse: '偏财生旺', verdict: `偏财出现${pianCai}次——偏财生旺得父之力，享父之福${FQ}`, quote: Q.F1 });
  }
  if (yin <= 1 && cai >= 4) {
    out.push({ domain: '母', verse: '财多剋印', verdict: `财星${cai}次而印星${yin}次——财多坏印剋母（遇财乡主剋母）${FQ}`, quote: Q.M1 });
  }
  if (yin >= 4) {
    out.push({ domain: '母', verse: '印旺母寿', verdict: `印星出现${yin}次——印旺主母慈淑寿长益和子母${FQ}`, quote: Q.M2 });
  }
  const dayHidden = ZHI_CANG_GAN[pillars[2].zhi] ?? [];
  const dayCaiGuan = dayHidden.some((g) => ['正财', '偏财', '正官', '七杀'].includes(getTenGod(dayGan, g)));
  if (dayCaiGuan) {
    out.push({ domain: '妻妾', verse: '坐下财官', verdict: `日支（${pillars[2].zhi}）藏财官——主妻多内助更得妻财${FQ}`, quote: Q.W3 });
  }
  if (pianCai > zhengCai) {
    out.push({ domain: '妻妾', verse: '偏财得位', verdict: `偏财${pianCai}次多于正财${zhengCai}次——偏财得位妾胜于妻${FQ}`, quote: Q.W4 });
  }
  if (weak && cai >= 4) {
    out.push({ domain: '妻妾', verse: '财多身弱', verdict: `财星${cai}次而日主弱——财多身弱妻反胜夫${FQ}`, quote: Q.W5 });
  }
  if (cai >= 3 && strong) {
    out.push({ domain: '妻妾', verse: '财命有气', verdict: `财星${cai}次而身强——财命有气妻妾和顺是得妻力${FQ}`, quote: Q.W6 });
  }
  if (guan >= 4) {
    out.push({ domain: '妻妾', verse: '官杀重见', verdict: `官杀出现${guan}次——官杀重见妻招干蛊可畏${FQ}`, quote: Q.W8 });
  }
  // 日支不可能落自身旬空：空亡以年柱旬查日支（夫妻宫落年空），与「日坐空亡难为妻妾」语境一致
  const gz = pillars[0].gan + pillars[0].zhi;
  const idx = JIAZI60_KW.indexOf(gz) / 2;
  if (idx >= 0 && idx < 60) {
    const [k1, k2] = kongwangOfIdx60(idx);
    if (pillars[2].zhi === k1 || pillars[2].zhi === k2) {
      out.push({ domain: '妻妾', verse: '日坐空亡', verdict: `年柱${gz}旬空（${k1}${k2}）落日支——日坐空亡难为妻妾`, quote: Q.W7 });
    }
  }
  return out;
}
