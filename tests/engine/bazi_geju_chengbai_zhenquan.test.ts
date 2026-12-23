/**
 * B220 永久测试：格局成败救应（《子平真诠》·论用神成败救应）
 *
 * 权威基准（docs/gj/txt/ziping_zhenquan.txt L110-113）：
 * 「何谓败？官逢伤克刑冲，官格败也；财轻比重，财透七煞，财格败也；印轻逢财，或身强印重而透煞，
 *  印格败也；食神逢枭，或生财露煞，食神格败也；七煞逢财无制，七煞格败也；伤官非金水而见官，
 *  或生财而带煞，或佩印而伤轻身旺，伤官格败也；阳刃无官煞，刃格败也」
 * 「成中有败，必是带忌；败中有成，全凭救应。何谓救应？如官逢伤而透印以解之……」
 *
 * 对拍锚点（真诠自带命例，四柱经 reverseSearchBirthBazi 校验后定格+成败判定）：
 *  - 贵格 12 例（原文皆「成」或位至一品丞相/状元/贵妃）：无破格因素误报；
 *    其中罗状元/章丞相两例真诠明文「会未成局化伤为财/化伤为财不作伤官见官」为用神变化层，
 *    引擎定格为正财格（实质取用一致），成败判定「成」一致。
 *  - 败例 3 例（合成盘按败因明文构造）：伤官见官/官逢伤/食神逢枭 → 判「败」。
 *  - 救例 1 例（官逢伤+透印）：「官逢伤而透印以解之」→ 判「败而救」。
 *
 * 红线说明：本层为判定性结论（成/败而救/败），无数值权重——不涉阈值拟合（红线 5 安全）；
 * 「财轻比重」党众≥3 为结构计数，明文「财轻比重」无比例表，诚实注记待例证细化。
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { reverseSearchBirthBazi } from '../../src/engine/bazi/bazi_reverse_birth';
import { calculateBazi, type BaziChart } from '../../src/engine/bazi/bazi_engine';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';

const GUI_CASES: Array<{ name: string; gz: string; wantGeju?: string }> = [
  { name: '史春芳', gz: '壬午 己酉 戊午 庚申', wantGeju: '伤官格' },
  { name: '孛罗平章', gz: '壬申 丙午 甲午 壬申', wantGeju: '伤官格' },
  { name: '蔡贵妃', gz: '己未 丙子 庚子 丙子', wantGeju: '伤官格' },
  { name: '都统制', gz: '丁酉 己酉 戊子 壬子', wantGeju: '伤官格' },
  { name: '郑丞相', gz: '丙申 己亥 辛未 己亥', wantGeju: '伤官格' },
  { name: '章丞相', gz: '甲子 壬申 己亥 辛未', wantGeju: '正财格' },
  { name: '罗状元', gz: '甲子 乙亥 辛未 戊子', wantGeju: '正财格' },
  { name: '秦龙图', gz: '己卯 丁丑 丙寅 庚寅', wantGeju: '伤官格' },
  { name: '穆同知', gz: '甲午 癸酉 庚寅 戊寅', wantGeju: '月刃格' },
  { name: '金丞相', gz: '庚戌 戊子 癸酉 癸亥', wantGeju: '建禄格' },
  { name: '张状元', gz: '甲子 丙寅 甲子 丙寅', wantGeju: '建禄格' },
  { name: '高太尉', gz: '庚午 乙酉 甲子 乙亥', wantGeju: '正官格' },
];

const BAI_CASES: Array<{ name: string; gz: string; wantBai: string; wantJiu?: string }> = [
  { name: '伤官见官(败)', gz: '丁卯 丙午 庚子 丙子', wantBai: '官逢刑冲' },
  { name: '官逢伤(败)', gz: '戊申 辛酉 甲辰 丁卯', wantBai: '官逢伤' },
  { name: '食神逢枭(败)', gz: '壬子 乙巳 甲子 丙寅', wantBai: '食神逢枭' },
  { name: '官逢伤透印(救)', gz: '癸亥 辛酉 甲辰 丁卯', wantBai: '官逢伤', wantJiu: '透印解伤' },
];

const cache = new Map<string, { geju: string; verdict: string; bai: string[]; jiu: string[] }>();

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

describe('B220 格局成败救应（真诠·成败救应章）', () => {
  beforeAll(async () => {
    for (const c of [...GUI_CASES, ...BAI_CASES]) {
      if (cache.has(c.gz)) continue;
      const chart = resolveChart(c.gz);
      if (!chart) throw new Error(`四柱反查失败: ${c.name} ${c.gz}`);
      const s = calculateBaziScoring(chart);
      const cb = s.gejuChengBai!;
      cache.set(c.gz, { geju: s.geJuName, verdict: cb.verdict, bai: cb.baiFactors, jiu: cb.jiuyingFactors });
    }
  }, 900000);

  it('真诠贵格 12 例：判「成」（无破格误报）', () => {
    for (const c of GUI_CASES) {
      const r = cache.get(c.gz)!;
      expect(r.verdict, `${c.name} ${c.gz} 判=${r.verdict} 败=[${r.bai}]`).toBe('成');
      if (c.wantGeju) expect(r.geju).toBe(c.wantGeju);
    }
  });

  it('败例：伤官见官/官逢伤/食神逢枭 → 判「败」且败因明文', () => {
    for (const c of BAI_CASES.filter((x) => !x.wantJiu)) {
      const r = cache.get(c.gz)!;
      expect(r.verdict, `${c.name} 判=${r.verdict} 败=[${r.bai}]`).toBe('败');
      expect(r.bai).toContain(c.wantBai);
    }
  });

  it('救例：官逢伤透印 → 判「败而救」+透印解伤', () => {
    const c = BAI_CASES.find((x) => x.wantJiu)!;
    const r = cache.get(c.gz)!;
    expect(r.verdict).toBe('败而救');
    expect(r.bai).toContain(c.wantBai);
    expect(r.jiu).toContain(c.wantJiu!);
  });
});
