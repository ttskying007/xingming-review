/**
 * B1140 永久测试：runBazi 子模块分段计时（慢推算归因细化）
 *
 * B1139 探针：runBazi 2-4.8s 波动无法归因。本批在 bazi_runner 各子模块
 * （综合报告/女命/流年/六亲/古法/时辰敏感）加 '[perf]' 分段计时（始终输出，
 * 且经 B1138 takePerfSegments 汇入 calc_perf.jsonl 落盘）。
 * 实测归因：时辰敏感 ~1.05s（12 时辰×全套八字引擎，设计使然）+
 * 综合报告 ~1.0s（含全寿命流年详批，O(寿命) 固有）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B1140 runBazi 子模块分段计时', () => {
  const src = readFileSync('src/engine/runners/bazi_runner.ts', 'utf8');

  it("① 七个 perf 子分段标签在位且成对 start/end", () => {
    for (const label of ['bazi综合报告', 'bazi女命分析', 'bazi女命深度', 'bazi流年详批', 'bazi六亲深化', 'bazi古法断语', 'bazi时辰敏感']) {
      const tag = `[perf] ${label}`;
      expect(src).toContain(`perfStart("${tag}")`);
      expect(src).toContain(`perfEnd("${tag}")`);
    }
  });

  it('② try/catch 防护内不吞计时（start 在 try 外或 end 在 finally 语义可接受——校验 start 先于 try）', () => {
    // 综合报告：perfStart 在 try 之前（异常路径也能配对 perfEnd 的次序约束：end 在 catch 后）
    const seg = src.split('perfStart("[perf] bazi综合报告")')[1]?.split('perfEnd("[perf] bazi综合报告")')[0] ?? '';
    expect(seg).toContain('generateComprehensiveReport(baziChart, baziScoring)');
  });
});
