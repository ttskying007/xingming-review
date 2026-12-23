/**
 * B2345：渊海子平《继善篇》（yuanhai_ziping.txt @24143 起）续编 5 判（pian1~5 B2015-B2023 已装 25 判之补漏）
 *  - luMaTongXiang 禄马同乡：壬日+日/时支午（午藏丁财己官）→「六壬生临午位，号曰『禄马同乡』」
 *  - caiGuanShuangMei 财官双美：癸日+日/时支巳（巳藏戊官丙财）→「癸日生向巳宫，乃是『财官双美』」
 *  - jiaShaWeiQuan 假杀为权：帮身（比劫印干+支藏）≥3 + 七杀透≤1 →「身强杀浅，假杀为权」；附引「以杀化权，定显寒门贵客」
 *  - yiMeiHeSha 乙妹妻庚：甲日+庚杀透+乙透（乙庚合杀）→「甲以乙妹妻庚，凶为吉兆」
 *  - wuXingJiuYing 五行救应：克日主五行透干+救神透（六组映射）→「庚辛来伤甲乙，丙丁先见无危」等
 * 口径：透=年月时三干（getTenGod）；帮身=比肩劫财正印偏印（干+支藏）。
 * 诚实不装（查重结论）：主本不和（bazi_xiji_pian1 B1680 已装）/富屋贫人（zhengcai_lun 域）/杀重身轻（bazi_readings qiongtong 域）/时归日禄（pian1 ③）/衰旺化鬼/官印廊庙（pian1）/甲巳中正/丁壬淫讹（pian2）/巳亥损寿/庚寅遇丙（pian3）/阳水申位类（寿元玄断域）/太岁岁君类（岁运域）。
 */
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine.ts';

export interface Jishan6Note { verse: string; verdict: string; quote: string }

const JIUYING: Array<{ victim: string; ke: string; jiu: string; quote: string }> = [
  { victim: '甲乙', ke: '庚辛', jiu: '丙丁', quote: '庚辛来伤甲乙，丙丁先见无危' },
  { victim: '庚辛', ke: '丙丁', jiu: '壬癸', quote: '丙丁反剋庚辛，壬癸遇之不畏' },
  { victim: '戊己', ke: '甲乙', jiu: '庚辛', quote: '戊己愁逢甲乙，干头须要庚辛' },
  { victim: '戊己', ke: '壬癸', jiu: '甲乙', quote: '壬癸透露戊己，甲乙临之有救' },
  { victim: '丙', ke: '壬', jiu: '戊', quote: '壬来剋丙，须要戊字当头' },
  { victim: '丁', ke: '癸', jiu: '己', quote: '癸去伤丁，却喜己来相制' },
];

export function assessJishanPian6(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): Jishan6Note[] {
  const out: Jishan6Note[] = [];
  if (!dayGan || !pillars || pillars.length < 4) return out;
  const god = (g: string) => getTenGod(dayGan, g) || '';
  const tgs = [pillars[0]?.gan, pillars[1]?.gan, pillars[3]?.gan].filter((g) => g && g !== dayGan) as string[];
  const allGans = pillars.flatMap((p, i) => (i === 2 ? [] : [p.gan]).concat(ZHI_CANG_GAN[p.zhi] || []));

  if (dayGan === '壬' && (pillars[2]?.zhi === '午' || pillars[3]?.zhi === '午')) {
    const at = pillars[2]?.zhi === '午' ? '日' : '时';
    out.push({ verse: '禄马同乡', quote: '六壬生临午位，号曰『禄马同乡』', verdict: `壬日${at}支坐午（午藏丁财己官）——禄马同乡` });
  }
  if (dayGan === '癸' && (pillars[2]?.zhi === '巳' || pillars[3]?.zhi === '巳')) {
    const at = pillars[2]?.zhi === '巳' ? '日' : '时';
    out.push({ verse: '财官双美', quote: '癸日生向巳宫，乃是『财官双美』', verdict: `癸日${at}支坐巳（巳藏戊官丙财）——财官双美` });
  }
  const bang = allGans.filter((g) => ['比肩', '劫财', '正印', '偏印'].includes(god(g))).length;
  const shaTou = tgs.filter((g) => god(g) === '七杀');
  if (bang >= 3 && shaTou.length === 1) {
    out.push({ verse: '假杀为权', quote: '身强杀浅，假杀为权', verdict: `帮身${bang}次而七杀仅${shaTou.join('、')}一位透干——身强杀浅，假杀为权（以杀化权，定显寒门贵客）` });
  }
  if (dayGan === '甲' && tgs.includes('庚') && tgs.includes('乙')) {
    out.push({ verse: '乙妹妻庚', quote: '甲以乙妹妻庚，凶为吉兆', verdict: '甲日庚杀透而乙劫并透——乙庚合杀，凶为吉兆' });
  }
  for (const jy of JIUYING) {
    if (!jy.victim.includes(dayGan)) continue;
    const keTou = tgs.find((g) => jy.ke.includes(g) && ['七杀', '正官'].includes(god(g)));
    const jiuTou = tgs.find((g) => jy.jiu.includes(g));
    if (keTou && jiuTou) {
      out.push({ verse: '五行救应', quote: jy.quote, verdict: `克神${keTou}透伤日主而救神${jiuTou}透——${jy.quote.slice(0, 10)}` });
      break;
    }
  }
  return out;
}
