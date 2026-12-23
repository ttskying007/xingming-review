/**
 * B3071 三命通会·造化论批二（6 判）+ 人鉴论批二（3 判）——补遗
 *
 * 语证：造化论段起于「造防论」（防=化 OCR 形讹）@现行语料 468980 附近（B2139 同段现行坐标）；
 *       人鉴论段紧接造化论后（B2141 同段现行坐标）。B2139 已装 4 判/B2141 已装 5 判，本批为真缺口补遗。
 *
 * 【造化论批二 6 判】
 * ①马头带剑=驿马支（SANHE_TABLE.yima，年/日支三合组单源）所在柱干为庚辛——「威镇边疆」
 *   （宽口径诚实注记：通会原文未限午，协纪辨方书方有马头带剑在午说，按驿马逢金注记）；
 * ②勾绞编配=勾或绞支在柱+三刑对组在柱——「勾绞叠于三刑应是频遭编配」
 *   （勾绞支按年支±3 辰双算：B764 口径阳男阴女勾=前三辰绞=后三辰，性别未入参→双基准诚实注记）；
 * ③咸池日宫=咸池支（年/日支组单源）==日支——「咸池更会日宫缘妻致富」；
 * ④鼓盆之煞=日支（妻宫）==日干十二长生绝位——「绝宫为鼓盆之煞」；
 * ⑤胎宫白虎=日支或时支==日干十二长生胎位——「胎宫为白虎之神」；
 * ⑥嗣续空虚=空亡支（dayKong 复用）临时支（嗣续之宫）——「时值空虚其子纵有不肖」
 *   （同段并列句「天空临嗣续之宫永歳损成家之子」同义并入 verdict）。
 *
 * 【人鉴论批二 3 判】
 * ⑦官在禄乡=正官透+坐支==官干之禄位（LU_LOCAL 单源复用）——「伊尹负阿衡之位」；
 * ⑧夹官夹贵=日时两支相邻夹（中间支）为官五行支或天乙贵人支（TIANYI_LOCAL 复用；xinjing_1 时日夹禄同构）——「峻宇雕梁」；
 * ⑨妻位犯煞=日支为羊刃支（YANGREN_LOCAL 复用）或六害对（HAI_LOCAL）——「鸾之孤而鹄之寡」。
 *
 * 【登记不装（诚实化）】
 * ·「羊刃临于五鬼定须重犯徒流」——「五鬼」义未核（官鬼第五位/五鬼关？无结构锚）；
 * ·「桃花若逢帝座因色亡身」——「帝座」义未核；
 * ·「夀永年髙皆是禄临帝旺」——「禄临帝旺」结构未核（禄星临帝旺位无表）；
 * ·「登仕途者莫逢吞防/当兵权者勿遇天中」——吞啗/天中（=空亡异名）判据泛，空亡域 B2139 已装；
 * ·五行体性句群（水济江湖/壬癸慈祥/火盛丙丁/金早会庚辛/镇土重亲戊巳等）——评分制体性域（B3030/B3031 十干体性论已布注记面）；
 * ·「木繁无金斵削/火炎无水陶镕/土重无木疏通/金坚无火鍜链」——五行偏枯无制，与 B2297 xinjing_ge 五行权贵句同型登记（完足克泄条件需旺度表）；
 * ·「金脆火炎多则损巳/木柔金重利则伤身/水清不假土多/土弱不禁木盛/火强燥而防水既济」——互盛互损句群登记（同上）；
 * ·「庚行丙地祷尔于祗/壬入戊乡胡不遄死」——行运域（丙地/戊乡=岁运）维持；
 * ·「三元助墓库之中子之好学」——「三元」义未核；
 * ·「大屈者贵乎卑伸/荣辱穷通不言而喻」——方法论句无结构锚；
 * ·「华葢逢空偏宜僧道/学堂遇贵惟利师儒」——华盖逢空=xinjing_3 B3070 僧道孤寡域已并（空亡路第二触发路）；学堂=liushi_rishiduan 六丁己酉时已装（特例域）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { SANHE_TABLE } from './shensha_calc.ts';
import { TIANYI_LOCAL, YANGREN_LOCAL, LU_LOCAL } from './bazi_xinjing_3.ts';
import { dayKong } from './bazi_luoyi_2.ts';

export interface Zaohua2Hit { rank: string; seg: '造化论' | '人鉴论'; verdict: string; quote: string; }
export interface Zaohua2Report { hits: Zaohua2Hit[]; summary: string; }

const ZHI_SEQ = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const GAN_WUXING: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_WUXING: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 子: '水', 亥: '水' };
/** 十二长生：绝位/胎位（阳干顺行阴干逆行，通行口径） */
const JUE_LOCAL: Record<string, string> = { 甲: '申', 乙: '亥', 丙: '亥', 丁: '子', 戊: '亥', 己: '子', 庚: '寅', 辛: '卯', 壬: '巳', 癸: '午' };
const TAI_LOCAL: Record<string, string> = { 甲: '酉', 乙: '申', 丙: '子', 丁: '亥', 戊: '子', 己: '亥', 庚: '卯', 辛: '寅', 壬: '午', 癸: '巳' };
const SAN_XING_PAIRS = [['寅', '巳'], ['巳', '申'], ['丑', '戌'], ['戌', '未']] as const;
const HAI_LOCAL: Record<string, string> = { 子: '未', 丑: '午', 寅: '巳', 卯: '辰', 申: '亥', 酉: '戌' };

