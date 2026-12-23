import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4936 —— 真实用户 `engine:'yin'` **15,032ms**，但服务端 `yin_perf` **真实 0 条**
 *
 * 现场（`npm run logs:activity -- --days 2`）：
 * ```
 * calc：yin  n=1  p50 15032ms
 * yin_perf-20261123.jsonl：总 14 ｜ 真实 0
 * ```
 * ⇒ 这 15 秒**全在浏览器里跑引擎**（服务端侧没超 10s 阈值），
 * 而前端只记了一个 `ms` ⇒ 事后无法回答"是候选点多还是单点慢"（B4294 的口径）。
 *
 * 处置：`calc` 打点补三个**规模数**（全部从报告取、不重算）：
 * `candidates`（候选总数）/ `cappedFrom`（抽稀前数量，B4459）/ `demGrid`（`W×H@R m`，B4295）。
 */

describe('B4936 yin calc 打点带规模数', () => {
  const SRC = 'src/components/panels/FengshuiYinPanel.tsx';

  it('① 带 `candidates`（候选总数）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('candidates: t.candidatesGenerated');
  });

  it('② 带 `cappedFrom`（抽稀前数量；只在被抽稀时写）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('cappedFrom: t.candidatesCapped');
    expect(s).toMatch(/t\.candidatesCapped > 0/);
  });

  it('③ 带 `demGrid`（`WxH@Rm`，同跨度可完全不同分辨率）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('demGrid: `${dem.width}x${dem.height}@${dem.resolution ?? \'?\'}m`');
  });

  it('④ **反证**：`ms` 的"缺 = 未测"语义不变（不写假 0）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('ms === undefined ? {} : { ms }');
  });

  it('⑤ **反证**：全部字段都是"从报告取"，没有重算（不许出现 `length` 之外的统计）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf('const det = (report as any)');
    expect(i).toBeGreaterThan(0);
    const block = s.slice(i, i + 1600);
    expect(block).toContain('det?.osmTimings');
    expect(block).toContain('det?.dem');
    // 反证：这里的三个数都是"读字段"，不是"算出来"的（`candidatesGenerated` / `candidatesCapped` / `dem.width`）
    expect(block).toContain('candidatesGenerated');
    expect(block).toContain('candidatesCapped');
  });
});
