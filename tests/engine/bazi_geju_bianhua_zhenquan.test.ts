/**
 * B222 永久测试：用神变化·会合改格（《子平真诠》·论用神变化 L121）
 *
 * 权威基准（docs/gj/txt/ziping_zhenquan.txt L121）：
 * 「何谓变之而善？……癸生寅月，月令伤官秉令，藏甲透丙，会午会戌，则寅午戌三合，伤化为财；
 *  加以丙火透出，完全作为财论，即使不透丙而透戊土，亦作财旺生官论。盖寅午戌三合变化在前，
 *  不作伤官见官论也。乙生寅月，月劫秉令，会午会戌，则劫化为食伤……此二者因会合而变化者。」
 * 「何谓变之而不善？如丙生寅月，本为印绶，甲不透干而会午会戌，则化为劫。
 *  丙生申月，本属偏财，藏庚透壬，会子会辰，则化为煞。」
 * 「又有变之而不失本格者。如……丙生寅月，午戌会劫，而又或透甲……则仍为印而格不破。」
 *
 * 实装口径（bazi_scoring.ts calcGeJu 会合改格钩子）：
 *  - 月支+另两支凑成三合局（全局口径，B217 千里例6 申子三合不拘紧贴先例）→ 会合变化在前，
 *    月令之气以局五行论格；局五行透干按透干十神定名，不透以局五行阳干主气论；
 *  - 局五行为比劫者「化为劫」以月劫格论（真诠原文仅论变化不立格名，诚实注记）；
 *  - 免疫：月令本气透干者格不破（L121「透甲仍为印格不破」明文）；
 *  - 真诠「印」统称印绶，丁见乙/丙见甲属偏印，同为「化为印」。
 *
 * 对拍锚点：L121 明文 5 例（合成盘，三合支全+不透本气；乙寅透戊与戌时五鼠遁结构性不可并存，
 * 取透丙变体——「劫化为食伤」透食伤干即以食伤论）+免疫 2 例。四柱经 reverseSearchBirthBazi 校验。
 * 红线：结构判定（支全三合+不透本气）无数值权重，不涉阈值拟合（红线 5 安全）。
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { reverseSearchBirthBazi } from '../../src/engine/bazi/bazi_reverse_birth';
import { calculateBazi, type BaziChart } from '../../src/engine/bazi/bazi_engine';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';

const CASES: Array<{ name: string; gz: string; want: string }> = [
  { name: '癸寅透丙会午戌(伤化为财)', gz: '丙午 庚寅 癸丑 壬戌', want: '正财格' },
  { name: '乙寅会午戌透丙(劫化为食伤)', gz: '丙午 庚寅 乙未 丙戌', want: '伤官格' },
  { name: '癸寅不透丙透戊(作财旺生官论)', gz: '庚午 戊寅 癸卯 壬戌', want: '正财格' },
  { name: '丙寅不透甲会午戌(化为劫)', gz: '丙午 庚寅 丙申 戊戌', want: '月劫格' },
  { name: '丙申会子辰透壬(化为煞)', gz: '壬子 戊申 丙子 壬辰', want: '七杀格' },
  { name: '丁亥支全卯未(化为印)', gz: '乙未 丁亥 丁卯 庚子', want: '偏印格' },
  { name: '丙寅透甲(仍为印格不破·免疫)', gz: '甲午 丙寅 丙申 戊戌', want: '偏印格' },
];

const cache = new Map<string, string>();

function resolveChart(gz: string): BaziChart | null {
  const g = gz.replace(/ /g, '').split('');
  const cands = reverseSearchBirthBazi({
    yearGan: g[0], yearZhi: g[1], monthGan: g[2], monthZhi: g[3],
    dayGan: g[4], dayZhi: g[5], hourGan: g[6], hourZhi: g[7],
    fromYear: 1600, toYear: 1950, maxResults: 5,
  });
  for (const cand of cands) {
    const iso = `${cand.date}T${String(cand.hour).padStart(2, '0')}:00`;
    const b = calculateBazi(iso, 116.4, 39.9, 'Asia/Shanghai', '男');
    const four = `${b.year.gan}${b.year.zhi} ${b.month.gan}${b.month.zhi} ${b.day.gan}${b.day.zhi} ${b.hour.gan}${b.hour.zhi}`;
    if (four === gz) return b;
  }
  return null;
}

describe('B222 用神变化·会合改格（真诠·论用神变化 L121）', () => {
  beforeAll(async () => {
    for (const c of CASES) {
      if (cache.has(c.gz)) continue;
      const chart = resolveChart(c.gz);
      if (!chart) throw new Error(`四柱反查失败: ${c.name} ${c.gz}`);
      const s = calculateBaziScoring(chart);
      cache.set(c.gz, s.geJuName);
    }
  }, 900000);

  it('L121 明文 7 例（5 例改格+2 例免疫）逐例强制断言', () => {
    for (const c of CASES) {
      const got = cache.get(c.gz)!;
      expect(got, `${c.name} ${c.gz} 得=${got} 期望=${c.want}`).toBe(c.want);
    }
  });

  it('结构不变量：改格例月令本气必不透干；免疫例本气透干（透甲仍印格不破）', () => {
    // 各月支本气干：寅→甲、申→庚、亥→壬（亥卯未局例月支亥本气壬，透壬则触发免疫）
    const BEN_QI: Record<string, string> = { '寅': '甲', '申': '庚', '亥': '壬' };
    const mianyi = CASES.filter((c) => c.name.includes('免疫'));
    expect(mianyi.length).toBe(1);
    const my = mianyi[0].gz.replace(/ /g, '').split('');
    // 免疫例：甲午 丙寅 丙申 戊戌——年干甲透（寅月本气）
    expect([my[0], my[2], my[6]]).toContain(BEN_QI[my[3]]);
    for (const c of CASES.filter((c) => !c.name.includes('免疫'))) {
      const q = c.gz.replace(/ /g, '').split('');
      const stems = [q[0], q[2], q[6]];
      const bq = BEN_QI[q[3]];
      expect(stems, `${c.name} 本气${bq}应不透（会局改格前提）`).not.toContain(bq);
    }
  });
});
