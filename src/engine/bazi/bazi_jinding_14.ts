/**
 * B2097 金鼎神秘赋批十四（艺术段 4 判据）
 * 语证①@450851「命遇徳秀犯刑冲小道可观」②@450862「时逢学堂见空亡多能可鄙」③@450873「乙庚化金于坎艮…戊癸居乎一宫此乃秀而不秀化而不成」④@450909「格局破损禄马不全」⑤@450925「生遇学堂」⑥@450971「天乙闲漫华葢叠逢」⑦@450989「必为九流艺业之人」
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding14Hit { rank: string; verdict: string; quote: string; }
export interface Jinding14Report { hits: Jinding14Hit[]; summary: string | null; }

const GAN_LIST = '甲乙丙丁戊己庚辛壬癸';
const ZHI_LIST = '子丑寅卯辰巳午未申酉戌亥';
// 德秀贵人（月支三合局五行之干）：寅午戌→丙丁 / 申子辰→壬癸 / 巳酉丑→庚辛 / 亥卯未→甲乙
const DEXIU: Record<string, string[]> = { 寅: ['丙', '丁'], 午: ['丙', '丁'], 戌: ['丙', '丁'], 申: ['壬', '癸'], 子: ['壬', '癸'], 辰: ['壬', '癸'], 巳: ['庚', '辛'], 酉: ['庚', '辛'], 丑: ['庚', '辛'], 亥: ['甲', '乙'], 卯: ['甲', '乙'], 未: ['甲', '乙'] };
const CHONG: Record<string, string> = { 子: '午', 午: '子', 卯: '酉', 酉: '卯', 寅: '申', 申: '寅', 巳: '亥', 亥: '巳', 辰: '戌', 戌: '辰', 丑: '未', 未: '丑' };
// 学堂（日干长生位）：甲亥乙午丙寅丁酉戊寅己酉庚巳辛子壬申癸卯
const XUETANG: Record<string, string> = { 甲: '亥', 乙: '午', 丙: '寅', 丁: '酉', 戊: '寅', 己: '酉', 庚: '巳', 辛: '子', 壬: '申', 癸: '卯' };
// 合化四对：化神五行+成化月支局
const HEHUA: Array<{ pair: string[]; zhi: string[]; name: string }> = [
  { pair: ['乙', '庚'], zhi: ['巳', '酉', '丑', '申'], name: '乙庚化金' },
  { pair: ['丁', '壬'], zhi: ['亥', '卯', '未', '寅'], name: '丁壬化木' },
  { pair: ['丙', '辛'], zhi: ['申', '子', '辰', '亥'], name: '丙辛化水' },
  { pair: ['戊', '癸'], zhi: ['寅', '午', '戌', '巳'], name: '戊癸化火' },
];
// 华盖（日支三合局查华盖支）：寅午戌→戌 / 申子辰→辰 / 巳酉丑→丑 / 亥卯未→未
const HUAGAI: Record<string, string> = { 寅: '戌', 午: '戌', 戌: '戌', 申: '辰', 子: '辰', 辰: '辰', 巳: '丑', 酉: '丑', 丑: '丑', 亥: '未', 卯: '未', 未: '未' };

function xunKong(dayGan: string, dayZhi: string): string[] {
  const gi = GAN_LIST.indexOf(dayGan);
  const zi = ZHI_LIST.indexOf(dayZhi);
  for (let m = 0; m < 6; m++) {
    const n = gi + 10 * m;
    if (n % 12 === zi) {
      const n0 = Math.floor(n / 10) * 10;
      return [ZHI_LIST[(n0 + 10) % 12], ZHI_LIST[(n0 + 11) % 12]];
    }
  }
  return [];
}

function hasXingChong(zhis: string[]): boolean {
  for (let i = 0; i < zhis.length; i++) for (let j = i + 1; j < zhis.length; j++) if (CHONG[zhis[i]] === zhis[j]) return true;
  for (const grp of [['寅', '巳', '申'], ['丑', '戌', '未']]) if (grp.every((z) => zhis.includes(z))) return true;
  if (zhis.includes('子') && zhis.includes('卯')) return true;
  for (const z of ['辰', '午', '酉', '亥']) if (zhis.filter((x) => x === z).length >= 2) return true;
  return false;
}

export function assessJinding14(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinding14Report {
  const empty: Jinding14Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayZhi = pillars[2].zhi;
  const hourZhi = pillars[3].zhi;
  const hits: Jinding14Hit[] = [];
  // ①德秀犯刑冲：月支德秀干透 + 柱内刑冲 ≥1 → 小道可观
  const dxGans = DEXIU[monthZhi] || [];
  const hasDexiu = gans.some((g) => dxGans.includes(g));
  if (hasDexiu && hasXingChong(zhis)) {
    hits.push({ rank: '德秀犯刑冲', verdict: '德秀（' + dxGans.join('') + '）透干而柱内犯刑冲——小道可观', quote: '命遇徳秀犯刑冲小道可观' });
  }
  // ②时逢学堂见空亡：时支=日干学堂支 + 空亡支在柱 → 多能可鄙
  const xtZhi = XUETANG[dayGan] || '';
  const kong = xunKong(dayGan, dayZhi);
  if (xtZhi && hourZhi === xtZhi && zhis.some((z) => kong.includes(z))) {
    hits.push({ rank: '学堂空亡', verdict: '时支' + hourZhi + '为学堂而逢空亡——多能可鄙', quote: '时逢学堂见空亡多能可鄙' });
  }
  // ③化不成：合化四对干在柱 + 月支不在化神局 → 秀而不秀化而不成
  for (const hh of HEHUA) {
    if (hh.pair.every((g) => gans.includes(g)) && !hh.zhi.includes(monthZhi)) {
      hits.push({ rank: '化而不成', verdict: hh.name + '而月支' + monthZhi + '不在化神局——秀而不秀', quote: '此乃秀而不秀化而不成' });
      break;
    }
  }
  // ④华盖叠逢：以日支起华盖，柱支中华盖支 ≥2 → 九流艺业之人
  const hgZhi = HUAGAI[dayZhi] || '';
  const hgCnt = hgZhi ? zhis.filter((z) => z === hgZhi).length : 0;
  if (hgCnt >= 2) {
    hits.push({ rank: '华盖叠逢', verdict: '华盖' + hgZhi + '叠现 ' + hgCnt + ' 位——天乙闲漫华盖叠逢，九流艺业之人', quote: '天乙闲漫华葢叠逢' });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批十四（定性注记不评总分）：德秀犯刑冲/学堂空亡/化而不成/华盖叠逢';
  return { hits, summary };
}
