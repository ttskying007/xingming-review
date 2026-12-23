/**
 * B5253 —— **"被硬否决"必须带分母与总分**（否则会被读成"整盘不宜立穴"）
 *
 * 现场：某次名墓审计输出 `明康陵(80, 明堂不纳气/路反弓)` —— 读起来像「80 分也被硬否决」，
 * 而事实是 **5 个候选里只有部分被否**，80 是报告总分（最佳点，未被否的那一个）。
 * 判据层没错（`selectBestXuePoints` 硬否决把该点压到 ≤40），错的是**呈现**。
 *
 * 现：`名(总分 X ｜ 被否 k/n 候选 ｜ 原因)` —— 分母、总分、原因三者分开写。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/audit_famous_tomb_scores.mjs', 'utf8');

describe('B5253 硬否决的呈现', () => {
  it('① 每行带"总分 + 被否 k/n 候选 + 原因"三段', () => {
    expect(SRC).toContain('总分 ${r.overall}');
    expect(SRC).toContain('被否 ${r.vetoed}/${r.bpCount');
    expect(SRC).toContain('vetoReasons ?? []');
  });

  it('② 行里记了候选总数 bpCount（分母来源）', () => {
    expect(SRC).toContain('bpCount: bp.length');
  });

  it('③ 反证·旧格式（只有 overall 和原因）不许复活', () => {
    expect(SRC).not.toContain('`${r.name}(${r.overall}, ${(r.vetoReasons');
  });
});
