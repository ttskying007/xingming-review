/**
 * B2109 金鼎神秘赋批二十（妻子段逐干细表 5 判据）
 * 语证①@451790「年合日时犯戊癸决主三妻」②@451801「甲逢二巳到巳午不止两妇」③@451812「丙逢重辛居酉子多招妾」④@451823「庚与乙合生卯午定有偏房」⑤@451834「壬逢重丁在巳酉重婚别室」⑥@451845「阳合隂盛妻双立」⑦@451852「阳合隂衰妻再娶」
 * 段锚：@451776「若论得力不得力」~@451858「妻再娶」。
 * 判据口径：逐干细表（年柱干/支与日柱条件组合，语证原文口径）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding20Hit { rank: string; verdict: string; quote: string; }
export interface Jinding20Report { hits: Jinding20Hit[]; summary: string | null; }

const GAN_SEQ = '甲乙丙丁戊己庚辛壬癸';

export function assessJinding20(pillars: PillarLite[], dayGan: string): Jinding20Report {
  const empty: Jinding20Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const hits: Jinding20Hit[] = [];
  const yGan = pillars[0].gan, yZhi = pillars[0].zhi;
  const mZhi = pillars[1].zhi;
  const dZhi = pillars[2].zhi;
  const hGan = pillars[3].gan, hZhi = pillars[3].zhi;
  const allZhis = [yZhi, mZhi, dZhi, hZhi];
  const otherGans = [pillars[1].gan, hGan]; // 非日干、非年干（用于「重X」计数：月/时干）
  // ①年合日时犯戊癸：年干戊/癸 与 日干或时干 互合（戊癸合）→ 三妻
  if ((yGan === '戊' && (dayGan === '癸' || hGan === '癸')) || (yGan === '癸' && (dayGan === '戊' || hGan === '戊'))) {
    hits.push({ rank: '戊癸三妻', verdict: '年干' + yGan + '合日/时干（戊癸合）——决主三妻', quote: '年合日時犯戊癸決主三妻' });
  }
  // ②甲逢二巳到巳午：甲日（或年干甲）+ 巳支≥2 → 不止两妇
  const siCount = allZhis.filter((z) => z === '巳').length;
  if ((dayGan === '甲' || yGan === '甲') && siCount >= 2) {
    hits.push({ rank: '甲逢二巳', verdict: '甲见巳支' + siCount + '处——到巳午不止两妇', quote: '甲逢二巳到巳午不止兩婦' });
  }
  // ③丙逢重辛居酉子：丙日 + 辛透≥2（重辛）或（辛透+酉/子支在柱）→ 多招妾
  const xinCount = (otherGans.filter((g) => g === '辛').length) + (yGan === '辛' ? 1 : 0);
  if (dayGan === '丙' && (xinCount >= 2 || (xinCount >= 1 && (yZhi === '酉' || yZhi === '子' || mZhi === '酉' || mZhi === '子' || dZhi === '酉' || dZhi === '子' || hZhi === '酉' || hZhi === '子')))) {
    hits.push({ rank: '丙逢重辛', verdict: '丙日辛透' + xinCount + '处' + ((yZhi === '酉' || mZhi === '酉' || dZhi === '酉' || hZhi === '酉') ? '居酉' : '') + ((yZhi === '子' || mZhi === '子' || dZhi === '子' || hZhi === '子') ? '居子' : '') + '——多招妾', quote: '丙逢重辛居酉子多招妾' });
  }
  // ④庚与乙合生卯午：庚日+乙透（乙庚合）+ 卯/午支在柱 → 定有偏房
  const yiTou = yGan === '乙' || pillars[1].gan === '乙' || hGan === '乙';
  if (dayGan === '庚' && yiTou && allZhis.some((z) => z === '卯' || z === '午')) {
    hits.push({ rank: '庚乙偏房', verdict: '庚日乙透（乙庚合）' + (allZhis.includes('卯') ? '生卯' : '') + (allZhis.includes('午') ? '生午' : '') + '——定有偏房', quote: '庚與乙合生卯午定有偏房' });
  }
  // ⑤壬逢重丁在巳酉：壬日+丁透≥2（重丁）或（丁透+巳/酉支在柱）→ 重婚别室
  const dingCount = (otherGans.filter((g) => g === '丁').length) + (yGan === '丁' ? 1 : 0);
  if (dayGan === '壬' && (dingCount >= 2 || (dingCount >= 1 && (allZhis.includes('巳') || allZhis.includes('酉'))))) {
    hits.push({ rank: '壬重丁', verdict: '壬日丁透' + dingCount + '处' + (allZhis.includes('巳') ? '在巳' : '') + (allZhis.includes('酉') ? '在酉' : '') + '——重婚别室', quote: '壬逢重丁在巳酉重婚別室' });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批二十（定性注记不评总分）：逐干细表妻妾断（戊癸/甲巳/丙辛/庚乙/壬丁）';
  return { hits, summary };
}