export function assessZaohua2(pillars: PillarLite[], dayGan: string): Zaohua2Report {
  const hits: Zaohua2Hit[] = [];
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const yZhi = zhis[0], dZhi = zhis[2];

  // ── 造化论 ──
  // ①马头带剑：驿马支在柱+该柱干金
  for (const grpFirst of Object.keys(SANHE_TABLE.yima)) {
    if (![yZhi, dZhi].includes(grpFirst)) continue;
    const ma = SANHE_TABLE.yima[grpFirst];
    const idx = zhis.indexOf(ma);
    if (idx >= 0 && GAN_WUXING[gans[idx]] === '金') {
      hits.push({ rank: '马头带剑', seg: '造化论', verdict: `驿马${ma}坐金干${gans[idx]}——威镇边疆（驿马逢金宽口径，通会原文未限午）`, quote: '马头带劒威镇边疆' });
      break;
    }
  }

  // ②勾绞编配：勾绞支（年支±3 双算）+三刑对组
  const yI = ZHI_SEQ.indexOf(yZhi);
  const gjSet = new Set([ZHI_SEQ[(yI + 3) % 12], ZHI_SEQ[(yI + 9) % 12]]);
  const gjIn = [...gjSet].filter((z) => zhis.includes(z));
  const hasSanxing = SAN_XING_PAIRS.some(([a, b]) => zhis.includes(a) && zhis.includes(b));
  if (gjIn.length > 0 && hasSanxing) {
    hits.push({ rank: '勾绞编配', seg: '造化论', verdict: `勾绞${gjIn.join('')}在柱（年支±3 双基准，性别未定）叠三刑——频遭编配`, quote: '勾绞叠于三刑应是频遭编配' });
  }

  // ③咸池日宫：咸池支==日支
  const taohuaOf = (z: string): string | null => {
    for (const grp of [['寅', '午', '戌', '卯'], ['申', '子', '辰', '酉'], ['巳', '酉', '丑', '午'], ['亥', '卯', '未', '子']] as const) {
      if ((grp.slice(0, 3) as readonly string[]).includes(z)) return grp[3];
    }
    return null;
  };
  for (const g of [yZhi, dZhi]) {
    const th = taohuaOf(g);
    if (th && th === dZhi) {
      hits.push({ rank: '咸池日宫', seg: '造化论', verdict: `咸池${th}更会日宫（日支）——缘妻致富`, quote: '咸池更会日宫縁妻致富' });
      break;
    }
  }

  // ④鼓盆之煞：日支==日干绝位
  if (dZhi === JUE_LOCAL[dayGan]) {
    hits.push({ rank: '鼓盆之煞', seg: '造化论', verdict: `日支${dZhi}为日干绝宫（妻宫坐绝）——鼓盆之煞，妻缘薄`, quote: '绝宫为鼓盆之煞' });
  }

  // ⑤胎宫白虎：日支或时支==日干胎位
  if (TAI_LOCAL[dayGan] === dZhi || TAI_LOCAL[dayGan] === zhis[3]) {
    hits.push({ rank: '胎宫白虎', seg: '造化论', verdict: `${TAI_LOCAL[dayGan]}为日干胎宫，落${TAI_LOCAL[dayGan] === dZhi ? '日支' : '时支'}——胎宫白虎之神`, quote: '胎宫为白虎之神' });
  }

  // ⑥嗣续空虚：空亡临时支
  const kong = dayKong(pillars, dayGan);
  if (kong.includes(zhis[3])) {
    hits.push({ rank: '嗣续空虚', seg: '造化论', verdict: `空亡${zhis[3]}临时支（嗣续之宫）——时值空虚其子纵有不肖；天空临嗣续之宫永歳损成家之子`, quote: '时值空虚其子纵有不肖' });
  }

  // ── 人鉴论 ──
  // ⑦官在禄乡：正官透+坐支==官干禄位
  for (let i = 0; i < 4; i++) {
    if (LU_LOCAL[gans[i]] === zhis[i]) {
      // 坐禄位柱：再验该干为日干正官（克我者且异阴阳）
      const dw = GAN_WUXING[dayGan], ow = GAN_WUXING[gans[i]];
      const keMe = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' }[dw]!;
      const yangD = '甲丙戊庚壬'.includes(dayGan), yangO = '甲丙戊庚壬'.includes(gans[i]);
      if (ow === keMe && yangD !== yangO) {
        hits.push({ rank: '官在禄乡', seg: '人鉴论', verdict: `正官${gans[i]}自坐${zhis[i]}禄位——伊尹阿衡之贵`, quote: '官在禄乡伊尹负阿衡之位' });
        break;
      }
    }
  }

  // ⑧夹官夹贵：日时支夹（中间支）=官五行支或天乙支
  const guanW = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' }[GAN_WUXING[dayGan]]!;
  const tianyi = TIANYI_LOCAL[dayGan] || [];
  const dI = ZHI_SEQ.indexOf(dZhi), hI = ZHI_SEQ.indexOf(zhis[3]);
  if (Math.abs(dI - hI) === 2) {
    const mid = ZHI_SEQ[(Math.min(dI, hI) + 1) % 12];
    if (ZHI_WUXING[mid] === guanW || tianyi.includes(mid)) {
      hits.push({ rank: '夹官夹贵', seg: '人鉴论', verdict: `日时支夹${mid}（${ZHI_WUXING[mid] === guanW ? '官星位' : '天乙贵'}）——峻宇雕梁`, quote: '夹官夹贵日时值而峻宇雕梁' });
    }
  }

  // ⑨妻位犯煞：日支=本命羊刃支（按日干查）或六害对
  const yr = YANGREN_LOCAL[dayGan];
  const haiPair = zhis.some((z) => z !== dZhi && (HAI_LOCAL[z] === dZhi || HAI_LOCAL[dZhi] === z));
  if (yr === dZhi || haiPair) {
    hits.push({ rank: '妻位犯煞', seg: '人鉴论', verdict: `日支${dZhi}坐${yr === dZhi ? '本命羊刃' : '六害对'}——妻位犯煞，鸾孤鹄寡`, quote: '妻位犯煞伤鸾之孤而鹄之寡' });
  }

  return { hits, summary: '造化论批二（马头带剑/勾绞编配/咸池日宫/鼓盆之煞/胎宫白虎/嗣续空虚）+人鉴论批二（官在禄乡/夹官夹贵/妻位犯煞）——结构域定性注记不评总分' };
}
