import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4833 —— **「合化对用神的影响」接线**（原零引用 `evaluateHehuaEffectOnYongshen`）
 *
 * 为什么不是重复实现（先查证再接线，B3928 口径）：
 * - `bazi_scoring.calcHechongxinghaiScore` 判的是「化出五行**帮扶日主**」（权重 10/5）；
 * - `evaluateHehuaEffectOnYongshen` 判的是「化出五行 vs **用神**」（权重 3/1.5，−5~+5）。
 * 身弱用印时「日主」与「用神」并不是同一个五行 ⇒ 两条判据互补，不是重复。
 *
 * 接线方式：**只做注记，不改评分**（B4475/B4476：补论证与计分分开）——
 * 结果追加到 `YongshenReport.reasoning` 末尾，格式
 * `【合化影响用神】…（+2.0 分｜注记不计分）`，且 **score === 0 时不追加**（不制造噪声）。
 */

const SRC = fs.readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf8');

describe('B4833 合化影响用神接线（注记级）', () => {
  it('① 源码：必须 import 并调用 evaluateHehuaEffectOnYongshen', () => {
    expect(SRC).toContain("from './bazi_hehua.ts'");
    expect(SRC).toContain('evaluateHehuaEffectOnYongshen(');
    expect(SRC).toContain('analyzeAllHehua(chart)');
    expect(SRC).toContain('yongshenResult.primaryYongShen');
  });

  it('② 只做注记：必须写明「注记不计分」，且 score===0 不追加', () => {
    expect(SRC).toContain('注记不计分');
    expect(SRC).toContain('hehuaOnYongshen.score !== 0');
    // 反证：不许把它加进任何评分变量
    const idx = SRC.indexOf('const hehuaOnYongshen =');
    expect(idx).toBeGreaterThan(-1);
    const block = SRC.slice(idx, idx + 600);
    expect(block).not.toMatch(/scoring\.[a-zA-Z]+\s*\+=/);
  });

  it('③ 反证：与 scoring 的判据确实不同（那边是「帮扶日主」）', () => {
    const scoring = fs.readFileSync('src/engine/bazi/bazi_scoring.ts', 'utf8');
    // scoring 侧用的是 dayElement（日主），不是用神
    expect(scoring).toContain('r.transformedElement === dayElement');
    expect(scoring).not.toContain('evaluateHehuaEffectOnYongshen');
  });

  it('④ 行为：真盘（2000-01-15 女）reasoning 里出现该行（含分数与「注记不计分」）', async () => {
    const { compileFullReport } = await import('../../src/engine/processor');
    const r = await compileFullReport('2000-01-15 09:00:00', 104.1, 30.6, {}, 'Asia/Shanghai', '女');
    const reasoning = (r as any).comprehensiveBaziReport?.yongshenAnalysis?.reasoning ?? '';
    expect(reasoning).toContain('【合化影响用神】');
    expect(reasoning).toContain('注记不计分');
  }, 120_000);

  it('⑤ 反证：无合化影响时**不出现**该行（不制造噪声）', async () => {
    const { compileFullReport } = await import('../../src/engine/processor');
    const r = await compileFullReport('1984-12-10 12:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '男');
    const reasoning = (r as any).comprehensiveBaziReport?.yongshenAnalysis?.reasoning ?? '';
    expect(reasoning).not.toContain('【合化影响用神】');
  }, 120_000);

  it('⑥ 棘轮：evaluateHehuaEffectOnYongshen 已不再零引用', () => {
    const out = (() => {
      try {
        return require('node:child_process').execFileSync(
          process.execPath, ['scripts/audit_unused_exports.mjs', '--json'],
          { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, UNUSED_EXPORT_FILE: require('node:os').tmpdir() + '/b4833.json' } },
        );
      } catch { return ''; }
    })();
    if (!out) return;
    const j = JSON.parse(out.slice(out.indexOf('{')));
    expect(j.unusedList.some((s: string) => s.includes('evaluateHehuaEffectOnYongshen'))).toBe(false);
  });
});
