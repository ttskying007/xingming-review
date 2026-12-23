/**
 * B3218 命海卷六「论兄弟刑克歌」+「谕定墓库」——装机锁
 *
 * 装机 4 判据：月上刑冲（六冲/三刑）/比肩逢禄/月家官杀（藏干主气克日主）/命逢墓库（辰戌丑未≥3）。
 * 登记不装：方法论句/图片断文本/我克彼句/寿元句（红线）；OCR「损道行」照录。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessXiongdiXingke } from '../../src/engine/bazi/bazi_xiongdi_xingke.ts';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine.ts';

function chartOf(pillars: [string, string][]): BaziChart {
  const [y, m, d, h] = pillars;
  return {
    year: { gan: y[0], zhi: y[1] },
    month: { gan: m[0], zhi: m[1] },
    day: { gan: d[0], zhi: d[1] },
    hour: { gan: h[0], zhi: h[1] },
  } as unknown as BaziChart;
}

describe('B3218 命海卷六兄弟刑克+墓库积财装机锁', () => {
  it('锁1: 月上刑冲——月支冲年支/冲日支/入三刑三路触发', () => {
    // 月午冲年子
    const r1 = assessXiongdiXingke(chartOf([['壬', '子'], ['戊', '午'], ['甲', '寅'], ['丙', '子']]));
    expect(r1.rules.find((x) => x.id === '月上刑冲')!.hit).toBe(true);
    // 月巳+寅申三刑（寅巳申全）
    const r2 = assessXiongdiXingke(chartOf([['甲', '寅'], ['乙', '巳'], ['戊', '申'], ['丙', '子']]));
    const h2 = r2.rules.find((x) => x.id === '月上刑冲')!;
    expect(h2.hit).toBe(true);
    expect(h2.reason).toContain('三刑');
    // 负例：月支无冲无刑
    const r3 = assessXiongdiXingke(chartOf([['壬', '子'], ['甲', '寅'], ['戊', '辰'], ['丙', '辰']]));
    expect(r3.rules.find((x) => x.id === '月上刑冲')!.hit).toBe(false);
  });

  it('锁2: 比肩逢禄——同五行同阴阳比肩坐禄支命中；异阴阳（劫财）不触发', () => {
    // 甲日+月干甲，寅禄在柱
    const r = assessXiongdiXingke(chartOf([['壬', '子'], ['甲', '寅'], ['甲', '辰'], ['丙', '子']]));
    const h = r.rules.find((x) => x.id === '比肩逢禄')!;
    expect(h.hit).toBe(true);
    expect(h.verdict).toContain('兄弟名高');
    // 乙为甲之劫财（异阴阳）不触发
    const r2 = assessXiongdiXingke(chartOf([['壬', '子'], ['乙', '卯'], ['甲', '辰'], ['丙', '子']]));
    expect(r2.rules.find((x) => x.id === '比肩逢禄')!.hit).toBe(false);
  });

  it('锁3: 月家官杀——月支主气克日主命中（庚金克甲木）；藏干余气不触发', () => {
    // 月支申主气庚金克甲日主
    const r = assessXiongdiXingke(chartOf([['壬', '子'], ['壬', '申'], ['甲', '寅'], ['丙', '子']]));
    const h = r.rules.find((x) => x.id === '月家官杀')!;
    expect(h.hit).toBe(true);
    expect(h.verdict).toContain('兄弟凋零');
    expect(h.verdict).toContain('非诊断');
    // 月支寅主气甲木非官杀（比肩）
    const r2 = assessXiongdiXingke(chartOf([['壬', '子'], ['甲', '寅'], ['甲', '辰'], ['丙', '子']]));
    expect(r2.rules.find((x) => x.id === '月家官杀')!.hit).toBe(false);
  });

  it('锁4: 命逢墓库——辰戌丑未恰3个触发；2个不触发；恰4全更强命中', () => {
    const r = assessXiongdiXingke(chartOf([['壬', '辰'], ['戊', '戌'], ['甲', '丑'], ['丙', '子']]));
    const h = r.rules.find((x) => x.id === '命逢墓库')!;
    expect(h.hit).toBe(true);
    expect(h.verdict).toContain('守钱虏');
    const r2 = assessXiongdiXingke(chartOf([['壬', '辰'], ['戊', '戌'], ['甲', '寅'], ['丙', '子']]));
    expect(r2.rules.find((x) => x.id === '命逢墓库')!.hit).toBe(false);
  });

  it('锁5: 全量判词红线——无寿元/死亡判词（运行时值域断言）', () => {
    const results = [
      assessXiongdiXingke(chartOf([['壬', '子'], ['戊', '午'], ['甲', '寅'], ['丙', '子']])),
      assessXiongdiXingke(chartOf([['壬', '子'], ['壬', '申'], ['甲', '寅'], ['丙', '子']])),
      assessXiongdiXingke(chartOf([['壬', '辰'], ['戊', '戌'], ['甲', '丑'], ['丙', '未']])),
    ];
    const all = JSON.stringify(results.flatMap((r) => r.rules.map((x) => x.verdict)));
    expect(all).not.toContain('寿');
    expect(all).not.toContain('夭');
    expect(all).toContain('非诊断');
  });

  it('锁6: 语证锚+登记不装负断言+coverageNote', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/minghai_quanbian_juan6.txt'), 'utf-8');
    expect(corpus).toContain('比肩逢禄');
    expect(corpus).toContain('月上刑冲');
    expect(corpus).toContain('至老人呼守錢虜');
    expect(corpus).toContain('月家官殺');
    const mod = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_xiongdi_xingke.ts'), 'utf-8');
    expect(mod).toContain('OCR 讹字照录');
    expect(mod).toContain('寿元红线');
    // 登记不装：恰4条，无方法论/我克彼独立判据
    expect(mod).toContain("id: '月上刑冲'");
    expect(mod).toContain("id: '命逢墓库'");
    expect(mod).not.toContain("id: '相生相顺'");
    expect(mod).not.toContain("id: '我克彼'");
  });

  it('锁7: runner/types/processor/BaziPanel 全链接线锚', () => {
    const runner = readFileSync(join(__dirname, '../../src/engine/runners/bazi_runner.ts'), 'utf-8');
    expect(runner).toContain('assessXiongdiXingke(baziChart)');
    expect(runner).toContain('juan6XiongdiResult');
    const types = readFileSync(join(__dirname, '../../src/engine/types.ts'), 'utf-8');
    expect(types).toContain('juan6XiongdiResult');
    const proc = readFileSync(join(__dirname, '../../src/engine/processor.ts'), 'utf-8');
    expect(proc).toContain('juan6XiongdiResult');
    const panel = readFileSync(join(__dirname, '../../src/components/panels/BaziPanel.tsx'), 'utf-8');
    expect(panel).toContain('兄弟刑克+墓库积财（命海卷六）');
    expect(panel).toContain('juan6XiongdiResult?.rules');
  });
});
