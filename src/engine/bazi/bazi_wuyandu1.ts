/**
 * B2169 三命通会·五言独歩批一（5 判据·结构域）
 * 语证：@464400~ 段——①「建禄生提月　　财官喜透天　　不宜身再旺惟喜茂财源」（月支=日干禄+财或官透；身旺/岁运不评）
 * ②「甲乙若逢申　　煞印暗相生　　木旺金逢旺冠袍必挂身」（日干甲/乙+支含申）
 * ③「二子不冲午　　二寅不冲申　　二午不冲子二申不冲寅」（计数注记：二不冲一，四组合）
 * ④「得一分三格　　财官印绶全　　运中逢尅破一命防黄泉」（财官印均透，尅破岁运不评）
 * ⑤「隂日朝阳格　　无根月建辰　　西方还有贵干怕火来侵」（六辛朝阳：日干辛+时柱戊子；月建辰/岁运不评）。
 * 排重注记：时上偏财忌比肩（B2163）、八月官星（B2165）不重复实装；时上胞胎/时上一位贵（藏干域）诚实不实装。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { shiShen } from './bazi_jingfang_1.ts';

export interface Wuyandu1Hit { rank: string; verdict: string; quote: string; }
export interface Wuyandu1Report { hits: Wuyandu1Hit[]; summary: string | null; }

const LU: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 戊: '巳', 丁: '午', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

export function assessWuyandu1(pillars: PillarLite[], dayGan: string): Wuyandu1Report {
  const empty: Wuyandu1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const hits: Wuyandu1Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const others = gans.filter((g, i) => i !== 2);
  // ① 建禄生提月 财官喜透天
  const luZhi = LU[dayGan];
  if (luZhi && pillars[1].zhi === luZhi) {
    const hasCai = others.some((g) => {
      const ss = shiShen(dayGan, g);
      return ss === '正财' || ss === '偏财';
    });
    const hasGuan = others.some((g) => shiShen(dayGan, g) === '正官');
    if (hasCai || hasGuan) {
      push('建禄喜财官透天', '建禄生提月，财官喜透天（不宜身再旺，惟喜茂财源）', '建禄生提月　　财官喜透天　　不宜身再旺惟喜茂财源');
    }
  }
  // ② 甲乙若逢申 煞印暗相生
  if ((dayGan === '甲' || dayGan === '乙') && zhis.includes('申')) {
    push('甲乙逢申煞印暗生', '甲乙若逢申，煞印暗相生，木旺金逢旺冠袍必挂身', '甲乙若逢申　　煞印暗相生　　木旺金逢旺冠袍必挂身');
  }
  // ③ 二不冲一（四组合注记）
  const cnt = (z: string) => zhis.filter((x) => x === z).length;
  if (cnt('子') >= 2 && cnt('午') === 1) push('二子不冲午', '二子不冲午（二不冲一）', '二子不冲午　　二寅不冲申　　二午不冲子二申不冲寅');
  if (cnt('寅') >= 2 && cnt('申') === 1) push('二寅不冲申', '二寅不冲申（二不冲一）', '二子不冲午　　二寅不冲申　　二午不冲子二申不冲寅');
  if (cnt('午') >= 2 && cnt('子') === 1) push('二午不冲子', '二午不冲子（二不冲一）', '二子不冲午　　二寅不冲申　　二午不冲子二申不冲寅');
  if (cnt('申') >= 2 && cnt('寅') === 1) push('二申不冲寅', '二申不冲寅（二不冲一）', '二子不冲午　　二寅不冲申　　二午不冲子二申不冲寅');
  // ④ 财官印绶全
  if (others.length > 0) {
    const ssList = others.map((g) => shiShen(dayGan, g));
    const hasCai = ssList.some((s) => s === '正财' || s === '偏财');
    const hasGuan = ssList.some((s) => s === '正官');
    const hasYin = ssList.some((s) => s === '正印' || s === '偏印');
    if (hasCai && hasGuan && hasYin) {
      push('财官印绶全', '得一分三格，财官印绶全（运中逢尅破一命防黄泉，岁运域不评）', '得一分三格　　财官印绶全　　运中逢尅破一命防黄泉');
    }
  }
  // ⑤ 六辛朝阳（隂日朝阳格）
  if (dayGan === '辛' && pillars[3].gan === '戊' && pillars[3].zhi === '子') {
    push('隂日朝阳格', '六辛朝阳（无根月建辰，西方还有贵，干怕火来侵不评）', '隂日朝阳格　　无根月建辰　　西方还有贵干怕火来侵');
  }
  const summary = hits.length > 0 ? '五言独歩批一命中 ' + hits.length + ' 条（B2169 简化口径）' : null;
  return { hits, summary };
}
