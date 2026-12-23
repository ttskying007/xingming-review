/**
 * B1624 神峰通考·病源赋（L3028-3030）疾病域限域实装
 *
 * 模式：干组相冲克 / 五行克制偏重 → 疾病倾向断语（静态命局标注，非诊断）。
 * 限域口径：干对判据=四柱天干同时含该组（相冲克组逐字原文）；克制偏重判据=干支五行计数（同 B1608 口径，≥3 判重）。
 * 「寿元歌」域红线不触：本赋为疾病倾向，非死亡时序。
 * 原文权威：docs/gj/txt/shenfeng_tongkao.txt L3028-3030。
 */
import type { BaziChart } from './bazi_engine';
import { ZHI_CANG_GAN } from './bazi_engine';

export interface BingyuanRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface BingyuanResult {
  rules: BingyuanRule[];
  citations: string[];
  ruleBasis: '神峰通考·病源赋';
  coverageNote: string;
}

const TG_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

export function assessBingyuanFu(chart: BaziChart): BingyuanResult {
  const rules: BingyuanRule[] = [];
  const citations: string[] = [];
  const dayGan = chart.day?.gan ?? '';
  const gans = [chart.year?.gan, chart.month?.gan, chart.day?.gan, chart.hour?.gan]
    .filter(Boolean) as string[];
  const zhis = [chart.year?.zhi, chart.month?.zhi, chart.day?.zhi, chart.hour?.zhi]
    .filter(Boolean) as string[];
  const hasPair = (a: string, b: string) => gans.includes(a) && gans.includes(b);
  const wxCount = (wx: string) => {
    let n = gans.filter((g) => TG_WX[g] === wx).length;
    for (const z of zhis) for (const cg of ZHI_CANG_GAN[z] ?? []) if (TG_WX[cg] === wx) n++;
    return n;
  };
  const stemCount = (wx: string) => gans.filter((g) => TG_WX[g] === wx).length;

  const push = (id: string, hit: boolean, verdict: string, reason: string) => {
    rules.push({ id, hit, verdict, reason, citation: `L3030 ${verdict}` });
    if (hit) citations.push('L3030');
  };

  // 1. 甲庚乙辛，气损于肢——干含甲庚冲克对或乙辛冲克对
  {
    const pairs: string[] = [];
    if (hasPair('甲', '庚')) pairs.push('甲庚');
    if (hasPair('乙', '辛')) pairs.push('乙辛');
    push('甲庚乙辛', pairs.length > 0, '甲庚乙辛，气损于肢',
      pairs.length ? `天干含冲克对${pairs.join('、')}` : '天干无甲庚/乙辛冲克对');
  }
  // 2. 戊甲己乙，风中乎体——干含戊甲或己乙（木克土对）
  {
    const pairs: string[] = [];
    if (hasPair('戊', '甲')) pairs.push('戊甲');
    if (hasPair('己', '乙')) pairs.push('己乙');
    push('戊甲己乙', pairs.length > 0, '戊甲己乙，风中乎体',
      pairs.length ? `天干含木克土对${pairs.join('、')}` : '天干无戊甲/己乙对');
  }
  // 3. 木为金制，掌手之疾——金计数≥3 且天干含木
  {
    const jin = wxCount('金'); const mu = stemCount('木');
    push('木为金制', jin >= 3 && mu >= 1, '木为金制，不无掌手之儿童',
      `金五行计数${jin}（≥3 判制重），天干木${mu}`);
  }
  // 4. 火被水刑，失明之患——水计数≥3 且天干含火
  {
    const shui = wxCount('水'); const huo = stemCount('火');
    push('火被水刑', shui >= 3 && huo >= 1, '火被水刑，未免失明之子弟',
      `水五行计数${shui}（≥3 刑重），天干火${huo}`);
  }
  // 5. 土临甲乙，呕吐损胃——天干木≥2 且天干土≥1
  {
    const mu = stemCount('木'); const tu = stemCount('土');
    push('土临甲乙', mu >= 2 && tu >= 1, '土临甲乙，呕吐而损胃',
      `天干木${mu}（≥2 判木众）克天干土${tu}`);
  }
  // 6. 金见丙丁，衄血之征——天干含金且含丙/丁
  {
    const jin = stemCount('金'); const bingDing = gans.filter((g) => g === '丙' || g === '丁').length;
    push('金见丙丁', jin >= 1 && bingDing >= 1, '金见丙丁则衄血',
      `天干金${jin}、丙丁${bingDing}`);
  }
  // 7. 水败驼腰——天干水=1 且天干土≥2（孤立受克）
  {
    const shui = stemCount('水'); const tu = stemCount('土');
    push('水败驼腰', shui === 1 && tu >= 2, '水败则驼腰',
      `天干水${shui}孤立，天干土${tu}（≥2 判克重）`);
  }
  return {
    rules,
    citations: [...new Set(citations)],
    ruleBasis: '神峰通考·病源赋',
    coverageNote: '限域实装 7 条（干组冲克对+五行克制偏重，计数口径同 B1608）；「形远伤头偏/鬼土克眼昏/痴呆水遭死墓/暗哑值刑伤」语义两读登记不判；倾向提示非诊断（健康域诚实标注）',
  };
}
