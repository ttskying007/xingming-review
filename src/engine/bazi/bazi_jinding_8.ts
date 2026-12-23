/**
 * B2085 金鼎神秘赋批八（三命通会卷十二·金鼎神秘赋第八批六亲冲破段 4 判据 + 满盘印绶）
 * 语证①@450140「满盘印绶俱生身不贵即富」②@450151「年月并伤父母妻妾难为」
 * 语证③@450161「年时并伤怙恃继嗣不保」④@450193~450221「破命者少失双亲/破月者长尅昆季/破日者一身独立/破时者老无结果/破胎者母氏独当」
 * 判据（定性注记不评总分）：
 * ①满盘印绶——四柱天干印星（生日干五行）≥3（干为主，支藏不计）→不贵即富定性（格局域印重断语首批）。
 * ②年月并伤——年柱与月柱天干相克（年干克月干或月干克年干）→父母妻妾难为定性（六亲冲域首批）。
 * ③年时并伤——年柱与时柱天干相克→怙恃继嗣不保定性（六亲冲域首批）。
 * ④破X——日柱地支冲年支（破命：少失双亲）/冲月支（破月：长尅昆季）/自坐冲（破日：一身独立，日支与其余支互冲且无合解）/冲时支（破时：老无结果）；胎柱不在 PillarLite 四柱内，破胎诚实不实装。
 * 查重（2026-10-05）：印重——geju/shishen 域「满盘印绶不贵即富」断语首批；干克——shishen_lun 域——「年月并伤/年时并伤」六亲断语首批；地支冲——jinding_4 宅墓受煞（年冲日单点）/liushi_rishiduan——破命/破月/破日/破时四分断语首批。
 * 诚实不实装：①破胎（PillarLite 无胎柱）②官印弱强/禄马朝元鼎鼐神仙（@450300 批九候选）③财富段（@450430 批九候选）④甲逢酉位/乙到坤方等正官正印逐干贵位（@4503xx 批九候选）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding8Hit { rank: string; verdict: string; quote: string; }
export interface Jinding8Report { hits: Jinding8Hit[]; summary: string | null; }

const Q1 = '满盘印绶俱生身不贵即富';
const Q2 = '年月并伤父母妻妾难为';
const Q3 = '年时并伤怙恃继嗣不保';
const Q4 = '破命者少失双亲';
const Q4b = '破月者长尅昆季';
const Q4c = '破日者一身独立';
const Q4d = '破时者老无结果';

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_C = '子丑寅卯辰巳午未申酉戌亥';

export function assessJinding8(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinding8Report {
  const empty: Jinding8Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinding8Hit[] = [];
  const dWx = GAN_WX[dayGan];
  const yinWx = dWx === '木' ? '水' : dWx === '火' ? '木' : dWx === '土' ? '火' : dWx === '金' ? '土' : '金';
  // ①满盘印绶（干印≥3）
  const yinGan = gans.filter((g, i) => i !== 2 && GAN_WX[g] === yinWx).length;
  if (yinGan >= 3) {
    hits.push({ rank: '满盘印绶', verdict: '天干印星 ' + yinGan + ' 透——满盘印绶俱生身不贵即富定性', quote: Q1 });
  }
  // ②年月并伤（年干克月干或月干克年干）
  const kx = (a: string, b: string) => (GAN_WX[a] === '木' && GAN_WX[b] === '土') || (GAN_WX[a] === '土' && GAN_WX[b] === '水') || (GAN_WX[a] === '水' && GAN_WX[b] === '火') || (GAN_WX[a] === '火' && GAN_WX[b] === '金') || (GAN_WX[a] === '金' && GAN_WX[b] === '木');
  if (kx(gans[0], gans[1]) || kx(gans[1], gans[0])) {
    hits.push({ rank: '年月并伤', verdict: '年干' + gans[0] + '月干' + gans[1] + '相克——父母妻妾难为定性', quote: Q2 });
  }
  // ③年时并伤（年干克时干或时干克年干）
  if (kx(gans[0], gans[3]) || kx(gans[3], gans[0])) {
    hits.push({ rank: '年时并伤', verdict: '年干' + gans[0] + '时干' + gans[3] + '相克——怙恃继嗣不保定性', quote: Q3 });
  }
  // ④破命/破月/破日/破时（日支冲他支，六合解冲不计）
  const LIU_HE = ['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'];
  const chong = (a: string, b: string) => (ZHI_C.indexOf(a) + 6) % 12 === ZHI_C.indexOf(b);
  const he = (a: string, b: string) => LIU_HE.includes(a + b) || LIU_HE.includes(b + a);
  const others = [0, 1, 3];
  for (const i of others) {
    if (chong(zhis[2], zhis[i]) && !he(zhis[2], zhis[i])) {
      const label = i === 0 ? '破命' : i === 1 ? '破月' : '破时';
      const quote = i === 0 ? Q4 : i === 1 ? Q4b : Q4d;
      const verdict = i === 0 ? '日支冲年支——少失双亲定性' : i === 1 ? '日支冲月支——长尅昆季定性' : '日支冲时支——老无结果定性';
      hits.push({ rank: label, verdict, quote });
    }
  }
  // 破日：日支被其余支冲（反向）
  for (const i of others) {
    if (chong(zhis[i], zhis[2]) && !he(zhis[2], zhis[i])) {
      hits.push({ rank: '破日', verdict: '他支冲日支——一身独立定性', quote: Q4c });
      break;
    }
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批八（定性注记不评总分）：满盘印绶/年月并伤/年时并伤/破命破月破日破时';
  return { hits, summary };
}
